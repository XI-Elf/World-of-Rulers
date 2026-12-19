// Сведения о клетке для её страницы: тип поверхности и описание, качество, погода, домены.
// Чистые функции без DOM — проверяются тестами (tests/cellinfo.test.mjs).
// Качество и погода пока ПРЕДВАРИТЕЛЬНЫЕ: правил для них ещё нет, значения выводятся
// детерминированно из данных карты, координат и даты, чтобы страница была заполнена.
import { hexCenter, neighbors, formatCode } from './coords.js';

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

export const TERRAIN = {
  plain: { name: 'Равнина', text: 'Ровная открытая местность с невысокой травой. Обычная земля без особенностей: годится и под пашню, и под пастбище.', base: 3, uses: ['Вспашка', 'Пастбище'] },
  meadow: { name: 'Луг', text: 'Ровная открытая местность, покрытая травой и разнотравьем. Плодородная почва без деревьев: здесь хорошо пасти скот, косить сено и распахивать поля.', base: 3, uses: ['Вспашка', 'Пастбище', 'Пчеловодство'] },
  steppe: { name: 'Степь', text: 'Сухая равнина с низкой выгоревшей травой. Летом жарко и мало воды, зато просторно: степь годится для пастбищ и конных дорог, хуже — для пашни.', base: 2, uses: ['Пастбище', 'Коневодство'] },
  forest: { name: 'Лесная почва', text: 'Местность под пологом леса: опавшая листва, мох и корни. Даёт древесину, дичь и грибы; под пашню землю сначала нужно расчистить.', base: 3, uses: ['Лесозаготовка', 'Охота', 'Собирательство'] },
  marsh: { name: 'Болото', text: 'Переувлажнённая низина с кочками, тростником и стоячей водой. Строить и ходить трудно, но здесь добывают торф, тростник и болотную руду.', base: 1, uses: ['Торф', 'Тростник'] },
  sand: { name: 'Песок', text: 'Песчаная местность — дюны, пляжи и наносы. Бедная почва почти ничего не родит, зато песок нужен для стекла и строительства.', base: 1, uses: ['Добыча песка'] },
  rock: { name: 'Скалы', text: 'Каменистая местность с выходами коренной породы. Земледелие невозможно, но здесь удобно ломать камень и искать руду.', base: 1, uses: ['Каменоломня', 'Рудник'] },
  river: { name: 'Река', text: 'Русло реки, пересекающей клетку. Река даёт воду, рыбу и путь для лодок; через неё нужен брод или мост.', base: 3, uses: ['Рыболовство', 'Водяная мельница'] },
  lake: { name: 'Озеро', text: 'Пресноводное озеро. Здесь ловят рыбу и берут воду; по воде можно плавать на лодках.', base: 2, uses: ['Рыболовство'] },
  sea: { name: 'Море', text: 'Открытая морская вода вокруг материка. Пройти можно только на корабле; здесь ловят рыбу и добывают соль.', base: 0, uses: ['Рыболовство', 'Мореплавание'] },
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

const SOIL = new Set(['Вспашка', 'Пастбище', 'Пчеловодство', 'Коневодство', 'Собирательство']);
/** Занятия на клетке; к тем, что зависят от почвы, — бонус по качеству (предварительно). */
export function bonuses(terrain, q) {
  const t = TERRAIN[terrain];
  if (!t || !q) return [];
  const v = (q - 3) * 5; // средняя клетка (3★) — без бонуса
  return t.uses.map((name) => ({ name, value: SOIL.has(name) ? v : 0 }));
}

const DAY = 86400000;
/** Номер дня по местной дате (погода меняется раз в сутки). */
export const dayNumber = (date) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / DAY);

export const WEATHER = {
  sun: { name: 'Яркое солнце', icon: '☀️', mood: 1 },
  clear: { name: 'Ясно', icon: '🌤️', mood: 1 },
  partly: { name: 'Переменная облачность', icon: '⛅', mood: 0 },
  cloudy: { name: 'Облачно', icon: '☁️', mood: 0 },
  fog: { name: 'Туман', icon: '🌫️', mood: -1 },
  rain: { name: 'Дождь', icon: '🌧️', mood: -1 },
  storm: { name: 'Гроза', icon: '⛈️', mood: -2 },
  snow: { name: 'Снег', icon: '🌨️', mood: -1 },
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
  return { key, ...w, temp: t, comfort };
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
