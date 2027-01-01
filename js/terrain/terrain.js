// Подключение нового ландшафта к общей карте. Пока данные строятся в фоне — видна прежняя
// 2D-карта (js/mapview.js); без WebGL2 или при ошибке она и остаётся. Адрес /map?2d — всегда 2D.
import { GLTerrain, LAYERS, TEX_LAYERS } from './glterrain.js';
import { buildTerrainData, restore } from './build.js';
import { ChunkUpdater } from './chunks.js';
import { heightAt } from './hexstore.js';
import { textureUrl } from '../textures.js';
import { GLTrees, TreeIndex, atlasCell } from './gltrees.js';
import { maskGLTrees } from '../builtarea.js';
import { loadPixels } from './pixels.js';
import { loadTrees, TREE_KEYS, groupUrl } from '../trees.js';
import { surfaceKey } from './baked.js';
import { glFailed, glReason } from './glcheck.js';

// surface — отпечаток поверхности: по нему фоновый поток берёт готовые поля (data/terrain.bin.gz)
function buildData(w, h, surface) {
  return new Promise((resolve, reject) => {
    let worker;
    try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); }
    catch { buildTerrainData({ w, h, surface }).then(resolve, reject); return; }
    // поток закрывается сам, дописав посчитанное на устройство (worker.js)
    worker.onmessage = (e) => { if (e.data.ok) resolve(e.data.data); else reject(new Error(e.data.error)); };
    worker.onerror = () => { worker.terminate(); buildTerrainData({ w, h, surface }).then(resolve, reject); }; // нет модульных воркеров
    worker.postMessage({ w, h, surface });
  });
}

