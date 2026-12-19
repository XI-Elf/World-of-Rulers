// Места для персонажей на большом поле клетки. Пока ничего не рисуется: это только координаты.
//
// Поле — внешний гекс с плоским верхом и низом во всю ширину квадрата, внутри гекс самой клетки
// (вершиной вверх). Кольцо между ними делится на ячейки — маленькие гексы вершиной вверх на
// правильной сетке; их ряды идут параллельно граням внешнего гекса. Ячейка — место, если она
// целиком внутри внешнего гекса, а её центр вне гекса клетки.

export const FIELD_INNER = 0.62;   // высота гекса клетки, доля стороны квадрата поля
export const SLOT_STEP = 0.105;    // расстояние между центрами соседних ячеек, доля стороны поля

const CUBE_DIRS = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]];
const SQ3 = Math.sqrt(3);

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

/** Точка (x, y относительно центра, доли стороны) внутри гекса с плоским верхом радиуса R. */
export const inFlatHex = (x, y, R) => { const ax = Math.abs(x), ay = Math.abs(y); return ay <= (R * SQ3) / 2 + 1e-9 && ax <= R - ay / SQ3 + 1e-9; };
/** Точка внутри гекса вершиной вверх радиуса R. */
export const inPointyHex = (x, y, R) => inFlatHex(y, x, R);

/**
 * Все ячейки поля: id, кольцо сетки, осевые координаты (q, r) и центр в процентах стороны
 * квадрата поля (left/top, 50/50 — центр). Порядок постоянный: по кольцам, по часовой стрелке.
 */
export function fieldSlots() {
  const s = SLOT_STEP / SQ3; // радиус ячейки вершиной вверх
  const slots = [];
  for (let k = 1; k * SLOT_STEP * 0.8 < 0.5; k++) {
    for (const { q, r } of ring(k)) {
      const x = s * SQ3 * (q + r / 2), y = s * 1.5 * r;
      if (inPointyHex(x, y, FIELD_INNER / 2)) continue;
      const corners = Array.from({ length: 6 }, (_, a) => [x + s * Math.cos(Math.PI / 6 + (a * Math.PI) / 3), y + s * Math.sin(Math.PI / 6 + (a * Math.PI) / 3)]);
      if (!corners.every(([cx, cy]) => inFlatHex(cx, cy, 0.5))) continue;
      slots.push({ id: slots.length, ring: k, q, r, left: +(50 + x * 100).toFixed(3), top: +(50 + y * 100).toFixed(3) });
    }
  }
  return slots;
}
