// Местность для поселений: можно ли поставить на клетке центр. Правило одно для браузера,
// файла data/ground.bin.gz (tools/build_ground.mjs) и сервера (функция settle).
import { rasterizeCells, cellSurf, cellWater, SURFACES, WATER_ID } from './terrain/hexstore.js';
import { GROUND } from '../supabase/functions/_shared/domainshape.js';

/** Поверхности, на которых центр не ставят: горы и скалы, карьер, болото, сухое русло. */
export const ROUGH = new Set(['marsh', 'rock', 'drybed', 'granite', 'basalt', 'limestone', 'sandstone', 'marble']);

export function groundCode(surface, water) {
  if (water === 'sea' || (!surface && !water)) return GROUND.SEA;
  if (water) return GROUND.INLAND;
  return ROUGH.has(surface) ? GROUND.ROUGH : GROUND.GOOD;
}

export function groundBytes(fc, w, h) {
  const cells = rasterizeCells(fc, w, h), out = new Uint8Array(Math.ceil((w * h) / 4));
  const waters = Object.fromEntries(Object.entries(WATER_ID).map(([k, v]) => [v, k]));
  for (let i = 0; i < cells.length; i++) out[i >> 2] |= groundCode(SURFACES[cellSurf(cells[i])], waters[cellWater(cells[i])] || null) << ((i & 3) * 2);
  return out;
}
