// Подписи фильтра карты, розы ветров, карточки гекса и подсказок снизу (js/mapui.js) на трёх языках.
import { DICT } from './i18n.js';

export const STRINGS = {
  en: {
    'mu.filter': 'Filter', 'mu.domains': 'Domains', 'mu.buildings': 'Buildings', 'mu.lords': 'Lords', 'mu.forest': 'Forest', 'mu.geology': 'Geology',
    'mu.rose': 'Show my lord on the map', 'mu.move': 'Move', 'mu.zoom': 'Zoom', 'mu.select': 'Select', 'mu.back': 'Back',
    'mu.card': 'Selected hex', 'mu.domain': 'Domain', 'mu.house': 'house {house}', 'mu.here': 'On the hex', 'mu.site': 'under construction', 'mu.weather': 'Weather', 'mu.open': 'Open the hex', 'mu.close': 'Close',
  },
  uk: {
    'mu.filter': 'Фільтр', 'mu.domains': 'Домени', 'mu.buildings': 'Будівлі', 'mu.lords': 'Лорди', 'mu.forest': 'Ліс', 'mu.geology': 'Геологія',
    'mu.rose': 'Показати мого лорда на мапі', 'mu.move': 'Рухати', 'mu.zoom': 'Масштаб', 'mu.select': 'Вибрати', 'mu.back': 'Назад',
    'mu.card': 'Вибраний гекс', 'mu.domain': 'Домен', 'mu.house': 'дім {house}', 'mu.here': 'На гексі', 'mu.site': 'будується', 'mu.weather': 'Погода', 'mu.open': 'Відкрити гекс', 'mu.close': 'Закрити',
  },
  ru: {
    'mu.filter': 'Фильтр', 'mu.domains': 'Домены', 'mu.buildings': 'Постройки', 'mu.lords': 'Лорды', 'mu.forest': 'Лес', 'mu.geology': 'Геология',
    'mu.rose': 'Показать моего лорда на карте', 'mu.move': 'Двигать', 'mu.zoom': 'Масштаб', 'mu.select': 'Выбрать', 'mu.back': 'Назад',
    'mu.card': 'Выбранный гекс', 'mu.domain': 'Домен', 'mu.house': 'дом {house}', 'mu.here': 'На гексе', 'mu.site': 'строится', 'mu.weather': 'Погода', 'mu.open': 'Открыть гекс', 'mu.close': 'Закрыть',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
