// Координаты игровых полей. Единица — инь (引).
// Поле — шестиугольник (гекс, вершиной на север). Центры соседних гексов — ровно 1 инь.
// Адрес поля (x, y): x — номер гекса в ряду (на восток), y — номер ряда (на север).
// Центр гекса: X = x + 0.5·(y mod 2), Y = y·√3/2 (в инях от юго-западного угла материка).
// Соседи по оси восток–запад отличаются на 1 по x, как в примерах Lands of Lords.
// Код поля в URL: XXXXX[E|W]YYYYY[N|S], например 02900E01000N.

export const DIGITS = 5;
export const MAX_ABS = 10 ** DIGITS - 1; // 99999 — предел формата

const CODE_RE = /^(\d{1,5})([EW])(\d{1,5})([NS])$/;

// key и params — для перевода сообщения на язык интерфейса (err.<key> в js/i18n.js)
export class CoordError extends Error {
  constructor(message, kind, key = null, params = null) { super(message); this.kind = kind; this.key = key; this.params = params; }
}

/** Разбирает код поля. Возвращает {x, y, canonical}. Бросает CoordError при неверном формате. */
export function parseCode(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new CoordError('Пустой код клетки. Ожидается формат 00000E00000N.', 'format', 'empty');
  }
  let s;
  try { s = decodeURIComponent(raw.trim()); } catch { s = raw.trim(); }
  s = s.toUpperCase();
  const m = CODE_RE.exec(s);
  if (!m) {
    throw new CoordError(
      `«${raw}» — неверный код клетки. Нужен формат XXXXX[E|W]YYYYY[N|S], например 02900E01000N.`, 'format', 'bad', { raw });
  }
  const x = (m[2] === 'W' ? -1 : 1) * Number(m[1]);
  const y = (m[4] === 'S' ? -1 : 1) * Number(m[3]);
  return { x: x || 0, y: y || 0, canonical: formatCode(x, y) };
}

/** Формирует канонический код поля из целых координат в инях. */
export function formatCode(x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    throw new CoordError('Координаты клетки должны быть целыми числами иней.', 'range', 'int');
  }
  if (Math.abs(x) > MAX_ABS || Math.abs(y) > MAX_ABS) {
    throw new CoordError(`Координата вне формата (не больше ${MAX_ABS} иней по модулю).`, 'range', 'range', { max: MAX_ABS });
  }
  const pad = (n) => String(Math.abs(n)).padStart(DIGITS, '0');
  return `${pad(x)}${x < 0 ? 'W' : 'E'}${pad(y)}${y < 0 ? 'S' : 'N'}`;
}

export const fieldPath = (x, y) => `/map/${formatCode(x, y)}`;

export const ROW_H = Math.sqrt(3) / 2; // расстояние между рядами, инь
const odd = (y) => ((y % 2) + 2) % 2;

/** Центр гекса в инях. */
export function hexCenter(x, y) { return { X: x + 0.5 * odd(y), Y: y * ROW_H }; }

const toCube = (x, y) => { const q = x - (y - odd(y)) / 2; return { q, r: y, s: -q - y }; };
const fromCube = (q, r) => ({ x: (q + (r - odd(r)) / 2) || 0, y: r || 0 });

/** Гекс, в который попадает точка (X, Y) в инях. */
export function hexAt(X, Y) {
  const r = Y / ROW_H, q = X - r / 2;
  let rq = Math.round(q), rr = Math.round(r), rs = Math.round(-q - r);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs + q + r);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return fromCube(rq, rr);
}

/** Шесть соседей. Шаг к любому соседу = 1 инь. */
export const DIRECTIONS = [
  { key: 'NW', name: 'Северо-запад' }, { key: 'NE', name: 'Северо-восток' },
  { key: 'W', name: 'Запад' }, { key: 'E', name: 'Восток' },
  { key: 'SW', name: 'Юго-запад' }, { key: 'SE', name: 'Юго-восток' },
];
const CUBE = { E: [1, 0], W: [-1, 0], NE: [0, 1], NW: [-1, 1], SE: [1, -1], SW: [0, -1] };

export function neighbor(x, y, key) {
  const c = toCube(x, y), [dq, dr] = CUBE[key];
  return fromCube(c.q + dq, c.r + dr);
}

export function neighbors(x, y) {
  return DIRECTIONS.map((d) => ({ ...d, ...neighbor(x, y, d.key) }));
}

/** Путь по соседним гексам: число шагов = длина в инях. */
export function stepDistance(a, b) {
  const p = toCube(a.x, a.y), q = toCube(b.x, b.y);
  return Math.max(Math.abs(p.q - q.q), Math.abs(p.r - q.r), Math.abs(p.s - q.s));
}
/** Расстояние по прямой между центрами гексов, в инях. */
export function straightDistance(a, b) {
  const p = hexCenter(a.x, a.y), q = hexCenter(b.x, b.y);
  return Math.hypot(p.X - q.X, p.Y - q.Y);
}

/** Справочное перевод для интерфейса (не для игровой логики). */
export const YIN_IN_METERS = 100 / 3;
