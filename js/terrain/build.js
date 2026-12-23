// Сборка данных ландшафта из существующих файлов мира (без изменения географии):
// клетки — из data/surface.geojson по центрам гексов, высоты — data/elevation.bin.gz,
// визуальные поля — js/terrain/fields.js. Работает и в фоновом потоке, и в основном.
// Клетки, вода и доли поверхности берутся готовыми из data/terrain.bin.gz (js/terrain/baked.js), если
// файл собран по той же поверхности и тем же высотам; иначе — полный расчёт, как раньше.
import { rasterizeCells, decodeElevation, HexStore, Elevation } from './hexstore.js';
import { VisualFields, WaterGeometry, NX2, NY2 } from './fields.js';
import { decodeBaked, elevationKey, gunzip } from './baked.js';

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
      fields.heights(0, 0, NX2, NY2);
      fields.lighting(0, 0, NX2, NY2);
      return pack(w, h, baked.meta.seed, b.cells, meta, elevation, fields, t0, true);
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
