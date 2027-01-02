// Хозяйство поселения (клиент): подписи чисел, прогнозы для страницы, запросы с повтором. Модуль без DOM.
// Правила и числа — на сервере (supabase/migrations/0015_economy.sql, 0016_places.sql), браузер получает их из economy_catalog.
import { t, locale } from './i18n.js';
import './economystrings.js';
import './worksstrings.js';
import { isMarket } from './almanacbuildings.js'; // рыночная площадь и её стадии: docs/almanac-buildings.md

/** Монеты из микромонет: «1 498,25». */
export const coins = (micros, digits = 2) => (micros / 1e6).toLocaleString(locale(), { minimumFractionDigits: 0, maximumFractionDigits: digits });
/** Количество товара или людей из тысячных: целое вниз, чтобы не обещать того, чего нет. */
export const amount = (milli) => Math.floor(milli / 1000).toLocaleString(locale());
/** Цена, введённая игроком («0,35»), в микромонетах или null. */
export function parsePrice(text) {
  const s = String(text).trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{1,3})?$/.test(s)) return null;
  const v = Math.round(Number(s) * 1e6);
  return v >= 1000 && v <= 1e9 ? v : null;
}
/** Целое от min до max или null. */
export function parseWhole(text, min, max) {
  const s = String(text).trim();
  if (!/^\d{1,9}$/.test(s)) return null;
  const v = Number(s);
  return v >= min && v <= max ? v : null;
}

const typeOf = (cat, code) => cat.buildings.find((b) => b.code === code);

/** На сколько дней хватит еды при нынешнем пайке. */
export function foodDays(cat, eco) {
  const have = cat.resources.filter((r) => r.food).reduce((n, r) => n + (eco.stocks[r.code] || 0), 0);
  const need = (eco.persons * eco.ration_bp) / 10000;
  return need > 0 ? have / need : Infinity;
}

/**
 * Из чего складывается благополучие: те же доли, что в economy.sync (миграция 0015), по итогам последнего дня.
 * { food, house, wage, order, goal } в процентах; goal — к чему идёт благополучие, за день проходя 1/30 разницы. null — первый день ещё не прошёл.
 */
export function moodParts(eco) {
  const l = eco.last, people = l ? eco.persons - l.people : 0; // людей было в тот день, тысячные
  if (people <= 0) return null;
  const food = 50 * Math.min(1.25, l.eaten / people), house = 20 * Math.min(1, (eco.housing * 1000) / people);
  const wage = 15 * Math.min(1, (l.wages - l.tax) / (people * 400)), order = 15; // порядок пока всегда полный
  return { food, house, wage, order, goal: food + house + wage + order };
}

/** Условия прихода поселенцев (economy.sync) и сколько их ждать за день, тысячные человека: 0, пока не выполнены все три. */
export function newcomers(cat, eco) {
  const free = eco.housing * 1000 - eco.persons, days = foodDays(cat, eco);
  const mood = eco.mood > 800000, house = free > 0, food = days >= 10;
  const come = mood && house && food ? Math.min(free, (eco.persons * Math.min(eco.mood - 800000, 200000)) / 2e7) : 0;
  return { mood, house, food, free: Math.max(free, 0), days, come };
}

/** Свободные клетки угодья: занятое — готовые постройки и стройки. */
export function freeLand(cat, eco, land) {
  let used = 0;
  for (const [code, [count]] of Object.entries(eco.works)) if (typeOf(cat, code).land === land) used += count * typeOf(cat, code).cells;
  for (const s of eco.sites) if (s.op !== 'repair' && s.type && typeOf(cat, s.type).land === land) used += typeOf(cat, s.type).cells;
  return (eco.land[land] || 0) - used;
}

/** Сколько чего нужно на постройку, тысячные: сумма по видам работ { timber: 12000, nails: 25000 }. */
export function needs(b) {
  const out = {};
  for (const j of b.jobs ?? []) for (const [r, q] of Object.entries(j.need ?? {})) out[r] = (out[r] || 0) + q;
  return out;
}
/** Чего не хватает на постройку, целыми единицами: [[код, единиц]]. Так же считает действие supply на сервере. */
export const missing = (eco, b) => Object.entries(needs(b)).map(([r, q]) => [r, Math.ceil((q - (eco.stocks?.[r] || 0)) / 1000)]).filter(([, n]) => n > 0);
/** Цена недостающего у странствующего купца, микромонеты. */
export const supplyCost = (cat, eco, b) => missing(eco, b).reduce((sum, [r, n]) => sum + Math.floor((n * cat.resources.find((v) => v.code === r).price * cat.supply_bp) / 1e4), 0);

/** Занят ли лорд: работает на какой-то стройке, в том числе в другом поселении. Старый ответ сервера — любая стройка с лордом. */
const lordBusy = (eco) => (eco.unit ? !!eco.unit.site || eco.sites.some((s) => s.legacy && s.lord != null) : eco.sites.some((s) => s.lord != null));
/** Почему нельзя построить: null, 'busy', 'no_land', 'no_goods', 'tired' или 'no_tools'. Решает всё равно сервер. */
export function buildBlock(cat, eco, b) {
  if (lordBusy(eco)) return 'busy';
  if (b.land && freeLand(cat, eco, b.land) < b.cells) return 'no_land';
  if (missing(eco, b).length) return 'no_goods';
  if (eco.unit && eco.unit.energy <= 2000) return 'tired';
  if (eco.unit && !eco.unit.tools.length && !(eco.stocks.tools >= 1000) && (b.jobs ?? []).some((j) => j.tool ?? j.job !== 'surveying')) return 'no_tools';
  return null;
}