// /map?debug — показать состояние ландшафта на странице (для проверки на устройствах без консоли)
const DEBUG = new URLSearchParams(location.search).has('debug');
let statusText = '', meter = '';
function status(text) {
  if (!DEBUG) return;
  if (text != null) statusText = text;
  let el = document.getElementById('terrain-status');
  if (!el) { el = Object.assign(document.createElement('pre'), { id: 'terrain-status' }); el.style.cssText = 'position:absolute;left:8px;top:8px;z-index:5;background:#fffd;padding:4px 6px;font:11px monospace;max-width:70%;white-space:pre-wrap;pointer-events:none'; (document.getElementById('map')?.parentNode || document.body).append(el); }
  el.textContent = statusText + meter;
}
// ?debug: сколько загружено с сервера и как часто обновляется экран (для замеров скорости)
if (DEBUG) {
  // отклик на касание/клик (как INP): от действия до следующего кадра на экране, худший с открытия
  let inp = 0;
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) inp = Math.max(inp, e.duration); })
      .observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch { /* браузер не умеет */ }
  // последняя перерисовка снимка карты (js/mapview.js): сколько работы и за сколько кадров
  const nav = () => { const n = globalThis.__lastNav; return n ? `\nпоследний переход (${n.doc}): ${n.ms} мс до первого кадра` : ''; };
  const redraw = () => { const r = window.__view && window.__view.lastRedraw; return r ? `\nперерисовка снимка: ${Math.round(r.ms)} мс работы (деревья ${Math.round(r.trees || 0)} мс) за ${r.frames} кадр.` : ''; };
  let last = 0, gaps = [];
  const tick = (now) => {
    if (last) gaps.push(now - last);
    last = now;
    if (gaps.length >= 60) {
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length, worst = Math.max(...gaps);
      const res = performance.getEntriesByType('resource'), mb = res.reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0) / 1e6;
      meter = `\nкадр: ${avg.toFixed(1)} мс в среднем (${(1000 / avg).toFixed(0)} к/с), худший ${worst.toFixed(0)} мс\nзагружено: ${mb.toFixed(1)} МБ, ${res.length} файлов\nотклик на действие (INP): худший ${Math.round(inp)} мс${redraw()}${nav()}`;
      gaps = [];
      status();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const pause = () => new Promise((ok) => setTimeout(ok, 0)); // дать странице ответить на касания между долгими шагами

/** Деревья: картинки и снимок крон готовятся частями; карта получает их, когда всё готово. */
async function startTrees(gl, store, coarse) {
  const layer = await loadTrees();
  if (!layer || gl.lost) return false;
  const cell = atlasCell(navigator.deviceMemory <= 2); // при 2 ГБ памяти картинки деревьев вдвое мельче
  await pause();
  const index = await TreeIndex.build(layer, store); // частями: разом — сотни миллисекунд на телефоне
  const trees = new GLTrees(gl.gl, layer, store, { cell, coarse: !!coarse, index });
  maskGLTrees(trees); // постройки уже известны — снимок крон сразу без деревьев под ними, а не два раза
  await Promise.all([
    loadPixels(TREE_KEYS.map((k) => ({ kind: 'atlas', url: groupUrl(k), size: cell })), (i, { px }) => trees.putAtlas(i, px, TREE_KEYS.length)),
    trees.compile(),
  ]);
  trees.finishAtlas();
  while (!gl.lost && !trees.work(true)) await new Promise((ok) => setTimeout(ok, 16));
  if (gl.lost) return false;
  gl.trees = trees;
  return true;
}

/** Запускает ландшафт WebGL поверх карты. Возвращает {store, updater, ...} или null (осталась 2D). */
export async function startTerrain(view, world) {
  if (new URLSearchParams(location.search).has('2d')) { glFailed('адрес', 'карта открыта с ?2d'); return null; }
  const canvas = document.createElement('canvas');
  canvas.className = 'terrain';
  canvas.setAttribute('aria-hidden', 'true');
  view.canvas.parentNode.insertBefore(canvas, view.canvas);
  let gl;
  try { gl = new GLTerrain(canvas); } catch (e) { glFailed('запуск', e); canvas.remove(); console.info('Ландшафт WebGL выключен:', e.message); status('WebGL: ' + e.message); return null; }
  status(`WebGL2, MAX_TEXTURE_SIZE ${gl.maxTex}; строю данные…`);
  try {
    const t0 = performance.now();
    const coarse = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    // на телефонах текстуры меньше (памяти нужно почти вдвое меньше); размер узора на карте тот же.
    // Одинаковые картинки (породы без своих рисунков) — один слой; каждая уходит на видеокарту, как только готова
    const urls = [...new Set(TEX_LAYERS.map(textureUrl))], size = coarse ? [768, 1152] : [1024, 1536];
    gl.startTextures(TEX_LAYERS.map((k) => urls.indexOf(textureUrl(k))), urls.length, size);
    const [data] = await Promise.all([
      buildData(world.grid.w, world.grid.h, surfaceKey(world.sfc)),
      loadPixels(urls.map((url) => ({ kind: 'ground', url, size })), (i, { px, mean }) => gl.putTexture(i, px, mean)),
      gl.compile(),
    ]);
    const { store, fields } = restore(data, world.sfc);
    await pause();
    gl.upload(store, fields);
    gl.finishTextures();
    await pause();
    const err = gl.gl.getError();
    if (err) throw new Error(`WebGL ошибка ${err}`);
    const updater = new ChunkUpdater(fields);
    let queued = false;
    store.onChange((changes) => {
      updater.push(changes);
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { // изменения одного кадра — одной пачкой
        queued = false;
        const r = updater.flush();
        gl.apply(r);
        gl.trees?.changed();
        view.terrainChanged(r);
      });
    });
    gl.onLost = () => { glFailed('работа', 'видеокарта отключилась'); view.setTerrain(null, null); canvas.remove(); };
    view.setTerrain(gl, (X, Y) => heightAt(store, X, Y), store);
    // деревья: до готовности — слой леса на 2D-холсте; при ошибке он и остаётся
    startTrees(gl, store, coarse).then((ok) => { if (ok) view.invalidate(true); }).catch((e) => { console.warn('Деревья WebGL не запустились, рисует 2D-холст:', e); gl.treesFailed = true; view.invalidate(true); });
    const system = { gl, store, fields, updater, buildMs: data.ms, baked: data.baked, readyMs: Math.round(performance.now() - t0), readyAt: performance.now() };
    status(`ландшафт: данные ${data.ms} мс${data.baked ? ' (готовые поля)' : ''}${data.saved ? ' (высоты и свет с устройства)' : ''}, готов через ${system.readyMs} мс, ${Math.round(performance.now())} мс от открытия страницы`);
    return system;
  } catch (e) {
    glFailed('подготовка', e, gl.gl);
    console.warn('Ландшафт WebGL не запустился, остаётся 2D-карта:', e);
    status('ошибка: ' + (e && e.stack || e));
    canvas.remove();
    return null;
  }
}

/** 2D-карта без WebGL: строит в фоне те же данные гексов, чтобы на карте были деревья (js/trees.js). */
export async function startTreeCells(view, world) {
  try {
    const data = await buildData(world.grid.w, world.grid.h, surfaceKey(world.sfc));
    const { store } = restore(data, world.sfc);
    view.setTreeFallback(store);
    status(`2D-карта, без WebGL: ${glReason()}\nгексы для деревьев: данные ${data.ms} мс${data.baked ? ' (готовые поля)' : ''}, готовы на ${Math.round(performance.now())} мс от открытия страницы`);
  } catch (e) { console.warn('Гексы для деревьев не построились:', e); }
}
