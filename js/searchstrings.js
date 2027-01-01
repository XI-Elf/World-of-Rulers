// Подписи поиска по игре (js/searchbox.js, js/sitesearch.js), которых нет в js/navstrings.js. Три языка, на «вы».
import { DICT } from './i18n.js';

export const SEARCH_STRINGS = {
  en: { 'search.forumWait': 'Searching the forum…', 'search.forumError': 'The forum could not be searched just now. Please try again a little later.' },
  uk: { 'search.forumWait': 'Шукаємо на форумі…', 'search.forumError': 'Зараз не вдалося пошукати на форумі. Спробуйте трохи згодом.' },
  ru: { 'search.forumWait': 'Ищем на форуме…', 'search.forumError': 'Сейчас не удалось поискать на форуме. Попробуйте чуть позже.' },
};
for (const [lang, s] of Object.entries(SEARCH_STRINGS)) Object.assign(DICT[lang], s);
