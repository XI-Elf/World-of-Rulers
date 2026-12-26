// Угодья клеток карты для хозяйства поселений. Правило одно для файла data/landuse.bin.gz (tools/build_landuse.mjs)
// и проверок; сервер читает готовый файл (supabase/functions/_shared/landuse.js).
import { rasterizeCells, scanRings, HEX_ROWS, cellSurf, cellWater, cellShore, SURFACES, STONE } from './terrain/hexstore.js';
import { treeAt } from './trees.js';
import { LAND } from '../supabase/functions/_shared/landuse.js';

/** Поверхности под пашню. Песок, болото, скалы, глина и сухое русло — пустошь, на ней только пасут. */
export const ARABLE = new Set(['plain', 'meadow', 'steppe']);

/** Угодье клетки: сначала место добычи, потом лес, потом пашня. */
export function landKind({ surface, water, resources = [], tree = false }) {
  if (water || !surface) return LAND.NONE;
  const iron = resources.includes('iron'), stone = resources.some((r) => STONE.includes(r));
  if (iron) return stone ? LAND.ORE : LAND.IRON;
  if (stone) return LAND.STONE;
  if (tree) return LAND.FOREST;
  return ARABLE.has(surface) ? LAND.ARABLE : LAND.ROUGH;
}

/** Вся карта, по 4 бита на клетку. Слой деревьев должен быть загружен (js/trees.js). */
export function landuseBytes(fc, w, h) {
  const cells = rasterizeCells(fc, w, h), dep = new Uint8Array(w * h); // биты: 1 — камень, 2 — железо
  for (const f of fc.features) {
    const p = f.properties;
    if (p.layer !== 'deposit') continue;
    const bits = (p.resources.some((r) => STONE.includes(r)) ? 1 : 0) | (p.resources.includes('iron') ? 2 : 0);
    if (!bits) continue;
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    scanRings(polys.flat(1), HEX_ROWS, (y, a, b) => { for (let x = Math.max(0, a); x < Math.min(w, b); x++) dep[y * w + x] |= bits; }, 0, h);
  }
  const out = new Uint8Array(Math.ceil((w * h) / 2));
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const c = cells[i], surface = SURFACES[cellSurf(c)], water = cellWater(c), shore = cellShore(c), d = dep[i];
    if (!surface || water) continue;
    const resources = d ? [...(d & 1 ? ['granite'] : []), ...(d & 2 ? ['iron'] : [])] : [];
    out[i >> 1] |= landKind({ surface, water, resources, tree: !!treeAt(x, y, surface, water, shore) }) << ((i & 1) * 4);
  }
  return out;
}
