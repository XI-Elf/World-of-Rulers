// Координаты игровых полей. Единица — инь (引). Одна координатная единица = 1 инь.
// Поле (x, y) — клетка 1×1 инь с центром в целой точке (x, y).
// Начало — юго-западный угол материка; x растёт на восток, y — на север.
// Код поля в URL: XXXXX[E|W]YYYYY[N|S], например 02900E01000N.

export const DIGITS = 5;
export const MAX_ABS = 10 ** DIGITS - 1; // 99999 — предел формата

const CODE_RE = /^(\d{1,5})([EW])(\d{1,5})([NS])$/;

export class CoordError extends Error {
  constructor(message, kind) { super(message); this.kind = kind; }
}

/** Разбирает код поля. Возвращает {x, y, canonical}. Бросает CoordError при неверном формате. */
export function parseCode(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new CoordError('Пустой код поля. Ожидается формат 00000E00000N.', 'format');
  }
  let s;
  try { s = decodeURIComponent(raw.trim()); } catch { s = raw.trim(); }
  s = s.toUpperCase();
  const m = CODE_RE.exec(s);
  if (!m) {
    throw new CoordError(
      `«${raw}» — неверный код поля. Нужен формат XXXXX[E|W]YYYYY[N|S], например 02900E01000N.`, 'format');
  }
  const x = (m[2] === 'W' ? -1 : 1) * Number(m[1]);
  const y = (m[4] === 'S' ? -1 : 1) * Number(m[3]);
  return { x: x || 0, y: y || 0, canonical: formatCode(x, y) };
}

/** Формирует канонический код поля из целых координат в инях. */
export function formatCode(x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    throw new CoordError('Координаты поля должны быть целыми числами иней.', 'range');
  }
  if (Math.abs(x) > MAX_ABS || Math.abs(y) > MAX_ABS) {
    throw new CoordError(`Координата вне формата (не больше ${MAX_ABS} иней по модулю).`, 'range');
  }
  const pad = (n) => String(Math.abs(n)).padStart(DIGITS, '0');
  return `${pad(x)}${x < 0 ? 'W' : 'E'}${pad(y)}${y < 0 ? 'S' : 'N'}`;
}

export const fieldPath = (x, y) => `/map/${formatCode(x, y)}`;

/** Соседи по сторонам света. Один шаг = 1 инь. */
export const DIRECTIONS = [
  { key: 'N', name: 'Север', dx: 0, dy: 1 },
  { key: 'E', name: 'Восток', dx: 1, dy: 0 },
  { key: 'S', name: 'Юг', dx: 0, dy: -1 },
  { key: 'W', name: 'Запад', dx: -1, dy: 0 },
];

export function neighbors(x, y) {
  return DIRECTIONS.map((d) => ({ ...d, x: x + d.dx, y: y + d.dy }));
}

/** Путь по соседним полям: число шагов = длина в инях. */
export const stepDistance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** Расстояние по прямой между центрами полей, в инях. */
export const straightDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Справочное перевод для интерфейса (не для игровой логики). */
export const YIN_IN_METERS = 100 / 3;
