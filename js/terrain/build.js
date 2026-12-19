// Сборка данных ландшафта из существующих файлов мира (без изменения географии):
// клетки — из data/surface.geojson по центрам гексов, высоты — data/elevation.bin.gz,
// визуальные поля — js/terrain/fields.js. Работает и в фоновом потоке, и в основном.
import { rasterizeCells, decodeElevation, HexStore, Elevation } from './hexstore.js';
import { VisualFields, WaterGeometry } from './fields.js';

const FIELDS = ['h2', 'wd', 'light', 'sdf', 'fracA', 'fracB'];

async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); }

/** {w, h} — размер сетки гексов. Возвращает массивы для передачи в основной поток. */
export async function buildTerrainData({ w, h, base = '' }) {
  const t0 = performance.now();
  const [fc, meta, buf] = await Promise.all([
    getJSON(`${base}/data/surface.geojson`), getJSON(`${base}/data/elevation.json`),
    fetch(`${base}/data/${'elevation.bin.gz'}`).then((r) => { if (!r.ok) throw new Error(`elevation: ${r.status}`); return r.arrayBuffer(); }),
  ]);
  const elevation = await decodeElevation(meta, buf);
  const cells = rasterizeCells(fc, w, h);
  const store = new HexStore({ w, h, cells, elevation, seed: fc.seed });
  const fields = new VisualFields(store, new WaterGeometry(fc)).computeAll();
  return {
    w, h, seed: fc.seed, cells, meta, elevationValues: elevation.v,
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
