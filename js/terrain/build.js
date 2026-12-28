// Сборка данных ландшафта из существующих файлов мира (без изменения географии):
// клетки — из data/surface.geojson по центрам гексов, высоты — data/elevation.bin.gz,
// визуальные поля — js/terrain/fields.js. Работает и в фоновом потоке, и в основном.
// Клетки, вода и доли поверхности берутся готовыми из data/terrain.bin.gz (js/terrain/baked.js), если
// файл собран по той же поверхности и тем же высотам; иначе — полный расчёт, как раньше.
import { rasterizeCells, decodeElevation, HexStore, Elevation } from './hexstore.js';
import { VisualFields, WaterGeometry, NX2, NY2 } from './fields.js';
import { decodeBaked, elevationKey, gunzip } from './baked.js';
import { FIELDS_CODE } from '../buildinfo.js';

const FIELDS = ['h2', 'wd', 'light', 'sdf', 'fracA', 'fracB'];

async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); }
const getBytes = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.arrayBuffer(); }).then((b) => new Uint8Array(b));

/** Готовые поля, если они собраны по этой же поверхности (surface — surfaceKey из baked.js); иначе null. */
async function loadBaked(base, w, h, surface) {
  if (!surface) return null;
  try {
    const meta = await getJSON(`${base}/data/terrain.json`);
    if (meta.surface !== surface || meta.w !== w || meta.h !== h) return null;
    return { meta, bytes: getBytes(`${base}/data/${meta.file}`) };
  } catch { return null; }
}

// Высоты и освещение (h2, light) — самая долгая часть расчёта (секунды на телефоне). Посчитанные,
// они хранятся на устройстве (IndexedDB), пока не изменится код расчёта или данные рельефа: ключ — отпечаток
// кода (FIELDS_CODE, ставит tools/stamp_build.mjs) и отпечатки готовых полей. Выкладка, не трогавшая
// рельеф, их не сбрасывает. Без отпечатка (FIELDS_CODE = 'dev') и без IndexedDB — всегда расчёт.
const DB = 'wor-terrain', STORE = 'fields';
function openDb() {
  return new Promise((ok, no) => {
    if (!globalThis.indexedDB) { no(new Error('нет IndexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function readSaved(key) {
  const db = await openDb();
  try {
    return await new Promise((ok, no) => { const q = db.transaction(STORE).objectStore(STORE).get(key); q.onsuccess = () => ok(q.result || null); q.onerror = () => no(q.error); });
  } finally { db.close(); }
}
/** Запись на устройство, если идёт (фоновый поток дожидается её, прежде чем закрыться). */
let saving = Promise.resolve();
export const savingDone = () => saving;

/** Сохраняет поля под ключом; прежние (другого кода или данных) удаляются. */
async function save(key, value) {
  const db = await openDb();
  try {
    await new Promise((ok, no) => {
      const tx = db.transaction(STORE, 'readwrite'), st = tx.objectStore(STORE);
      st.clear(); st.put(value, key);
      tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}

/** {w, h} — размер сетки гексов, surface — отпечаток поверхности. Возвращает массивы для передачи в основной поток. */
export async function buildTerrainData({ w, h, base = '', surface = null }) {
  const t0 = performance.now();
  const [meta, buf, baked] = await Promise.all([
    getJSON(`${base}/data/elevation.json`), getBytes(`${base}/data/elevation.bin.gz`), loadBaked(base, w, h, surface),
  ]);
  const elevation = await decodeElevation(meta, buf);
  if (baked && baked.meta.elevation === elevationKey(elevation.v)) {
    try {
      const b = decodeBaked(await gunzip(await baked.bytes), baked.meta);
      const store = new HexStore({ w, h, cells: b.cells, elevation, seed: baked.meta.seed });
      const fields = new VisualFields(store, null);
      Object.assign(fields, { sdf: b.sdf, wd: b.wd, fracA: b.fracA, fracB: b.fracB });
      const key = FIELDS_CODE !== 'dev' && `${FIELDS_CODE}|${baked.meta.surface}|${baked.meta.elevation}|${w}x${h}`;
      const hit = key ? await readSaved(key).catch(() => null) : null;
      const fits = hit && hit.h2?.length === fields.h2.length && hit.light?.length === fields.light.length;
      if (fits) Object.assign(fields, { h2: hit.h2, light: hit.light });
      else {
        fields.heights(0, 0, NX2, NY2);
        fields.lighting(0, 0, NX2, NY2);
        // копии: сами массивы сейчас уйдут в основной поток (worker.js передаёт их без копирования)
        if (key) saving = save(key, { h2: fields.h2.slice(), light: fields.light.slice() }).catch(() => {});
      }
      return { ...pack(w, h, baked.meta.seed, b.cells, meta, elevation, fields, t0, true), saved: !!fits };
    } catch (e) { console.warn('Готовые поля ландшафта не подошли, считаю заново:', e); }
  }
  const fc = await getJSON(`${base}/data/surface.geojson`);
  const cells = rasterizeCells(fc, w, h);
  const store = new HexStore({ w, h, cells, elevation, seed: fc.seed });
  const fields = new VisualFields(store, new WaterGeometry(fc)).computeAll();
  return pack(w, h, fc.seed, cells, meta, elevation, fields, t0, false);
}

function pack(w, h, seed, cells, meta, elevation, fields, t0, baked) {
  return {
    w, h, seed, cells, meta, elevationValues: elevation.v, baked,
    arrays: Object.fromEntries(FIELDS.map((k) => [k, fields[k]])),
    ms: Math.round(performance.now() - t0),
  };
}

/** Восстанавливает хранилище и поля в основном потоке из переданных массивов. */
export function restore(data, fc) {
  const elevation = new Elevation(data.meta, data.elevationValues);
  const store = new HexStore({ w: data.w, h: data.h, cells: data.cells, elevation, seed: data.seed });
  const fields = new VisualFields(store, new WaterGeometry(fc));
  for (const k of FIELDS) fields[k] = data.arrays[k];
  return { store, fields };
}
