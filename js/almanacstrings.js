// Тексты вкладки «Строительство» об условиях альманаха (js/almanac.js).
import { DICT } from './i18n.js';

const STRINGS = {
  en: {
    'alm.no': 'Not on this hex', 'alm.terrain': 'the terrain does not suit: {list}', 'alm.terrain.none': 'the terrain does not suit', 'alm.base': 'is built on a square', 'alm.near': 'another one is nearer than {n} yin', 'alm.road': 'needs a road beside it: a street or a square',
    'alm.more': 'The almanac also allows here: {n}', 'alm.more.d': 'These buildings suit the terrain by the almanac, but they are not in the game yet.', 'alm.lacks': 'not in the game yet: {list}', 'alm.asks': 'requires: {list}', 'alm.bare': 'the almanac has no recipe', 'alm.soon': 'the materials are there, the building is not in the game yet',
  },
  uk: {
    'alm.no': 'На цьому гексі не можна', 'alm.terrain': 'не підходить місцевість: {list}', 'alm.terrain.none': 'не підходить місцевість', 'alm.base': 'будується на площі', 'alm.near': 'інша така споруда ближче ніж за {n} інів', 'alm.road': 'потрібна дорога поруч: вулиця або площа',
    'alm.more': 'Альманах дозволяє тут ще: {n}', 'alm.more.d': 'За альманахом ці споруди підходять до місцевості, але в грі їх іще немає.', 'alm.lacks': 'у грі ще немає: {list}', 'alm.asks': 'потрібно: {list}', 'alm.bare': 'в альманасі немає рецепта', 'alm.soon': 'матеріали є, самої споруди в грі ще немає',
  },
  ru: {
    'alm.no': 'На этом гексе нельзя', 'alm.terrain': 'не подходит местность: {list}', 'alm.terrain.none': 'не подходит местность', 'alm.base': 'строится на площади', 'alm.near': 'другая такая постройка ближе чем в {n} инях', 'alm.road': 'нужна дорога рядом: улица или площадь',
    'alm.more': 'Альманах разрешает здесь ещё: {n}', 'alm.more.d': 'По альманаху эти постройки подходят к местности, но в игре их ещё нет.', 'alm.lacks': 'в игре ещё нет: {list}', 'alm.asks': 'требуется: {list}', 'alm.bare': 'в альманахе нет рецепта', 'alm.soon': 'материалы есть, самой постройки в игре ещё нет',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export const ALMANAC_STRINGS = STRINGS;
