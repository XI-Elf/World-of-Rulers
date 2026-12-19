// Чанки визуального слоя и пересчёт по изменениям.
//
// Карта делится на чанки CHUNK×CHUNK гексов (по мировым координатам: CHUNK иней по x и
// CHUNK рядов по y). Изменение гекса не пересоздаёт карту: определяется область его
// визуального влияния для каждого производного поля, помечаются (dirty) только чанки,
// которые с ней пересекаются, и в них пересчитывается только нужное этому виду изменения:
//   surface — доли типов поверхности (цвет дальнего плана); текстура клеток обновляется сама;
//   water   — поле воды, расстояние до воды, освещение (канал воды) и доли под водой;
//   height  — высоты (Шепард), затем градиенты и затенение;
//   owner, objects — ландшафт не трогают.
// Запас (halo) каждого поля — радиус чтения его алгоритма; пересчёт поля в прямоугольнике
// сам читает соседей за краем (js/terrain/fields.js), поэтому стыки чанков совпадают.

import { ROW_H } from '../coords.js';
import { DOMAIN, C1, C2, NX1, NY1, NX2, NY2, texelRect, SDF_RANGE, WD_RANGE, AO_RADIUS, DILATE, HEX_DISC } from './fields.js';
import { HEIGHT_RADIUS } from './hexstore.js';

export const CHUNK = 64; // гексов; выбрано по замерам: пересчёт чанка — единицы миллисекунд

const CH_W = CHUNK, CH_H = CHUNK * ROW_H; // размер чанка в инях

// Радиус визуального влияния изменения гекса на каждое поле, инь (сам гекс — до 0,6 иня от центра).
export const REACH = {
  heights: HEIGHT_RADIUS + C2,
  lighting: HEIGHT_RADIUS + C2 * (AO_RADIUS + 3) + 1, // размытие, разности и уклон для гребней
  water: HEX_DISC + SDF_RANGE + C1,
  waterDist: HEX_DISC + WD_RANGE + C2,
  fractions: 1 + C2 * (DILATE + 2),
};

// какие поля пересчитывает каждый вид изменения и в каком радиусе. Освещение хранит
// расстояние до воды, а доли под водой зависят от него, поэтому при изменении воды они
// пересчитываются во всей области, где могло измениться расстояние до воды.
const PRODUCTS = {
  surface: [['fractions', REACH.fractions]],
  water: [['water', REACH.water], ['waterDist', REACH.waterDist], ['lighting', REACH.waterDist], ['fractions', REACH.waterDist + REACH.fractions]],
  height: [['heights', REACH.heights], ['lighting', REACH.lighting]],
  owner: [],
  objects: [],
};
export const ORDER = ['heights', 'water', 'waterDist', 'lighting', 'fractions'];
const GRID = { heights: [C2, NX2, NY2], water: [C1, NX1, NY1], waterDist: [C2, NX2, NY2], lighting: [C2, NX2, NY2], fractions: [C2, NX2, NY2] };

export const chunkOf = (X, Y) => [Math.floor(X / CH_W), Math.floor(Y / CH_H)];
export const chunkKey = (cx, cy) => `${cx},${cy}`;
/** Мировой прямоугольник чанка [X0, Y0, X1, Y1). */
export const chunkRect = (cx, cy) => [cx * CH_W, cy * CH_H, (cx + 1) * CH_W, (cy + 1) * CH_H];

/** Чанки, пересекающиеся с кругом радиуса r вокруг точки. */
export function chunksNear(X, Y, r) {
  const [a, b] = chunkOf(X - r, Y - r), [c, d] = chunkOf(X + r, Y + r), out = [];
  for (let cy = b; cy <= d; cy++) for (let cx = a; cx <= c; cx++) out.push([cx, cy]);
  return out;
}

/**
 * Собирает изменения гексов и пересчитывает затронутые чанки полей.
 * changes: [{x, y, kinds:Set}] (как отдаёт HexStore.onChange).
 * Возвращает список обновлённых областей: [{field, rect:[i0, j0, i1, j1]}] — в текселях поля,
 * плюс hexes — изменённые клетки (для текстуры клеток) и objects — гексы с изменёнными объектами.
 */
export class ChunkUpdater {
  constructor(fields) {
    this.fields = fields;
    this.queue = [];
    this.stats = { flushes: 0, chunks: 0, ms: 0 };
  }

  push(changes) { this.queue.push(...changes); }
  get pending() { return this.queue.length > 0; }

  /** Какие чанки грязные для каждого поля — без пересчёта (для проверок и отладки). */
  plan(changes = this.queue) {
    const dirty = Object.fromEntries(ORDER.map((f) => [f, new Map()]));
    for (const { x, y, kinds } of changes) {
      const X = x + ((y & 1) ? 0.5 : 0), Y = y * ROW_H;
      for (const kind of kinds) for (const [f, reach] of PRODUCTS[kind] || []) {
        for (const [cx, cy] of chunksNear(X, Y, reach)) dirty[f].set(chunkKey(cx, cy), [cx, cy]);
      }
    }
    return dirty;
  }

  /** Пересчитывает все грязные чанки одной пачкой. */
  flush() {
    const changes = this.queue;
    this.queue = [];
    if (!changes.length) return { updates: [], hexes: [], objects: [] };
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const dirty = this.plan(changes), updates = [];
    for (const f of ORDER) {
      const [cell, nx, ny] = GRID[f];
      for (const [cx, cy] of dirty[f].values()) {
        const [X0, Y0, X1, Y1] = chunkRect(cx, cy);
        const r = texelRect(X0, Y0, X1, Y1, cell, nx, ny);
        if (r[2] <= r[0] || r[3] <= r[1]) continue;
        this.fields[f](...r);
        updates.push({ field: f, rect: r });
        this.stats.chunks++;
      }
    }
    this.stats.flushes++;
    if (t0) this.stats.ms += performance.now() - t0;
    return {
      updates,
      hexes: changes.filter((c) => c.kinds.has('surface') || c.kinds.has('water')),
      objects: changes.filter((c) => c.kinds.has('objects') || c.kinds.has('height')),
    };
  }
}

export { DOMAIN };