/** Когда закончатся стройки, по часам этого устройства: сервер присылает, сколько секунд осталось (left). */
export function stamp(eco, now = Date.now()) {
  for (const s of eco?.sites ?? []) { s.read = now; s.ends = s.ends_at === null ? null : now + s.left * 1000; } // null — стоит
  return eco;
}
/** Доля готового у стройки, 0–1. */
export const siteDone = (s, now = Date.now()) => (s?.share != null ? (s.ends ? Number(s.share) + (1 - s.share) * Math.min(1, Math.max(0, (now - s.read) / Math.max(1, s.ends - s.read))) : Number(s.share)) : s?.ends ? Math.min(1, Math.max(0, 1 - (s.ends - now) / (new Date(s.ends_at) - new Date(s.starts_at)))) : null);

/** То же для гекса, ответ economy_hex: null — гекс ничей. first — этот запрос, если он уже послан. */
export async function loadHex(api, x, y, first = api.hex(x, y)) {
  const eco = stamp(await first);
  if (!eco || (eco.open && eco.ground !== false && eco.terrain !== null && eco.trees !== null)) return eco; // terrain, trees: null — сервер ещё не знает местность по альманаху или деревья
  await api.open(eco.id);
  return stamp(await api.hex(x, y));
}

/** Что стоит на гексе: { type, site, spec, was, op, ends, done } или null; spec — специализация (ремесло) постройки. site — номер стройки, type — что строится, was — что здесь было
 * и пока служит; ends и done (доля 0–1) известны только лорду поселения. */
export function placeAt(cat, eco, x, y) {
  const p = eco?.places?.find((q) => q[0] === x && q[1] === y);
  if (!p) return null;
  const site = p[3] == null ? null : eco.sites?.find((s) => s.id === p[3]);
  return { type: site?.type ?? p[2], site: p[3], spec: p[4] ?? null, was: site?.was ?? null, op: site?.op ?? null, ends: site?.ends ?? null, off: !!site?.jobs?.length && !site.crew?.length, done: siteDone(site) };
}

/** Рыночные площади не в центре (в центре — сама площадь, перестроенная): [[x, y], …]. */
export const farMarkets = (eco, s) => (eco.places ?? []).filter((q) => isMarket(q[2]) && q[3] == null && !(q[0] === s.x && q[1] === s.y));

/** Есть ли в поселении рыночная площадь: без неё на его рынке не подают заявок. */
export const hasMarket = (eco) => Object.keys(eco.works ?? {}).some(isMarket); // и стадии альманаха market2, market3

/** Чего не хватает: еды меньше чем на 10 дней или сырья постройкам меньше чем на 3 дня. [{ code, days }] */
export function shortages(cat, eco) {
  const out = [], days = foodDays(cat, eco);
  if (days < 10) out.push({ code: 'food', days });
  const need = {};
  for (const [code, [count, crew]] of Object.entries(eco.works)) {
    const b = typeOf(cat, code);
    if (b.workers) for (const [r, q] of Object.entries(b.in)) need[r] = (need[r] || 0) + (q * Math.min(crew, count * b.workers)) / b.workers;
  }
  for (const [r, q] of Object.entries(need)) if (q > 0 && (eco.stocks[r] || 0) / q < 3) out.push({ code: r, days: (eco.stocks[r] || 0) / q });
  return out;
}

/** Сколько заплатит купец за units единиц: то же правило, что в economy_do (действие merchant); null — не хватит кошелька. */
export function merchantPays(cat, eco, code, units) {
  const F = cat.purse, P = cat.resources.find((r) => r.code === code).price;
  const left = (eco.purse + 1.5 * F) * Math.exp((-0.4 * P * units) / F) - 1.5 * F;
  return left < 0 ? null : Math.floor(eco.purse - left);
}

/**
 * Команда серверу. Если связь оборвалась, та же команда с тем же номером уходит ещё раз: сервер выполнит её один раз.
 */
export async function command(api, id, action, args = {}, key = crypto.randomUUID()) {
  try { return stamp(await api.act(id, action, args, key)); } catch (e) {
    if (e.code !== 'offline') throw e;
    return stamp(await api.act(id, action, args, key));
  }
}

/** Хозяйство поселения; ещё не открытое или без гексов — открывает (земля домена считается на сервере один раз). */
export async function loadEconomy(api, id, first = api.get(id)) { // first — первый запрос, если он уже послан
  const eco = stamp(await first);
  if (eco.open && eco.ground !== false) return eco;
  await api.open(id);
  return stamp(await api.get(id));
}

/** Текст ошибки хозяйства или null, если код не из хозяйства. */
export function economyError(code) {
  const key = `eco.err.${String(code).replace(/^eco_/, '')}`, s = t(key);
  return String(code).startsWith('eco_') ? (s === key ? t('eco.err.other') : s) : null;
}
