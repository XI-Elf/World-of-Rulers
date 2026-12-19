// Поле клетки — 19 одинаковых гексов (вершиной вверх), как группа клеток на мини-карте:
// центр, вокруг кольцо из 6 (вместе — внутренний гекс из 7), снаружи кольцо из 12 (внешний).
// Каждый гекс — место для персонажа. Пока в них ничего не рисуется, видна только сетка.

const SQ3 = Math.sqrt(3);
export const SLOT_R = 1 / SQ3;                 // радиус гекса места; центры соседей — на расстоянии 1
export const FIELD_W = 5;                      // ширина поля в тех же единицах (ряд из 5 гексов)
export const FIELD_H = 2 * (SQ3 / 2) * 2 + 2 * SLOT_R; // высота: 4 межрядья + по полгекса сверху и снизу

/**
 * Места поля: id, кольцо (0 — центр, 1 — внутренний гекс, 2 — внешнее кольцо), осевые
 * координаты (q, r; r — ряд сверху вниз), центр (x, y) в единицах поля от его середины и
 * центр в процентах ширины/высоты поля (left/top). Порядок: по рядам сверху вниз, слева направо.
 */
export function fieldSlots() {
  const slots = [];
  for (let r = -2; r <= 2; r++) {
    const n = 5 - Math.abs(r);
    for (let i = 0; i < n; i++) {
      const x = -(n - 1) / 2 + i, y = r * (SQ3 / 2);
      const q = Math.round(x - r / 2);                    // осевые координаты сетки вершиной вверх
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
      slots.push({ id: slots.length, ring, q, r, x, y,
        left: +((x / FIELD_W + 0.5) * 100).toFixed(3), top: +((y / FIELD_H + 0.5) * 100).toFixed(3) });
    }
  }
  return slots;
}

/** Вершины гекса места (вершиной вверх) с центром (x, y). */
export const slotCorners = (x, y, s = SLOT_R) =>
  Array.from({ length: 6 }, (_, a) => [x + s * Math.cos(-Math.PI / 2 + (a * Math.PI) / 3), y + s * Math.sin(-Math.PI / 2 + (a * Math.PI) / 3)]);

/**
 * Внешний контур группы мест (ломаная по краям гексов): рёбра, которые не делит ни один
 * соседний гекс группы. Возвращает отрезки [[x1, y1], [x2, y2]] в единицах поля.
 */
export function outlineOf(slots) {
  const key = ([ax, ay], [bx, by]) => {
    const a = `${ax.toFixed(4)},${ay.toFixed(4)}`, b = `${bx.toFixed(4)},${by.toFixed(4)}`;
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  };
  const edges = new Map();
  for (const sl of slots) {
    const c = slotCorners(sl.x, sl.y);
    for (let i = 0; i < 6; i++) {
      const e = [c[i], c[(i + 1) % 6]], k = key(...e);
      const prev = edges.get(k);
      edges.set(k, prev ? null : e); // общее ребро двух гексов — внутреннее, не контур
    }
  }
  return [...edges.values()].filter(Boolean);
}
