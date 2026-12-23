// Переходы лорда (клиент): поиск дороги по клеткам и подписи времени. Дорогу проверяет сервер (функция march),
// правила ходьбы общие — supabase/functions/_shared/march.js. Модуль без DOM.
import { makeGround, GROUND } from '../supabase/functions/_shared/domainshape.js';
import { costOf, stepTo, checkRoute, MAX_STEPS, STEP_SEC } from '../supabase/functions/_shared/march.js';
import { stepDistance, hexCenter } from './coords.js';
import { t } from './i18n.js';

export { marchAt, MAX_STEPS, STEP_SEC } from '../supabase/functions/_shared/march.js';

let loading = null;
/** Местность всей карты (data/ground.bin.gz), грузится один раз при первой надобности. */
export const loadGround = () => loading ??= (async () => {
  const [m, b] = await Promise.all([fetch('/data/ground.json'), fetch('/data/ground.bin.gz')]);
  if (!m.ok || !b.ok) throw new Error('ground');
  const { w, h } = await m.json();
  let bytes = new Uint8Array(await b.arrayBuffer());
  // сервер мог отдать файл уже распакованным
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return makeGround(bytes, w, h);
})().catch((e) => { loading = null; throw e; });

const AROUND = 200; // насколько далеко в сторону от прямой ищется обход, клеток

/**
 * Самая быстрая дорога от клетки к клетке (A*): { dirs, path, cost, steps, sec } или { code }.
 * code: here — уже здесь, water — на воде не останавливаются, far — дальше MAX_STEPS, no_way — по суше не дойти.
 */
export function findRoute(ground, from, to) {
  if (from.x === to.x && from.y === to.y) return { code: 'here' };
  const g = ground.at(to.x, to.y);
  if (g === GROUND.SEA || g === GROUND.INLAND) return { code: 'water' };
  if (stepDistance(from, to) > MAX_STEPS) return { code: 'far' };
  const x0 = Math.min(from.x, to.x) - AROUND, y0 = Math.min(from.y, to.y) - AROUND;
  const w = Math.abs(from.x - to.x) + 2 * AROUND + 1, h = Math.abs(from.y - to.y) + 2 * AROUND + 1;
  const best = new Float32Array(w * h).fill(Infinity), came = new Int8Array(w * h).fill(-1), closed = new Uint8Array(w * h);
  const at = (x, y) => (y - y0) * w + x - x0;
  // куча пар «оценка — клетка»
  const keys = [], vals = [];
  const push = (k, v) => { let i = keys.length; keys.push(k); vals.push(v); while (i) { const p = (i - 1) >> 1; if (keys[p] <= k) break; keys[i] = keys[p]; vals[i] = vals[p]; i = p; } keys[i] = k; vals[i] = v; };
  const pop = () => {
    const top = vals[0], k = keys.pop(), v = vals.pop(), n = keys.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; keys[i] = keys[c]; vals[i] = vals[c]; i = c; } keys[i] = k; vals[i] = v; }
    return top;
  };
  const A = hexCenter(from.x, from.y), B = hexCenter(to.x, to.y), len = Math.hypot(B.X - A.X, B.Y - A.Y);
  const ux = (B.X - A.X) / len, uy = (B.Y - A.Y) / len; // прямая к цели
  const goal = at(to.x, to.y);
  best[at(from.x, from.y)] = 0;
  push(0, at(from.x, from.y));
  while (keys.length) {
    const i = pop();
    if (closed[i]) continue;
    closed[i] = 1;
    if (i === goal) break;
    const x = (i % w) + x0, y = Math.floor(i / w) + y0;
    for (let d = 0; d < 6; d++) {
      const [nx, ny] = stepTo(x, y, d);
      if (nx < x0 || ny < y0 || nx >= x0 + w || ny >= y0 + h) continue;
      const c = costOf(ground.at(nx, ny)), j = at(nx, ny);
      if (!c || closed[j] || best[i] + c >= best[j]) continue;
      best[j] = best[i] + c; came[j] = d;
      // оценка чуть завышена: среди равных дорог берётся та, что ближе к цели и к прямой
      const p = hexCenter(nx, ny), off = Math.abs((p.X - A.X) * uy - (p.Y - A.Y) * ux);
      push(best[j] + 1.001 * stepDistance({ x: nx, y: ny }, to) + 0.002 * off, j);
    }
  }
  if (!closed[goal]) return { code: 'no_way' };
  let dirs = '', x = to.x, y = to.y;
  while (x !== from.x || y !== from.y) { const d = came[at(x, y)]; dirs = d + dirs; [x, y] = stepTo(x, y, (d + 3) % 6); }
  const road = checkRoute(ground, from.x, from.y, dirs);
  return road.code ? road : { dirs, path: road.path, cost: road.cost, steps: dirs.length, sec: road.cost * STEP_SEC };
}

/** «1 ч 20 мин», «5 мин», «меньше минуты». */
export function duration(sec) {
  const m = Math.ceil(sec / 60 - 1e-9), h = Math.floor(m / 60);
  if (sec < 60) return t('time.soon');
  return [h && t('time.h', { n: h }), m % 60 && t('time.m', { n: m % 60 })].filter(Boolean).join(' ');
}
