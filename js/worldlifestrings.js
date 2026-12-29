// Подписи блока «Жизнь мира» (js/worldlife.js) на трёх языках; добавляются в общий словарь i18n при импорте.
import { DICT } from './i18n.js';

const STRINGS = {
  en: { 'life.h': 'Life of the world', 'life.lords': 'New lords', 'life.domains': 'New domains' },
  uk: { 'life.h': 'Життя світу', 'life.lords': 'Нові лорди', 'life.domains': 'Нові домени' },
  ru: { 'life.h': 'Жизнь мира', 'life.lords': 'Новые лорды', 'life.domains': 'Новые домены' },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
