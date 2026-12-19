// Места для персонажей на большом поле клетки. Пока ничего не рисуется: это только координаты.
//
// Поле — внешний гекс вершиной вверх во всю высоту квадрата, внутри гекс самой клетки (тоже
// вершиной вверх). Кольцо между ними делится на ячейки — гексы с плоским верхом на правильной
// сетке, ряды которой идут параллельно граням обоих гексов. Место — ячейка, которая целиком
// помещается в кольце: внутри внешнего гекса и не заходит на гекс клетки.

export const FIELD_INNER = 0.62;   // высота гекса клетки относительно внешнего гекса
export const SLOT_STEP = 0.074;    // расстояние между центрами соседних ячеек, в высотах внешнего гекса

const SQ3 = Math.sqrt(3);
const CUBE_DIRS = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];

/** Ячейки кольца k шестиугольной сетки (кубические координаты), по часовой стрелке. */
function ring(k) {
  const out = [];
  let [x, y, z] = CUBE_DIRS[4].map((v) => v * k);
  for (let side = 0; side < 6; side++) {
    for (let j = 0; j < k; j++) {
      out.push({ q: x, r: z });
      x += CUBE_DIRS[side][0]; y += CUBE_DIRS[side][1]; z += CUBE_DIRS[side][2];
    }
  }
  return out;
}

/** Точка (x, y от центра) внутри гекса вершиной вверх радиуса R (с запасом eps). */
export const inPointyHex = (x, y, R, eps = 1e-9) => {
  const ax = Math.abs(x), ay = Math.abs(y);
  return ax <= (R * SQ3) / 2 + eps && ay <= R - ax / SQ3 + eps;
};

/** Вершины ячейки (гекс с плоским верхом) с центром (x, y) и радиусом s. */
export const slotCorners = (x, y, s) => Array.from({ length: 6 }, (_, a) => [x + s * Math.cos((a * Math.PI) / 3), y + s * Math.sin((a * Math.PI) / 3)]);

// ячейка не заходит на гекс клетки: оба гекса выпуклые, поэтому достаточно разделяющей оси —
// хотя бы одна из шести нормалей граней разводит их проекции
function apart(x, y, s, R) {
  const axes = [0, 1, 2].map((i) => [Math.cos((i * Math.PI) / 3), Math.sin((i * Math.PI) / 3)])            // нормали граней гекса клетки
    .concat([0, 1, 2].map((i) => [Math.cos(Math.PI / 6 + (i * Math.PI) / 3), Math.sin(Math.PI / 6 + (i * Math.PI) / 3)])); // нормали граней ячейки
  const cell = slotCorners(x, y, s), hex = Array.from({ length: 6 }, (_, a) => [R * Math.cos(Math.PI / 6 + (a * Math.PI) / 3), R * Math.sin(Math.PI / 6 + (a * Math.PI) / 3)]);
  return axes.some(([nx, ny]) => {
    const p = (pts) => pts.map(([px, py]) => px * nx + py * ny);
    const a = p(cell), b = p(hex);
    return Math.min(...a) >= Math.max(...b) - 1e-9 || Math.min(...b) >= Math.max(...a) - 1e-9;
  });
}

/**
 * Все места поля: id, кольцо сетки, осевые координаты (q, r) и центр в процентах стороны
 * квадрата поля (left/top, 50/50 — центр). Порядок постоянный: по кольцам, по часовой стрелке.
 */
export function fieldSlots() {
  const s = SLOT_STEP / SQ3; // радиус ячейки
  const slots = [];
  for (let k = 1; k * SLOT_STEP * 0.8 < 0.5; k++) {
    for (const { q, r } of ring(k)) {
      const x = s * 1.5 * q, y = s * SQ3 * (r + q / 2);
      if (!slotCorners(x, y, s).every(([cx, cy]) => inPointyHex(cx, cy, 0.5))) continue;
      if (!apart(x, y, s, FIELD_INNER / 2)) continue;
      slots.push({ id: slots.length, ring: k, q, r, left: +(50 + x * 100).toFixed(3), top: +(50 + y * 100).toFixed(3) });
    }
  }
  return slots;
}
