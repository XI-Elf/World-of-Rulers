// Прогноз перед основанием поселения (выбор автора игры, 25.12.2026, по аудиту Lands of Lords): сколько земли войдёт в домен,
// чем она занята и кто рядом. Модуль без DOM. Площадь суши от случайной формы не зависит, поэтому она точная; угодья зависят,
// поэтому домен бросается ROLLS раз тем же кодом, что на сервере, и показывается разброс. Окончательно решает сервер.
import { hexCenter, neighbors, straightDistance } from './coords.js';
import { groundCode } from './ground.js';
import { shoreKind } from './shore.js';
import { treeAt } from './trees.js';
import { localSurface } from './domainobjects.js';
import { rollDomain, START_REACH, COAST_REACH } from '../supabase/functions/_shared/domainshape.js';

export const ROLLS = 16;
/** Поверхности под пашню; остальная суша без деревьев — «прочая»: горы, болота, пески. */
const ARABLE = new Set(['plain', 'meadow', 'steppe']);
export const FORECAST_KINDS = ['arable', 'forest', 'other', 'water'];

/**
 * Прогноз для центра { x, y }: { land, kinds: { arable: [от, до], … }, near: [{ id, name, d }] } или null, если земли мало.
 * sfc — data/surface.geojson, size — { w, h } карты в клетках, settlements — поселения вокруг.
 * Руды не упоминаются: они скрыты до основания (js/hidden.js).
 */
export function forecast(sfc, size, settlements, { x, y }) {
  const c = hexCenter(x, y), r = START_REACH + COAST_REACH + 3;
  const surf = localSurface(sfc, [c.X - r, c.Y - r, c.X + r, c.Y + r]);
  const memo = new Map();
  const at = (cx, cy) => {
    const k = `${cx},${cy}`;
    let v = memo.get(k);
    if (!v) { const p = hexCenter(cx, cy); v = surf.at(p.X, p.Y); memo.set(k, v); }
    return v;
  };
  const ground = { ...size, at: (cx, cy) => { if (cx < 0 || cy < 0 || cx >= size.w || cy >= size.h) return 0; const a = at(cx, cy); return groundCode(a.surface, a.water); } };
  const theirs = new Set();
  for (const s of settlements) for (const [ry, a, b] of s.runs) for (let i = a; i <= b; i++) theirs.add(`${i},${ry}`);
  const taken = (cx, cy) => theirs.has(`${cx},${cy}`);

  const kindOf = new Map();
  const kind = (cx, cy) => {
    const k = `${cx},${cy}`;
    let v = kindOf.get(k);
    if (!v) {
      const a = at(cx, cy);
      const tree = treeAt(cx, cy, 'plain') && treeAt(cx, cy, a.surface, a.water, shoreKind(a, neighbors(cx, cy).map((n) => at(n.x, n.y).water)));
      v = tree ? 'forest' : ARABLE.has(a.surface) ? 'arable' : 'other';
      kindOf.set(k, v);
    }
    return v;
  };

  const kinds = Object.fromEntries(FORECAST_KINDS.map((k) => [k, [Infinity, 0]]));
  let land = 0;
  for (let i = 0; i < ROLLS; i++) {
    const d = rollDomain(ground, x, y, i * 7919 + 1, taken);
    if (!d) return null;
    land = d.land.length;
    const n = { arable: 0, forest: 0, other: 0, water: d.water.length };
    for (const [cx, cy] of d.land) n[kind(cx, cy)]++;
    for (const k of FORECAST_KINDS) kinds[k] = [Math.min(kinds[k][0], n[k]), Math.max(kinds[k][1], n[k])];
  }
  const near = settlements.map((s) => ({ id: s.id, name: s.name, d: straightDistance({ x, y }, s) })).sort((p, q) => p.d - q.d).slice(0, 3);
  return { land, kinds, near };
}
