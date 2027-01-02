// Панель под полем клетки (просьба автора игры, 25.12.2026, образец — снимки Lands of Lords): шесть вкладок действий
// и журнал — кто прибыл и что случилось. Журнал виден, только пока на клетке стоит свой персонаж (решает сервер,
// supabase/migrations/0014_cell_log.sql). Здесь значки, тексты (EN, UK, RU) и разметка; поведение — js/cell.js.
import { DICT, t, locale } from './i18n.js';
import { esc } from './common.js';
import { encUrl } from './enctree.js';
import './economystrings.js'; // названия построек
import './worksstrings.js'; // ремонт в журнале

/** Вкладки по порядку; misc — движение и всё, что не вошло в другие. */
export const ACT_TABS = ['misc', 'build', 'produce', 'train', 'titles', 'speech'];
import { nm } from './translit.js';
import { MORE_KINDS, logKey } from './celllogmore.js';

const gear = (() => { // шестерня: восемь зубцов
  const p = [];
  for (let i = 0; i < 8; i++) for (const [r, d] of [[7.2, -0.27], [10.4, -0.17], [10.4, 0.17], [7.2, 0.27]]) { const a = (i * Math.PI) / 4 + d; p.push(`${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`); }
  return `<path fill-rule="evenodd" d="M${p.join('L')}ZM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z"/>`;
})();
const ICONS = {
  misc: gear,
  build: '<circle cx="9.2" cy="3.6" r="2.3"/><path d="M6.4 6.6 10.6 7.4 13.6 11l3 .8-.5 1.8-3.7-.9-1.7-1.9-.9 3.5 2.5 2.7V22H10.200v-4.300L7 14.800 5.300 18.200 2.600 22 1 20.800l2.500-3.700Z"/><path d="m5.600 9.400 11.600 7.400-.7 1.100L4.900 10.500Z"/><path d="M14 22c.8-3 2.300-4.600 4.300-4.600S22 19 23 22Z"/>',
  produce: '<path fill-rule="evenodd" d="M7.500 2.500h9v8h-9Zm2 2v4h5v-4ZM2 13h9v8.500H2Zm2 2v4.500h5V15ZM13 13h9v8.500h-9Zm2 2v4.500h5V15Z"/>',
  train: '<path d="M12 4 .8 9.200 12 14.400l8.600-4V16h1.600V9.600l1-.4Z"/><path d="M5.200 13v4.300c1.800 1.700 4 2.500 6.800 2.500s5-.8 6.800-2.500V13L12 16.200Z"/>',
  titles: '<path d="M2 4.600c2.400 0 4.200-.6 5.700-1.800C9 3.900 10 4.300 11 4.500 9.400 6 8.700 7.600 8.700 9.400c0 3.300.6 6 2 8.300-.8.900-1.700 1.600-2.900 2.300C3.900 17.700 2 13.500 2 8.600Z"/><path d="M10.300 7.300c2.400 0 4.200-.6 5.900-1.900 1.700 1.300 3.500 1.900 5.900 1.900v3.500c0 4.900-1.900 8.700-5.900 11.200-4-2.500-5.900-6.300-5.900-11.200Z"/>',
  speech: '<path fill-rule="evenodd" d="M1.500 4.200c3.600 1.200 7 1.200 10.600 0v3.500c-1.500.6-2.500 1.700-2.500 3.300v4.700c-.9.700-1.800 1-2.800 1-3.300 0-5.300-3.500-5.300-7.500Zm2 3.600c.3 1.100 2.100 1.200 2.700.2-.9-.5-1.800-.6-2.700-.2Zm.6 5.300c1.300-.9 2.900-1 4.200-.3-1.200-2-3.300-1.800-4.200.3Z"/><path fill-rule="evenodd" d="M11.300 8.700c3.700 1.200 7.400 1.200 11.200 0v5c0 4.200-2.200 7.700-5.600 7.700s-5.600-3.500-5.600-7.700Zm2.200 3.900c.6 1 2.300 1 2.700-.1-.9-.4-1.800-.4-2.700.1Zm4.200-.1c.4 1.100 2.100 1.100 2.700.1-.9-.5-1.800-.5-2.700-.1ZM13.800 16c1.300 3.600 5 3.600 6.300 0-2 .9-4.300.9-6.300 0Z"/>',
};

