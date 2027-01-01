// Разделы сайта для полосы вкладок (компьютер) и их подписи на трёх языках.
// Модуль без DOM: подписи добавляются в общий словарь i18n при импорте (тесты в node).
import { DICT } from './i18n.js';

/** Вкладки по порядку: ключ, адрес, проверка «эта вкладка открыта». */
export const TABS = [
  { key: 'map', href: '/map', players: true, match: (p) => p === '/map' || p.startsWith('/map/') || p === '/map.html' || p === '/cell.html' },
  { key: 'forum', href: '/forum', match: (p) => p === '/forum' || p.startsWith('/forum/') },
  { key: 'encyclopedia', href: '/encyclopedia', match: (p) => p === '/encyclopedia' || p.startsWith('/encyclopedia/') || p === '/encyclopedia.html' },
  { key: 'rating', href: '/rating', match: (p) => p === '/rating' || p.startsWith('/rating/') },
  { key: 'armorial', href: '/armorial', match: (p) => p === '/armorial' || p.startsWith('/armorial/') || p.startsWith('/settlement/') }, // страница домена — в Гербовнике (автор, 26.12.2026)
  // «Что нового» не в полосе (автор, 01.01.2027): раздел открывается из меню лорда, меню гостя на телефоне, окна новостей и начальной страницы
  { key: 'news', href: '/news', bar: false, match: (p) => p === '/news' || p.startsWith('/news/') },
];

/** Вошёл ли игрок (есть сохранённая сессия; ключ — SESSION_KEY в account.js). Карта — только для игроков. */
export const signedInNow = () => {
  try { return !!JSON.parse(globalThis.localStorage?.getItem('wor.session') || 'null')?.refresh_token; } catch { return false; }
};
/** Вкладки, которые видит этот посетитель: гость не видит вкладок только для игроков. */
export const visibleTabs = (signedIn = signedInNow()) => TABS.filter((tab) => signedIn || !tab.players);

/** Вкладки полосы этого посетителя (без разделов, которых в полосе нет). */
export const barTabs = (signedIn = signedInNow()) => visibleTabs(signedIn).filter((tab) => tab.bar !== false);

/** Ключ открытой вкладки по адресу страницы (или null). */
export const activeTab = (pathname) => TABS.find((tab) => tab.match(pathname))?.key ?? null;

/** Разделы, которые открывает страница section.html. */
export const PAGES = ['rating', 'armorial', 'news'];
export const pageFromPath = (pathname) => {
  if (/^\/armorial\/[^/]+\/?$/.test(pathname)) return 'armorial'; // страница дома: /armorial/<фамилия>
  const m = /^\/([a-z]+)\/?$/.exec(pathname);
  return m && PAGES.includes(m[1]) ? m[1] : null;
};

const STRINGS = {
  en: {
    'nav.aria': 'Sections', 'nav.map': 'Map', 'nav.forum': 'Forum', 'nav.encyclopedia': 'Encyclopedia', 'nav.rating': 'Rating', 'nav.armorial': 'Armorial', 'nav.news': 'What’s new',
    'page.empty': 'Nothing here yet.',
    'um.toLord': 'Show my lord on the map', 'search.title': 'Search', 'search.ph': 'Search', 'search.hint': 'Encyclopedia articles, forum topics and posts, or a cell code such as 02900E01000N', 'search.none': 'Nothing found', 'search.cell': 'Open cell',
  },
  uk: {
    'nav.aria': 'Розділи', 'nav.map': 'Мапа', 'nav.forum': 'Форум', 'nav.encyclopedia': 'Енциклопедія', 'nav.rating': 'Рейтинг', 'nav.armorial': 'Гербовник', 'nav.news': 'Що нового',
    'page.empty': 'Поки що порожньо.',
    'um.toLord': 'Показати мого лорда на мапі', 'search.title': 'Пошук', 'search.ph': 'Пошук', 'search.hint': 'Статті енциклопедії, теми й дописи форуму або код клітинки, наприклад 02900E01000N', 'search.none': 'Нічого не знайдено', 'search.cell': 'Відкрити клітинку',
  },
  ru: {
    'nav.aria': 'Разделы', 'nav.map': 'Карта', 'nav.forum': 'Форум', 'nav.encyclopedia': 'Энциклопедия', 'nav.rating': 'Рейтинг', 'nav.armorial': 'Гербовник', 'nav.news': 'Что нового',
    'page.empty': 'Пока пусто.',
    'um.toLord': 'Показать моего лорда на карте', 'search.title': 'Поиск', 'search.ph': 'Поиск', 'search.hint': 'Статьи энциклопедии, темы и записи форума или код клетки, например 02900E01000N', 'search.none': 'Ничего не найдено', 'search.cell': 'Открыть клетку',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
