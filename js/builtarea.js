// Последствия действий игроков на карте, мини-карте и фото гекса (автор игры, 30.12.2026): «Последствия действий должны
// отображаться на карте. Построенная площадь должна быть видна как на карте так и на мини карте. Так и на фото гекса.
// И пока это примитивы — площадь гексагональная. Должна полностью занимать гекс. Не круг и не квадрат».
//
// * Постройка (готовая или стройка) — шестиугольник ровно по гексу клетки: на общей карте (js/mapview.js), на
//   мини-карте страницы клетки и на всём поле клетки (js/cell.js). Цвет один, светлый пергамент, без значков и теней;
//   стройка — тот же шестиугольник полупрозрачным, с пунктиром по краю.
// * Деревьев на занятом гексе не видно: площадь занимает гекс целиком. Это только отрисовка: слой лесов
//   (data/trees.*), угодья и счёт деревьев домена не меняются. Снесли постройку — гекс снова как был, с деревьями.
// * Вырубки в игре пока нет. Когда она появится, вырубленные гексы передаются в setCleared — и деревья на них
//   исчезнут на карте, мини-карте и фото гекса тем же путём.
// Данные — функция сервера places_map (миграция 20261230082530_places_map.sql), список [x, y, тип, стройка]. Модуль без DOM.

import { straightDistance } from './coords.js';

const SQ3 = Math.sqrt(3);
/** Цвета примитива: заливка (пергамент), край, непрозрачность стройки. */
export const AREA = { fill: '#e6dcc4', edge: '#6f5a3c', site: 0.55 };

const key = (x, y) => `${x},${y}`;
let built = new Map(), cleared = new Set(), stamp = '';

/**
 * Постройки мира: list — ответ places_map ([[x, y, type, building]]). Возвращает true, если что-то изменилось
 * (тогда карту и деревья надо перерисовать).
 */
export function setBuilt(list) {
  const next = new Map();
  for (const p of Array.isArray(list) ? list : []) {
    const [x, y, type, site] = p;
    if (Number.isInteger(x) && Number.isInteger(y)) next.set(key(x, y), { x, y, type: String(type || ''), site: !!site });
  }
  built = next;
  return touch();
}
/** Добавить постройки одной части мира (вокруг клетки near, не дальше r иней между центрами) к уже известным: прежние в этом радиусе заменяются. */
export function mergeBuilt(list, near, r) {
  for (const [k, b] of built) if (straightDistance(b, near) <= r) built.delete(k); // то же расстояние, что private.cell_distance на сервере
  for (const p of Array.isArray(list) ? list : []) {
    const [x, y, type, site] = p;
    if (Number.isInteger(x) && Number.isInteger(y)) built.set(key(x, y), { x, y, type: String(type || ''), site: !!site });
  }
  return touch();
}
/** Вырубленные гексы [[x, y]] — для будущей вырубки; пока в игре её нет, список пуст. */
export function setCleared(list) {
  cleared = new Set((Array.isArray(list) ? list : []).map(([x, y]) => key(x, y)));
  return touch();
}
function touch() {
  const s = [...built.values()].map((b) => `${b.x},${b.y},${b.type},${+b.site}`).sort().join(';') + '|' + [...cleared].sort().join(';');
  if (s === stamp) return false;
  stamp = s;
  return true;
}

/** Постройка на клетке: { x, y, type, site } или null. */
export const builtAt = (x, y) => built.get(key(x, y)) ?? null;
/** Все постройки списком. */
export const builtList = () => [...built.values()];
/** На клетке деревьев не видно: она застроена или вырублена. */
export const treesGone = (x, y) => built.has(key(x, y)) || cleared.has(key(x, y));
/** Клетки без деревьев (застроенные и вырубленные) парами [x, y]. */
export const treelessCells = () => [...new Set([...built.keys(), ...cleared])].map((k) => k.split(',').map(Number));
const cellsKey = () => [...new Set([...built.keys(), ...cleared])].sort().join(';');

/**
 * Вершины гекса клетки вокруг (X, Y) — вершиной на север, как гексы карты (js/coords.js: центры соседей в 1 ине,
 * радиус 1/√3). up — ось y на север (мир), иначе вниз (SVG). k — во сколько раз крупнее.
 */
export function hexCorners(X, Y, { up = true, k = 1 } = {}) {
  const r = k / SQ3;
  return Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    return [X + Math.cos(a) * r, Y + (up ? 1 : -1) * Math.sin(a) * r];
  });
}

