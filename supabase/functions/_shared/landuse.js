// Чем занята земля для хозяйства поселения: пашня, лес, камень, железо, пустошь, вода. Модуль без зависимостей: его выполняют
// функция `economy` на сервере (считает землю домена по data/landuse.bin.gz) и тесты в node.

/** Коды клетки в data/landuse.bin.gz (tools/build_landuse.mjs), по 4 бита. ORE — руда в скале: клетка даёт и камень, и железо; ROUGH — песок, болото, голые скалы. */
export const LAND = { NONE: 0, ARABLE: 1, FOREST: 2, STONE: 3, IRON: 4, ORE: 5, ROUGH: 6 };
/** Угодья, по которым считаются места для построек (economy.building_types.land). */
export const LAND_KINDS = ['arable', 'forest', 'rough', 'water', 'stone', 'iron'];

/** Земля карты: at(x, y) → код LAND; за краем карты — ничего. */
export function makeLanduse(bytes, w, h) {
  if (bytes.length < Math.ceil((w * h) / 2)) throw new Error('landuse: short data');
  return { w, h, at: (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return 0; const i = y * w + x; return (bytes[i >> 1] >> ((i & 1) * 4)) & 15; } };
}

/** Сколько клеток каждого угодья в домене (runs — отрезки рядов [y, x0, x1, вода]). */
export function countLand(landuse, runs) {
  const n = { arable: 0, forest: 0, rough: 0, water: 0, stone: 0, iron: 0 };
  for (const [y, a, b, water] of runs) {
    if (water) { n.water += b - a + 1; continue; }
    for (let x = a; x <= b; x++) {
      const k = landuse.at(x, y);
      if (k === LAND.ARABLE) n.arable++;
      else if (k === LAND.FOREST) n.forest++;
      else if (k === LAND.ROUGH) n.rough++;
      if (k === LAND.STONE || k === LAND.ORE) n.stone++;
      if (k === LAND.IRON || k === LAND.ORE) n.iron++;
    }
  }
  return n;
}

/** Клетки домена с угодьями для economy_ground: отрезки [y, x0, цифры LAND подряд], 7 — вода. */
export const WATER = 7;
export function landCells(landuse, runs) {
  return runs.map(([y, a, b, water]) => [y, a, Array.from({ length: b - a + 1 }, (_, i) => (water ? WATER : landuse.at(a + i, y))).join('')]);
}

/** Местность клеток словами альманаха (data/sites.json, sites.bin.gz; tools/build_sites.mjs): kinds — наборы, at — номер набора. */
export function makeSites(bytes, w, h, { kinds }) {
  if (bytes.length < w * h) throw new Error('sites: short data');
  return { kinds, at: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : bytes[y * w + x]) };
}
/** Клетки домена для economy_terrain: отрезки [y, x0, по две шестнадцатеричные цифры на клетку]. */
export function siteCells(sites, runs) {
  return runs.map(([y, a, b]) => [y, a, Array.from({ length: b - a + 1 }, (_, i) => sites.at(a + i, y).toString(16).padStart(2, '0')).join('')]);
}