const STRINGS = {
  en: {
    'acts.misc': 'Various actions', 'acts.build': 'Construction', 'acts.produce': 'Resource production', 'acts.train': 'Training', 'acts.titles': 'Titles and organizations', 'acts.speech': 'Public speeches',
    'acts.away': '{name} is on another hex. You can act only on the hex where your character stands.', 'acts.walks': '{name} is on the way and will act again on arrival.', 'acts.off': '{name} is not on the map yet.',
    'acts.found': 'A settlement can be founded on this hex.', 'acts.found.btn': 'Go to founding',
    'acts.build.none': 'There is nothing to build on this hex yet.', 'acts.produce.none': 'Production has not appeared in the game yet.', 'acts.train.none': 'Training has not appeared in the game yet.',
    'acts.titles.none': 'Titles and organizations have not appeared in the game yet.', 'acts.speech.none': 'Public speeches have not appeared in the game yet.',
    'log.h': 'Log of the hex', 'log.arrive': 'Arrival of {name}.', 'log.found': '{name} founded the settlement {title}.', 'log.build': 'Construction begun: {building}. Lord: {name}.', 'log.built': 'Building completed: {building}. Lord: {name}.', 'log.depart': 'Departure of {name}.', 'log.raze': 'Pulled down: {building}. Lord: {name}.',
    'log.away': 'The log of this hex can be read while your character stands on it.', 'log.none': 'Nothing has happened here in the last week.', 'log.load': 'Loading the log…', 'log.offline': 'The log could not be loaded.',
    'log.help': 'About arrival', 'time.yesterday': 'Yesterday',
  },
  uk: {
    'acts.misc': 'Різні дії', 'acts.build': 'Будівництво', 'acts.produce': 'Виробництво ресурсів', 'acts.train': 'Навчання', 'acts.titles': 'Титули й організації', 'acts.speech': 'Публічні виступи',
    'acts.away': '{name} на іншому гексі. Діяти можна лише там, де стоїть ваш персонаж.', 'acts.walks': '{name} у дорозі. Діяти можна буде після прибуття.', 'acts.off': '{name} ще не на карті.',
    'acts.found': 'На цьому гексі можна заснувати поселення.', 'acts.found.btn': 'До заснування',
    'acts.build.none': 'На цьому гексі поки нічого будувати.', 'acts.produce.none': 'Виробництва в грі ще немає.', 'acts.train.none': 'Навчання в грі ще немає.',
    'acts.titles.none': 'Титулів та організацій у грі ще немає.', 'acts.speech.none': 'Публічних виступів у грі ще немає.',
    'log.h': 'Журнал гекса', 'log.arrive': 'Прибуття: {name}.', 'log.found': 'Засновано поселення {title}. Засновник: {name}.', 'log.build': 'Почато будівництво: {building}. Лорд: {name}.', 'log.built': 'Споруду збудовано: {building}. Лорд: {name}.', 'log.depart': 'Відбуття: {name}.', 'log.raze': 'Знесено: {building}. Лорд: {name}.',
    'log.away': 'Журнал цього гекса можна читати, поки на ньому стоїть ваш персонаж.', 'log.none': 'За останній тиждень тут нічого не сталося.', 'log.load': 'Завантажуємо журнал…', 'log.offline': 'Не вдалося завантажити журнал.',
    'log.help': 'Про прибуття', 'time.yesterday': 'Учора',
  },
  ru: {
    'acts.misc': 'Различные действия', 'acts.build': 'Строительство', 'acts.produce': 'Производство ресурсов', 'acts.train': 'Обучение', 'acts.titles': 'Титулы и организации', 'acts.speech': 'Публичные выступления',
    'acts.away': '{name} на другом гексе. Действовать можно только там, где стоит ваш персонаж.', 'acts.walks': '{name} в пути. Действовать можно будет после прибытия.', 'acts.off': '{name} ещё не на карте.',
    'acts.found': 'На этом гексе можно основать поселение.', 'acts.found.btn': 'К основанию',
    'acts.build.none': 'На этом гексе пока нечего строить.', 'acts.produce.none': 'Производства в игре ещё нет.', 'acts.train.none': 'Обучения в игре ещё нет.',
    'acts.titles.none': 'Титулов и организаций в игре ещё нет.', 'acts.speech.none': 'Публичных выступлений в игре ещё нет.',
    'log.h': 'Журнал гекса', 'log.arrive': 'Прибытие: {name}.', 'log.found': 'Основано поселение {title}. Основатель: {name}.', 'log.build': 'Начата стройка: {building}. Лорд: {name}.', 'log.built': 'Здание построено: {building}. Лорд: {name}.', 'log.depart': 'Отбытие: {name}.', 'log.raze': 'Снесено: {building}. Лорд: {name}.',
    'log.away': 'Журнал этого гекса можно читать, пока на нём стоит ваш персонаж.', 'log.none': 'За последнюю неделю здесь ничего не произошло.', 'log.load': 'Загружаем журнал…', 'log.offline': 'Не удалось загрузить журнал.',
    'log.help': 'О прибытии', 'time.yesterday': 'Вчера',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export const ACT_STRINGS = STRINGS;

/** Ряд вкладок; название — подсказкой при наведении и для чтения с экрана. */
export const tabsHtml = (tab) => ACT_TABS.map((k) => `<button type="button" role="tab" class="act-slot" id="act-tab-${k}" data-act="${k}" data-tip="${t(`acts.${k}`)}" aria-label="${t(`acts.${k}`)}" aria-controls="act-panel" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg></button>`).join('');

/** «Сегодня 09:06:13», «Вчера 17:23:41», «14 дек. 2026 г. 17:23:41». */
export function logTime(at, now = new Date()) {
  const d = new Date(at), day = (v) => new Date(v.getFullYear(), v.getMonth(), v.getDate()).getTime();
  const ago = Math.round((day(now) - day(d)) / 86400e3);
  const date = ago === 0 ? t('time.today') : ago === 1 ? t('time.yesterday') : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
  return `${date} ${d.toLocaleTimeString('en-GB')}`;
}

const LOG_KINDS = ['arrive', 'depart', 'found', 'build', 'built', 'raze', 'repair', 'repaired', ...MORE_KINDS]; // за последние 7 дней (cell_log)
/** Журнал: state — 'away' | 'load' | 'offline' | список событий cell_log (новые сверху). */
export function logHtml(state, now = new Date()) {
  const note = (key) => `<p class="log-note">${t(key)}</p>`;
  const head = `<h2>${t('log.h')}</h2>`;
  if (!Array.isArray(state)) return head + note(`log.${state}`);
  if (!state.length) return head + note('log.none');
  return `${head}<ol>${state.filter((e) => LOG_KINDS.includes(e.kind)).map((e) => {
    const name = `<a href="/lord/${Number(e.lord)}">${esc(nm(e.name))}</a>`, title = `<a href="/settlement/${Number(e.settlement)}">${esc(nm(e.title ?? ''))}</a>`;
    const help = e.kind === 'arrive' || e.kind === 'depart' ? `<a class="move-help more" href="${encUrl('move')}" title="${t('log.help')}" aria-label="${t('log.help')}">?</a>` : '';
    return `<li><div><time datetime="${esc(e.at)}">${logTime(e.at, now)}</time><br>${t(logKey(e), { name, title, building: e.building ? esc(t(`eco.b.${e.building}`).toLowerCase()) : '' })}</div>${help}</li>`;
  }).join('')}</ol>`;
}
