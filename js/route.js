// Поиск дороги по клеткам. Дорогу проверяет сервер (функция march), правила ходьбы общие —
// supabase/functions/_shared/march.js. Модуль без DOM и без текстов: работает и в отдельном потоке (js/routeworker.js).
import { makeGround, GROUND } from '../supabase/functions/_shared/domainshape.js';
import { costOf, stepTo, checkRoute, STEP_SEC, DIRS } from '../supabase/functions/_shared/march.js';
import { hexCenter } from './coords.js';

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

const ROW = Math.sqrt(3) / 2; // между рядами клеток, инь
const AROUND = 200; // насколько далеко в сторону от прямой сначала ищется обход, клеток

/**
 * Самая быстрая дорога от клетки к клетке: { dirs, path, cost, steps, sec } или { code }. Длина не ограничена.
 * code: here — уже здесь, water — на воде не останавливаются, no_way — по суше не дойти.
 */
export function findRoute(ground, from, to) {
  if (from.x === to.x && from.y === to.y) return { code: 'here' };
  const g = ground.at(to.x, to.y);
  if (g === GROUND.SEA || g === GROUND.INLAND) return { code: 'water' };
  const near = search(ground, from, to, AROUND);
  return near.code === 'no_way' ? search(ground, from, to, Infinity) : near; // далёкий обход залива — по всей карте
}

/** Поиск A* в прямоугольнике вокруг обеих клеток с запасом around (не дальше краёв карты). */
function search(ground, from, to, around) {
  const x0 = Math.max(0, Math.min(from.x, to.x) - around), y0 = Math.max(0, Math.min(from.y, to.y) - around);
  const w = Math.min(ground.w - 1, Math.max(from.x, to.x) + around) - x0 + 1, h = Math.min(ground.h - 1, Math.max(from.y, to.y) + around) - y0 + 1;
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
    const x = (i % w) + x0, y = Math.floor(i / w) + y0, odd = y & 1;
    for (let d = 0; d < 6; d++) {
      const nx = x + DIRS[d][odd][0], ny = y + DIRS[d][odd][1];
      if (nx < x0 || ny < y0 || nx >= x0 + w || ny >= y0 + h) continue;
      const j = at(nx, ny);
      if (closed[j]) continue;
      const c = costOf(ground.at(nx, ny)), sum = best[i] + c;
      if (!c || sum >= best[j]) continue;
      best[j] = sum; came[j] = d;
      // оценка чуть завышена: среди равных дорог берётся та, что ближе к цели и к прямой
      const dy = Math.abs(ny - to.y), side = Math.abs(nx - (ny >> 1) - to.x + (to.y >> 1) + (ny - to.y) / 2) + dy / 2;
      const off = Math.abs((nx + 0.5 * (ny & 1) - A.X) * uy - (ny * ROW - A.Y) * ux);
      push(sum + 1.001 * Math.max(dy, side) + 0.002 * off, j);
    }
  }
  if (!closed[goal]) return { code: 'no_way' };
  const back = [];
  let x = to.x, y = to.y;
  while (x !== from.x || y !== from.y) { const d = came[at(x, y)]; back.push(d); [x, y] = stepTo(x, y, (d + 3) % 6); }
  const dirs = back.reverse().join('');
  const road = checkRoute(ground, from.x, from.y, dirs);
  return road.code ? road : { dirs, path: road.path, cost: road.cost, steps: dirs.length, sec: road.cost * STEP_SEC };
}
