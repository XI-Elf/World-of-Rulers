// Местность клетки словами альманаха (статья «Допустимая местность» у построек). Правило одно для файла data/sites.bin.gz
// (tools/build_sites.mjs), по которому решает сервер, и для страницы гекса. Ключи — как в tools/enc50/sites.py.
import { rasterizeCells, scanRings, HEX_ROWS, cellSurf, cellWater, cellShore, SURFACES, SHORE } from './terrain/hexstore.js';

// Тип поверхности карты -> местность альманаха. Степи, сухого русла и песков в альманахе под этими именами нет: взяты ближайшие.
const SURFACE = { plain: 'plain', meadow: 'meadow', steppe: 'plain', marsh: 'marsh', sand: 'dunes', rock: 'granite', drybed: 'silt', granite: 'granite', basalt: 'basalt',
  limestone: 'limestone', sandstone: 'sandstone', marble: 'marble', clay: 'clay' };
// Залежь -> местность альманаха.
const DEPOSIT = { iron: 'iron', copper: 'copper', tin: 'tin', lead: 'lead', silver: 'silver', gold: 'gold', coal: 'coal', salt: 'salt', guano: 'guano', peat: 'marsh', clay: 'clay',
  granite: 'granite', basalt: 'basalt', limestone: 'limestone', sandstone: 'sandstone', marble: 'marble' };
const BITS = Object.keys(DEPOSIT);

/** Местности клетки: сама поверхность (у воды — берег или побережье) и залежи под ней; [] — вода. */
export function almanacLand({ surface, water, shore, resources = [] }) {
  if (water || !surface) return [];
  return [...new Set([shore || SURFACE[surface], ...resources.map((r) => DEPOSIT[r])].filter(Boolean))];
}
/** Годится ли клетка постройке: хотя бы одна её местность названа в альманахе. */
export const landFits = (allowed, kinds) => kinds.some((k) => allowed.includes(k));

/** Вся карта: { kinds: [[местности], …], bytes } — байт клетки — номер набора; 0 — вода. */
export function siteBytes(fc, w, h) {
  const cells = rasterizeCells(fc, w, h), dep = new Uint32Array(w * h);
  for (const f of fc.features) {
    const p = f.properties;
    if (p.layer !== 'deposit') continue;
    const bits = p.resources.reduce((m, r) => (BITS.includes(r) ? m | (1 << BITS.indexOf(r)) : m), 0), g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (bits) scanRings(polys.flat(1), HEX_ROWS, (y, a, b) => { for (let x = Math.max(0, a); x < Math.min(w, b); x++) dep[y * w + x] |= bits; }, 0, h);
  }
  const kinds = [[]], byName = new Map([['', 0]]), byCell = new Map(), bytes = new Uint8Array(w * h);
  for (let i = 0; i < cells.length; i++) {
    const key = `${cells[i]}/${dep[i]}`;
    let n = byCell.get(key);
    if (n === undefined) {
      const c = cells[i], set = almanacLand({ surface: SURFACES[cellSurf(c)], water: !!cellWater(c), shore: SHORE[cellShore(c)], resources: BITS.filter((_, b) => dep[i] & (1 << b)) }), name = set.join();
      if (!byName.has(name)) { byName.set(name, kinds.length); kinds.push(set); }
      byCell.set(key, n = byName.get(name));
    }
    bytes[i] = n;
  }
  if (kinds.length > 255) throw new Error('sites: too many kinds');
  return { kinds, bytes };
}
