// Подключение нового ландшафта к общей карте. Пока данные строятся в фоне — видна прежняя
// 2D-карта (js/mapview.js); без WebGL2 или при ошибке она и остаётся. Адрес /map?2d — всегда 2D.
import { GLTerrain, LAYERS, TEX_LAYERS } from './glterrain.js';
import { buildTerrainData, restore } from './build.js';
import { ChunkUpdater } from './chunks.js';
import { heightAt } from './hexstore.js';
import { loadTexture } from '../textures.js';
import { GLTrees, loadTreeImages } from './gltrees.js';
import { loadTrees } from '../trees.js';

function buildData(w, h) {
  return new Promise((resolve, reject) => {
    let worker;
    try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); }
    catch { buildTerrainData({ w, h }).then(resolve, reject); return; }
    worker.onmessage = (e) => { worker.terminate(); if (e.data.ok) resolve(e.data.data); else reject(new Error(e.data.error)); };
    worker.onerror = () => { worker.terminate(); buildTerrainData({ w, h }).then(resolve, reject); }; // нет модульных воркеров
    worker.postMessage({ w, h });
  });
}

// /map?debug — показать состояние ландшафта на странице (для проверки на устройствах без консоли)
const DEBUG = new URLSearchParams(location.search).has('debug');
function status(text) {
  if (!DEBUG) return;
  let el = document.getElementById('terrain-status');
  if (!el) { el = Object.assign(document.createElement('pre'), { id: 'terrain-status' }); el.style.cssText = 'position:absolute;left:8px;top:8px;z-index:5;background:#fffd;padding:4px 6px;font:11px monospace;max-width:70%;white-space:pre-wrap;pointer-events:none'; document.querySelector('main').append(el); }
  el.textContent = text;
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
      Promise.all(TEX_LAYERS.map(loadTexture)), buildData(world.grid.w, world.grid.h),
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
    const system = { gl, store, fields, updater, buildMs: data.ms, readyMs: Math.round(performance.now() - t0) };
    status(`ландшафт: данные ${data.ms} мс, готов через ${system.readyMs} мс`);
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
    const data = await buildData(world.grid.w, world.grid.h);
    const { store } = restore(data, world.sfc);
    view.setTreeFallback(store);
  } catch (e) { console.warn('Гексы для деревьев не построились:', e); }
}
