// Подключение нового ландшафта к общей карте. Пока данные строятся в фоне — видна прежняя
// 2D-карта (js/mapview.js); без WebGL2 или при ошибке она и остаётся. Адрес /map?2d — всегда 2D.
import { GLTerrain, LAYERS, TEX_LAYERS } from './glterrain.js';
import { buildTerrainData, restore } from './build.js';
import { ChunkUpdater } from './chunks.js';
import { heightAt } from './hexstore.js';
import { loadTexture } from '../textures.js';
import { GLTrees, loadTreeImages } from './gltrees.js';
import { loadTrees } from '../trees.js';
import { surfaceKey } from './baked.js';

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

/** Запускает ландшафт WebGL поверх карты. Возвращает {store, updater, ...} или null (осталась 2D). */
export async function startTerrain(view, world) {
  if (new URLSearchParams(location.search).has('2d')) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'terrain';
  canvas.setAttribute('aria-hidden', 'true');
  view.canvas.parentNode.insertBefore(canvas, view.canvas);
  let gl;
  try { gl = new GLTerrain(canvas); } catch (e) { canvas.remove(); console.info('Ландшафт WebGL выключен:', e.message); status('WebGL: ' + e.message); return null; }
  status(`WebGL2, MAX_TEXTURE_SIZE ${gl.maxTex}; строю данные…`);
  try {
    const t0 = performance.now();
    const coarse = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    const [imgs, data] = await Promise.all([
      Promise.all(TEX_LAYERS.map(loadTexture)), buildData(world.grid.w, world.grid.h, surfaceKey(world.sfc)),
    ]);
    if (imgs.some((i) => !i)) throw new Error('не загрузились текстуры');
    const { store, fields } = restore(data, world.sfc);
    gl.upload(store, fields);
    // на телефонах текстуры меньше (памяти нужно почти вдвое меньше); размер узора на карте тот же
    gl.setTextures(Object.fromEntries(TEX_LAYERS.map((k, i) => [k, imgs[i]])), coarse ? [768, 1152] : [1024, 1536]);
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
    gl.onLost = () => { view.setTerrain(null, null); canvas.remove(); };
    view.setTerrain(gl, (X, Y) => heightAt(store, X, Y), store);
    // деревья: до готовности — слой леса на 2D-холсте; при ошибке он и остаётся
    Promise.all([loadTrees(), loadTreeImages()]).then(([layer, images]) => {
      if (!layer || gl.lost) return;
      gl.trees = new GLTrees(gl.gl, layer, store, images, !!coarse);
      view.invalidate(true);
    }).catch((e) => console.warn('Деревья WebGL не запустились, рисует 2D-холст:', e));
    const system = { gl, store, fields, updater, buildMs: data.ms, baked: data.baked, readyMs: Math.round(performance.now() - t0) };
    status(`ландшафт: данные ${data.ms} мс${data.baked ? ' (готовые поля)' : ''}${data.saved ? ' (высоты и свет с устройства)' : ''}, готов через ${system.readyMs} мс, ${Math.round(performance.now())} мс от открытия страницы`);
    return system;
  } catch (e) {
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
    status(`2D-карта; гексы для деревьев: данные ${data.ms} мс${data.baked ? ' (готовые поля)' : ''}, готовы на ${Math.round(performance.now())} мс от открытия страницы`);
  } catch (e) { console.warn('Гексы для деревьев не построились:', e); }
}
