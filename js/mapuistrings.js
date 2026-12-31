// Подписи розы ветров и подсказок снизу (js/mapui.js) на трёх языках.
import { DICT } from './i18n.js';

export const STRINGS = {
  en: {
    'mu.rose': 'Show my lord on the map', 'mu.move': 'Move', 'mu.zoom': 'Zoom', 'mu.select': 'Select',
  },
  uk: {
    'mu.rose': 'Показати мого лорда на мапі', 'mu.move': 'Рухати', 'mu.zoom': 'Масштаб', 'mu.select': 'Вибрати',
  },
  ru: {
    'mu.rose': 'Показать моего лорда на карте', 'mu.move': 'Двигать', 'mu.zoom': 'Масштаб', 'mu.select': 'Выбрать',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
