// Гербовник: игровые дома. Пока 13 вымышленных фамилий, выбранных наугад (без гербов);
// список постоянный, чтобы у дома было одно имя на всех страницах и языках.
// Модуль без DOM: названия добавляются в общий словарь i18n при импорте.
import { DICT } from './i18n.js';

const NAMES = {
  valdren:    ['Valdren', 'Вальдрен', 'Вальдрен'],
  orlesk:     ['Orlesk', 'Орлеськ', 'Орлеск'],
  torvane:    ['Torvane', 'Торвейн', 'Торвейн'],
  hallebrand: ['Hallebrand', 'Галлебранд', 'Халлебранд'],
  mirevald:   ['Mirevald', 'Міревальд', 'Миревальд'],
  castrel:    ['Castrel', 'Кастрель', 'Кастрель'],
  wendmoor:   ['Wendmoor', 'Вендмур', 'Вендмур'],
  brannick:   ['Brannick', 'Браннік', 'Бранник'],
  sedrow:     ['Sedrow', 'Седроу', 'Седроу'],
  ulmark:     ['Ulmark', 'Ульмарк', 'Ульмарк'],
  aldervane:  ['Aldervane', 'Альдервейн', 'Альдервейн'],
  grisholm:   ['Grisholm', 'Грісгольм', 'Грисхольм'],
  esterlin:   ['Esterlin', 'Естерлін', 'Эстерлин'],
};

/** Ключи домов в порядке гербовника (по алфавиту английских названий). */
export const HOUSES = Object.keys(NAMES).sort((a, b) => NAMES[a][0].localeCompare(NAMES[b][0]));

const HOUSE = { en: 'House {name}', uk: 'Дім {name}', ru: 'Дом {name}' };
['en', 'uk', 'ru'].forEach((lang, i) => {
  for (const [k, n] of Object.entries(NAMES)) DICT[lang][`house.${k}`] = HOUSE[lang].replace('{name}', n[i]);
});