/**
 * Застроенные гексы на 2D-холсте в мировых координатах (ось y на север): box — видимая часть [ax, ay, bx, by],
 * px — сколько иней в пикселе (край — около пикселя при любом масштабе). center — центр клетки (js/coords.js hexCenter).
 */
export function paintBuilt(ctx, box, px, center) {
  const [ax, ay, bx, by] = box;
  const list = builtList().map((b) => ({ b, c: center(b.x, b.y) })).filter(({ c }) => c.X > ax - 1 && c.X < bx + 1 && c.Y > ay - 1 && c.Y < by + 1);
  if (!list.length) return 0;
  ctx.save();
  for (const { b, c } of list) {
    ctx.beginPath();
    const v = hexCorners(c.X, c.Y);
    ctx.moveTo(v[0][0], v[0][1]);
    for (let i = 1; i < 6; i++) ctx.lineTo(v[i][0], v[i][1]);
    ctx.closePath();
    ctx.globalAlpha = b.site ? AREA.site : 0.96;
    ctx.fillStyle = AREA.fill; ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = AREA.edge; ctx.lineWidth = Math.min(0.06, 1.2 * px);
    ctx.setLineDash(b.site ? [4 * px, 3 * px] : []);
    ctx.stroke();
  }
  ctx.restore();
  return list.length;
}

/** Точки многоугольника для SVG: «x,y x,y …». */
export const svgPoints = (pts) => pts.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ');

/** Застроенный гекс на мини-карте клетки: cx, cy — центр в единицах мини-карты (ось y вниз), title — подпись. Край — в style:
 *  у гексов мини-карты края нет по правилу style.css (.minimap polygon), а атрибут его не перебивает. */
export function miniBuilt(b, cx, cy, title = '') {
  return `<polygon class="built-area" points="${svgPoints(hexCorners(cx, cy, { up: false }))}" fill="${AREA.fill}" fill-opacity="${b.site ? AREA.site : 0.96}"
    style="stroke:${AREA.edge};stroke-width:.045${b.site ? ';stroke-dasharray:.08 .06' : ''}" pointer-events="none">${title ? `<title>${title}</title>` : ''}</polygon>`;
}

/**
 * Застроенная площадь на поле клетки (js/cell.js): поле — сама клетка, поэтому площадь заливает его целиком
 * (группа уже обрезана по контуру поля). Лёгкие разводы — шум SVG, без картинок. w, h — размер поля.
 */
export function fieldBuilt(b, w, h, title = '') {
  const op = b.site ? AREA.site : 1;
  return `<g class="built-area" pointer-events="none">${title ? `<title>${title}</title>` : ''}
    <filter id="built-wash" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".9 1.3" numOctaves="3" seed="7"/>
      <feColorMatrix type="matrix" values="0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .16  0 0 0 .9 -.32"/></filter>
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${AREA.fill}" fill-opacity="${op}"/>
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" filter="url(#built-wash)" opacity="${(0.5 * op).toFixed(2)}"/></g>`;
}

/**
 * Деревья ландшафта WebGL (js/terrain/gltrees.js GLTrees) без застроенных и вырубленных клеток. Слой лесов не
 * меняется: на время пересборки списка деревьев (changed) эти клетки в нём обнуляются и сразу возвращаются.
 * Обёртка ставится один раз и действует и при пересборках после изменения гексов.
 */
export function maskGLTrees(trees) {
  if (!trees?.layer) return false;
  if (!trees.builtMask) {
    const rebuild = trees.changed.bind(trees);
    trees.builtMask = true;
    trees.changed = () => { trees.builtCells = cellsKey(); return withoutTrees(trees.layer, rebuild); };
    trees.builtCells = ''; // список деревьев собран без обёртки, то есть со всеми деревьями
  }
  // пересобирать, только если клетки без деревьев другие: пересборка — проход по всему слою и новый снимок крон
  if (trees.builtCells !== cellsKey()) trees.changed();
  return true;
}
/** Выполнить fn, пока в слое лесов layer ({ w, h, sp }) нет деревьев на клетках treelessCells(). */
export function withoutTrees(layer, fn) {
  const saved = [];
  for (const [x, y] of treelessCells()) {
    if (x < 0 || y < 0 || x >= layer.w || y >= layer.h) continue;
    const i = y * layer.w + x;
    if (layer.sp[i]) { saved.push(i, layer.sp[i]); layer.sp[i] = 0; }
  }
  try { return fn(); } finally { for (let j = 0; j < saved.length; j += 2) layer.sp[saved[j]] = saved[j + 1]; }
}
