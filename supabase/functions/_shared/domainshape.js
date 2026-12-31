// Начальный домен поселения: 0,4 квадратной мили = 1077 клеток суши случайной формы вокруг центра
// (правила автора игры, 23.12.2026). Модуль без зависимостей: его выполняет функция `settle`
// на сервере и проверяют тесты в node. Форму бросает сервер, браузер её не выбирает.

/** Коды местности в data/ground.bin.gz (tools/build_ground.mjs), по 2 бита на клетку. */
export const GROUND = { SEA: 0, GOOD: 1, ROUGH: 2, INLAND: 3 }; // море; можно ставить центр; горы, болото, русло; река, озеро

export const START_CELLS = 1077; // 0,4 мили² / (√3/2 · (100/3 м)²)
export const MAX_CELLS = 26916;  // наибольший домен: 10 миль² (правило автора игры, 24.12.2026); расширения домена пока нет
export const START_REACH = 24;   // дальше от центра клеток начального домена нет, инь
export const COAST_REACH = 3;    // полоса моря у берега домена, шагов
export const MIN_CENTRES = 36;   // между центрами поселений, инь (автор, 30.12.2026; то же число в private.settle_check)
export const MIN_RINGS = 2;      // наименьший домен: центр и два кольца клеток вокруг (19 клеток), все — свободная суша

const ROW_H = Math.sqrt(3) / 2;
const odd = (y) => ((y % 2) + 2) % 2;
const NB = [[[-1, 0], [1, 0], [-1, 1], [0, 1], [-1, -1], [0, -1]], [[-1, 0], [1, 0], [0, 1], [1, 1], [0, -1], [1, -1]]];

/** Местность: ground.at(x, y) → код GROUND; за краем карты — море. */
export function makeGround(bytes, w, h) {
  if (bytes.length < Math.ceil((w * h) / 4)) throw new Error('ground: short data');
  return { w, h, at: (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return 0; const i = y * w + x; return (bytes[i >> 2] >> ((i & 3) * 2)) & 3; } };
}

/** Расстояние между центрами клеток, инь. */
export const centreDistance = (ax, ay, bx, by) => Math.hypot(ax + 0.5 * odd(ay) - bx - 0.5 * odd(by), (ay - by) * ROW_H);

// Повторяемые случайные числа по целому seed.
function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Неровный контур: во сколько раз домен вытянут от центра в направлении угла. Среднее около 1. */
export function outline(seed) {
  const r = random(seed);
  const waves = [2, 3, 4, 5, 7, 9, 13].map((k) => ({ k, a: (0.55 / Math.sqrt(k)) * (0.35 + 0.65 * r()) * 0.62, p: r() * 2 * Math.PI }));
  return (ang) => { let v = 1; for (const w of waves) v += w.a * Math.cos(w.k * ang + w.p); return Math.min(1.38, Math.max(0.62, v)); };
}

/**
 * Клетки начального домена. Растёт от центра по соседям, поэтому домен связный; считаются только
 * клетки суши, реки и озёра внутри входят сверх счёта, у берега добавляется полоса моря.
 * taken(x, y) — клетка чужого домена. Возвращает { land, water } или null, если основать нельзя.
 * Домен растёт до 1077 клеток суши, сколько поместится; основать можно, если центр и два кольца
 * клеток вокруг него — свободная суша (правило автора игры, 24.12.2026), иначе null.
 */
export function rollDomain(ground, cx, cy, seed, taken = () => false) {
  const g0 = ground.at(cx, cy);
  if (g0 !== GROUND.GOOD || taken(cx, cy)) return null;
  if (!ringsFree(ground, cx, cy, taken)) return null;
  const shape = outline(seed);
  const X0 = cx + 0.5 * odd(cy);
  const seen = new Set([`${cx},${cy}`]);
  const heap = [[0, cx, cy]];
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => {
    const top = heap[0], e = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; }
    return top;
  };
  const land = [], inland = [];
  while (heap.length && land.length < START_CELLS) {
    const [, x, y] = pop();
    (ground.at(x, y) === GROUND.INLAND ? inland : land).push([x, y]);
    for (const [dx, dy] of NB[odd(y)]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      const g = ground.at(nx, ny);
      if (g === GROUND.SEA || taken(nx, ny)) continue;
      const d = centreDistance(nx, ny, cx, cy);
      if (d > START_REACH) continue;
      seen.add(k);
      push([d / shape(Math.atan2((ny - cy) * ROW_H, nx + 0.5 * odd(ny) - X0)), nx, ny]);
    }
  }
  // полоса моря у берега домена
  const water = [...inland], sea = new Set();
  let edge = land;
  for (let i = 0; i < COAST_REACH; i++) {
    const next = [];
    for (const [x, y] of edge) for (const [dx, dy] of NB[odd(y)]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (sea.has(k) || nx < 0 || ny < 0 || nx >= ground.w || ny >= ground.h) continue;
      if (ground.at(nx, ny) !== GROUND.SEA || taken(nx, ny)) continue;
      sea.add(k); next.push([nx, ny]); water.push([nx, ny]);
    }
    edge = next;
  }
  return { land, water };
}

/** Клетки на расстоянии не больше n шагов от центра (центр первым). */
export function ringCells(cx, cy, n = MIN_RINGS) {
  const seen = new Set([`${cx},${cy}`]), out = [[cx, cy]];
  let edge = out;
  for (let i = 0; i < n; i++) {
    const next = [];
    for (const [x, y] of edge) for (const [dx, dy] of NB[odd(y)]) {
      const k = `${x + dx},${y + dy}`;
      if (seen.has(k)) continue;
      seen.add(k); next.push([x + dx, y + dy]);
    }
    out.push(...next); edge = next;
  }
  return out;
}

/** Центр и два кольца вокруг — свободная суша: не море, не река или озеро, не чужой домен. */
export const ringsFree = (ground, cx, cy, taken = () => false) =>
  ringCells(cx, cy).every(([x, y]) => { const g = ground.at(x, y); return (g === GROUND.GOOD || g === GROUND.ROUGH) && !taken(x, y); });

/** Клетки → отрезки рядов [y, x0, x1, вода 0/1]: коротко для базы и сети. */
export function toRuns({ land, water }) {
  const out = [];
  for (const [cells, w] of [[land, 0], [water, 1]]) {
    const s = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [x, y] of s) { const l = out[out.length - 1]; if (l && l[3] === w && l[0] === y && l[2] === x - 1) l[2] = x; else out.push([y, x, x, w]); }
  }
  return out;
}
