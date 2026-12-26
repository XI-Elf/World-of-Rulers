// Поселения и домены (клиент): клетки домена, контур границы, можно ли основать поселение, миникарта.
// Модуль без DOM. Правила проверяет сервер (функция settle, миграция 0006), здесь — подсказка игроку.
import { hexCenter, straightDistance, ROW_H } from './coords.js';
import { GROUND, MIN_CENTRES } from '../supabase/functions/_shared/domainshape.js';

/** Радиус района влияния по виду поселения (хутор, деревня, городок, город), инь. */
export const INFLUENCE = [24, 32, 40, 48];
/** Район влияния пока отключён (автор игры, 24.12.2026: правила его роста обсудят позже): не рисуется и не пишется. */
export const INFLUENCE_ON = false;
export const influenceOf = (s) => INFLUENCE[(s.level || 1) - 1] ?? INFLUENCE[0];

/** Клетки домена из отрезков рядов [y, x0, x1, вода]. */
export function cellsOf(runs) {
  const out = [];
  for (const [y, a, b, w] of runs) for (let x = a; x <= b; x++) out.push({ x, y, water: !!w });
  return out;
}

/** Поселение, в домен которого входит клетка, или null. */
export const ownerOf = (settlements, x, y) => settlements.find((s) => s.runs.some(([ry, a, b]) => ry === y && x >= a && x <= b)) || null;

/** Цвет лорда на карте: постоянный, у соседних номеров далёкие оттенки; без жёлтых и травяных — они сливаются с землёй. */
export const lordHue = (id) => Math.round(150 + ((id * 0.618034) % 1) * 220) % 360;

// Стороны гекса по порядку против часовой стрелки: направление → сдвиг клетки (чётный и нечётный ряд).
const SIDES = [
  [[1, 0], [1, 0]], [[0, 1], [1, 1]], [[-1, 1], [0, 1]], [[-1, 0], [-1, 0]], [[-1, -1], [0, -1]], [[0, -1], [1, -1]],
];
const R = 1 / Math.sqrt(3);

/**
 * Контур домена: замкнутые линии [[X, Y], …] в инях, домен слева. Идёт по крайним сторонам гексов,
 * от вершины к вершине (автор, 26.12.2026: «периметр домену має йти по гексам»); у соседних доменов общая граница совпадает.
 */
export function contour(runs) {
  const has = new Set();
  for (const [y, a, b] of runs) for (let x = a; x <= b; x++) has.add(`${x},${y}`);
  const key = (X, Y) => `${Math.round(X * 100)},${Math.round(Y * 100)}`;
  const from = new Map(); // начало стороны → { конец, середина }
  for (const [y, a, b] of runs) for (let x = a; x <= b; x++) {
    const odd = ((y % 2) + 2) % 2, c = hexCenter(x, y);
    for (let k = 0; k < 6; k++) {
      const [dx, dy] = SIDES[k][odd];
      if (has.has(`${x + dx},${y + dy}`)) continue;
      const a0 = (k * 60 - 30) * Math.PI / 180, a1 = (k * 60 + 30) * Math.PI / 180;
      const p = [c.X + R * Math.cos(a0), c.Y + R * Math.sin(a0)], q = [c.X + R * Math.cos(a1), c.Y + R * Math.sin(a1)];
      from.set(key(...p), { to: key(...q), at: p });
    }
  }
  const loops = [];
  while (from.size) {
    const loop = [];
    let k = from.keys().next().value;
    while (from.has(k)) { const e = from.get(k); from.delete(k); loop.push(e.at); k = e.to; }
    loops.push(loop);
  }
  return loops;
}

/** Прямоугольник домена в инях: [x0, y0, x1, y1]. */
export function boundsOf(runs) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [y, a, b] of runs) { x0 = Math.min(x0, a - 0.5); x1 = Math.max(x1, b + 1); y0 = Math.min(y0, y * ROW_H - 0.6); y1 = Math.max(y1, y * ROW_H + 0.6); }
  return [x0, y0, x1, y1];
}

/**
 * Почему здесь нельзя основать поселение: { code, … } или null, если можно попробовать.
 * ground — код местности клетки (js/ground.js), near — поселения вокруг, me — settlement_me с сервера.
 */
export function whyNot({ x, y }, ground, near, me, now = Date.now()) {
  if (ground === GROUND.SEA || ground === GROUND.INLAND) return { code: 'water' };
  if (ground === GROUND.ROUGH) return { code: 'rough' };
  if (!me.lord) return { code: 'no_lord' };
  let best = null;
  for (const s of near) { const d = straightDistance({ x, y }, s); if (d < MIN_CENTRES && (!best || d < best.d)) best = { code: 'near', d, name: s.name }; }
  if (best) return best;
  if (ownerOf(near, x, y)) return { code: 'taken' };
  if (me.count >= me.limit) return { code: 'limit', limit: me.limit };
  const at = me.next_at ? Date.parse(me.next_at) : 0;
  if (at > now) return { code: 'wait', at };
  return null;
}

/** Линии контура → атрибут d для SVG и Path2D. flip — ось Y вниз (SVG). */
export const pathOf = (loops, flip = false) => loops.map((l) => 'M' + l.map(([X, Y]) => `${X.toFixed(2)} ${(flip ? -Y : Y).toFixed(2)}`).join('L') + 'Z').join('');
