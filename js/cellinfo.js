// Сведения о клетке для её страницы: тип поверхности и описание, качество, погода, домены.
// Чистые функции без DOM — проверяются тестами (tests/cellinfo.test.mjs).
// Качество и погода пока ПРЕДВАРИТЕЛЬНЫЕ: правил для них ещё нет, значения выводятся
// детерминированно из данных карты, координат и даты, чтобы страница была заполнена.
import { hexCenter, neighbors, formatCode } from './coords.js';
import { t, t as tr } from './i18n.js';

/** Устойчивый хеш целых чисел → [0, 1). */
export function hash01(...nums) {
  let h = 2166136261 >>> 0;
  for (const n of nums) {
    h = Math.imul(h ^ (n | 0), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

/** Ключ поверхности клетки: вид воды или тип суши. */
export function terrainOf(a) {
  if (a.water === 'sea' || a.water === 'lake') return a.water;
  if (a.water === 'river') return 'river';
  return a.surface || 'sea';
}

// Названия, описания и занятия — на текущем языке интерфейса (js/i18n.js), здесь только ключи.
const terrain = (key, base, uses) => ({
  get name() { return t(`terrain.${key}`); },
  get text() { return t(`text.${key}`); },
  base, uses,
});
export const TERRAIN = {
  plain: terrain('plain', 3, ['plough', 'pasture']),
  meadow: terrain('meadow', 3, ['plough', 'pasture', 'bees']),
  steppe: terrain('steppe', 2, ['pasture', 'horses']),
  marsh: terrain('marsh', 1, ['peat', 'reed']),
  sand: terrain('sand', 1, ['sanddig']),
  rock: terrain('rock', 1, ['quarry', 'mine']), // прежние скалы без породы (старые сохранения)
  granite: terrain('granite', 1, ['quarry', 'mine']),
  basalt: terrain('basalt', 1, ['quarry', 'mine']),
  limestone: terrain('limestone', 1, ['quarry', 'mine']),
  sandstone: terrain('sandstone', 1, ['quarry', 'mine']),
  marble: terrain('marble', 1, ['quarry']),
  clay: terrain('clay', 2, ['claydig']),
  coast: terrain('coast', 2, ['fishing', 'sailing', 'pasture']),
  bank: terrain('bank', 3, ['fishing', 'mill', 'pasture', 'plough']),
  drybed: terrain('drybed', 1, ['sanddig', 'pasture']),
  river: terrain('river', 3, ['fishing', 'mill']),
  lake: terrain('lake', 2, ['fishing']),
  sea: terrain('sea', 0, ['fishing', 'sailing']),
};

/**
 * Качество клетки, 1–5 звёзд (для моря — 0, «не оценивается»).
 * Предварительная формула: база по типу поверхности, ± высота, река рядом, месторождения,
 * и небольшой устойчивый разброс по координатам.
 */
export function quality(terrain, a, x, y, nearRiver = false) {
  const t = TERRAIN[terrain];
  if (!t || t.base === 0) return 0;
  let q = t.base;
  const elev = a.elevation ? a.elevation[0] : 0;
  if (elev >= 16) q -= 1;
  if (nearRiver && terrain !== 'river') q += 1;
  if (a.deposits && a.deposits.some((d) => d.richness >= 2)) q += 1;
  const r = hash01(x, y, 7);
  if (r < 0.2) q -= 1; else if (r > 0.8) q += 1;
  return Math.max(1, Math.min(5, q));
}

const SOIL = new Set(['plough', 'pasture', 'bees', 'horses', 'forage']);
/** Добыча из самой поверхности: на побережье и береге она остаётся от поверхности под ними. */
export const EXTRACT = new Set(['claydig', 'sanddig']);
/**
 * Занятия на клетке; к тем, что зависят от почвы, — бонус по качеству (предварительно).
 * base — поверхность под побережьем или берегом (глина, песок…): её добыча сохраняется (аудит карты,
 * 2026-12-22: прибрежная глина теряла «Добычу глины», хотя месторождение глины на ней есть).
 */
export function bonuses(terrain, q, base = null) {
  const ter = TERRAIN[terrain];
  if (!ter || !q) return [];
  const v = (q - 3) * 5; // средняя клетка (3★) — без бонуса
  const uses = [...ter.uses];
  if ((terrain === 'coast' || terrain === 'bank') && TERRAIN[base]) {
    for (const u of TERRAIN[base].uses) if (EXTRACT.has(u) && !uses.includes(u)) uses.push(u);
  }
  return uses.map((id) => ({ id, name: tr(`use.${id}`), value: SOIL.has(id) ? v : 0 }));
}

const DAY = 86400000;
/** Номер дня по местной дате (погода меняется раз в сутки). */
export const dayNumber = (date) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / DAY);

const sky = (key, icon, mood) => ({ get name() { return t(`weather.${key}`); }, icon, mood });
export const WEATHER = {
  sun: sky('sun', '☀️', 1),
  clear: sky('clear', '🌤️', 1),
  partly: sky('partly', '⛅', 0),
  cloudy: sky('cloudy', '☁️', 0),
  fog: sky('fog', '🌫️', -1),
  rain: sky('rain', '🌧️', -1),
  storm: sky('storm', '⛈️', -2),
  snow: sky('snow', '🌨️', -1),
};

/**
 * Погода в клетке на дату (предварительно, без климатической модели).
 * Одна погода на район 48×48 иней в течение местных суток. Температура: сезон (северное
 * полушарие, пик 20 июля), чуть холоднее к северу материка и выше в горах (−6,5 °C на км).
 */
export function weather(x, y, date = new Date(), a = null, terrain = 'plain') {
  const c = hexCenter(x, y);
  const rx = Math.floor(c.X / 48), ry = Math.floor(c.Y / 48), d = dayNumber(date);
  const doy = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 1)) / DAY;
  const season = Math.cos(((doy - 201) / 365.25) * 2 * Math.PI); // 1 летом, −1 зимой
  const elevM = (a && a.elevation ? a.elevation[0] : 0) * (100 / 3);
  const north = Math.max(0, Math.min(1, c.Y / 2066));
  let t = 11 + 11 * season - 3 * north - (6.5 * elevM) / 1000 + (hash01(rx, ry, d, 1) - 0.5) * 8;
  if (terrain === 'sea' || terrain === 'lake') t = 0.6 * t + 0.4 * (11 + 4 * season);
  t = Math.round(t);
  const r = hash01(rx, ry, d, 2);
  const wet = terrain === 'marsh' || terrain === 'sea' || terrain === 'lake' || terrain === 'river' ? 0.08 : 0;
  let key;
  if (r < 0.2 - wet) key = 'sun';
  else if (r < 0.38 - wet) key = 'clear';
  else if (r < 0.58) key = 'partly';
  else if (r < 0.74) key = 'cloudy';
  else if (r < 0.8) key = 'fog';
  else if (r < 0.95) key = t <= 0 ? 'snow' : 'rain';
  else key = t <= 0 ? 'snow' : t >= 12 ? 'storm' : 'rain';
  const w = WEATHER[key];
  // настроение жителей: тепло и солнце радуют
  const comfort = Math.round(Math.max(-20, Math.min(20, 14 - Math.abs(t - 20) * 0.8 + w.mood * 4)));
  return { key, get name() { return tr(`weather.${key}`); }, icon: w.icon, mood: w.mood, temp: t, comfort }; // название — на текущем языке
}

/** Клетки в радиусе R шагов (по умолчанию центр + два кольца = 19 клеток), с расстоянием. */
export function hexArea(x, y, R = 2) {
  const seen = new Map([[`${x},${y}`, { x, y, ring: 0 }]]);
  let frontier = [{ x, y }];
  for (let ring = 1; ring <= R; ring++) {
    const next = [];
    for (const f of frontier) for (const n of neighbors(f.x, f.y)) {
      const k = `${n.x},${n.y}`;
      if (!seen.has(k)) { const c = { x: n.x, y: n.y, ring }; seen.set(k, c); next.push(c); }
    }
    frontier = next;
  }
  return [...seen.values()];
}

/** Домен, которому принадлежит клетка (по коду), или null. domains — data/domains.json. */
export function domainOf(domains, x, y) {
  let code; try { code = formatCode(x, y); } catch { return null; }
  return (domains.domains || []).find((d) => (d.cells || []).includes(code)) || null;
}
