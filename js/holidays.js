// Праздники альманаха по обычному календарю (автор, 02.01.2027: «пусть календарь будет стандартным»).
// Дата каждого праздника — data/holidays.json (адрес статьи -> правило), откуда взята — docs/holidays-sources.json.
// Игровой день начинается в полночь UTC, поэтому и «сегодня» здесь считается по UTC.
// Правила: "ММ-ДД"; "easter+N" (N дней от Пасхи, западной); "nth:N:ДЕНЬ:ММ" (N-й день недели месяца, 0 — понедельник,
// N = -1 — последний); "friday13" — каждая пятница 13-го.
import { DICT } from './i18n.js';

const STRINGS = {
  en: { 'hol.date': 'Date', 'hol.today': 'today', 'hol.friday13': 'every Friday the 13th', 'hol.next': 'next: {date}', 'hol.todayIs': 'Today in the almanac' },
  uk: { 'hol.date': 'Дата', 'hol.today': 'сьогодні', 'hol.friday13': 'кожна п’ятниця 13-го', 'hol.next': 'найближча: {date}', 'hol.todayIs': 'Сьогодні в альманаху' },
  ru: { 'hol.date': 'Дата', 'hol.today': 'сегодня', 'hol.friday13': 'каждая пятница 13-го', 'hol.next': 'ближайшая: {date}', 'hol.todayIs': 'Сегодня в альманахе' },
};
for (const [code, s] of Object.entries(STRINGS)) Object.assign(DICT[code], s);

const DAY = 864e5;
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));

/** Западная Пасха года (григорианский календарь, алгоритм Мееуса — Джонса — Бутчера). */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, month, day);
}

/** Дни праздника в году y (UTC-полночь): массив дат; [] — если правило непонятно. */
export function datesIn(rule, y) {
  if (!rule) return [];
  let m;
  if ((m = /^(\d\d)-(\d\d)$/.exec(rule))) return [utc(y, +m[1], +m[2])];
  if ((m = /^easter([+-]\d+)$/.exec(rule))) return [new Date(easter(y).getTime() + Number(m[1]) * DAY)];
  if ((m = /^nth:(-?\d):(\d):(\d\d)$/.exec(rule))) {
    const n = +m[1], wd = +m[2], mon = +m[3];
    const days = [];
    for (let d = utc(y, mon, 1); d.getUTCMonth() === mon - 1; d = new Date(d.getTime() + DAY)) {
      if ((d.getUTCDay() + 6) % 7 === wd) days.push(d);
    }
    const hit = n === -1 ? days[days.length - 1] : days[n - 1];
    return hit ? [hit] : [];
  }
  if (rule === 'friday13') return Array.from({ length: 12 }, (_, i) => utc(y, i + 1, 13)).filter((d) => d.getUTCDay() === 5);
  return [];
}

const dayStart = (now = new Date()) => utc(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());

/** Праздник сегодня (по игровому дню, UTC)? */
export const isToday = (rule, now = new Date()) => datesIn(rule, now.getUTCFullYear()).some((d) => d.getTime() === dayStart(now).getTime());

/** Ближайший день праздника, начиная с сегодняшнего; null — если правила нет. */
export function nextDate(rule, now = new Date()) {
  const from = dayStart(now).getTime();
  for (const y of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
    const d = datesIn(rule, y).find((x) => x.getTime() >= from);
    if (d) return d;
  }
  return null;
}

/** Порядок по календарю: день года в текущем году (у «пятницы 13» — первая в году); без даты — в конец. */
export function sortKey(rule, now = new Date()) {
  const d = datesIn(rule, now.getUTCFullYear())[0];
  return d ? d.getTime() : Infinity;
}

/** Дата по-человечески: «25 декабря»; у плавающих праздников — ближайший день; у пятницы 13-го — «каждая…, ближайшая: …». */
export function dateText(rule, t, loc, now = new Date()) {
  const next = nextDate(rule, now);
  if (!next) return '';
  const fmt = (d, year) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(d);
  if (rule === 'friday13') return `${t('hol.friday13')}, ${t('hol.next', { date: fmt(next, true) })}`;
  return /^\d\d-\d\d$/.test(rule) ? fmt(next) : fmt(next, true);
}

let rules = null;
/** Правила дат: { адрес статьи: правило }. */
export function loadRules() {
  rules ??= fetch('/data/holidays.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return rules;
}

/** Праздники сегодняшнего игрового дня: [{ key, title }] на языке lang (названия — из списка альманаха в enc/). */
export async function todayHolidays(lang, now = new Date()) {
  const r = await loadRules();
  const keys = Object.keys(r).filter((k) => isToday(r[k], now));
  if (!keys.length) return [];
  const list = await fetch(`/enc/${lang}/almanac.json`).then((x) => (x.ok ? x.json() : [])).catch(() => []);
  const title = Object.fromEntries(list.map((x) => [x.k, x.t]));
  return keys.filter((k) => title[k]).map((k) => ({ key: k, title: title[k] }));
}
