// Семь рейтингов лордов: порядок, подписи и что считается, на трёх языках.
// Модуль без DOM: подписи добавляются в общий словарь i18n при импорте (тесты в node).
import { DICT } from './i18n.js';

/** Рейтинги по порядку. ready — уже есть что считать; остальные ждут своих механик и показываются пустыми. */
export const RATINGS = [
  { key: 'wealth' }, { key: 'strength' }, { key: 'population' }, { key: 'age', ready: true },
  { key: 'kills' }, { key: 'losses' }, { key: 'vassals' },
];

/** Рейтинг из адреса /rating#ключ; без ключа — первый, в котором уже есть данные. */
export const ratingFromHash = (hash) => RATINGS.find((r) => `#${r.key}` === hash)
  ?? RATINGS.find((r) => r.ready) ?? RATINGS[0];

const STRINGS = {
  en: {
    'rating.tabs': 'Ratings', 'rating.place': 'Place', 'rating.lord': 'Lord', 'rating.you': 'you',
    'rating.loading': 'Loading…', 'rating.error': 'Could not load the rating. Try again later.',
    'rating.wealth': 'Wealth', 'rating.wealth.d': 'Money and goods at market price.',
    'rating.strength': 'Strength', 'rating.strength.d': 'Fighting strength of the army now.',
    'rating.population': 'Population', 'rating.population.d': "People in the lord's own domains, without the domains of vassals.",
    'rating.age': 'Age', 'rating.age.d': 'How many days the lord has lived. Lords of players away for more than 30 days are hidden.',
    'rating.kills': 'Kills', 'rating.kills.d': 'Enemy warriors killed in battle, of all time.',
    'rating.losses': 'Losses', 'rating.losses.d': 'Own warriors lost in battle, of all time.',
    'rating.vassals': 'Vassals', 'rating.vassals.d': 'Direct vassals and vassals of vassals.',
    'rating.days': { one: '{n} day', other: '{n} days' },
  },
  uk: {
    'rating.tabs': 'Рейтинги', 'rating.place': 'Місце', 'rating.lord': 'Лорд', 'rating.you': 'ви',
    'rating.loading': 'Завантаження…', 'rating.error': 'Не вдалося завантажити рейтинг. Спробуйте пізніше.',
    'rating.wealth': 'Багатство', 'rating.wealth.d': 'Гроші й товари за ринковою ціною.',
    'rating.strength': 'Сила', 'rating.strength.d': 'Бойова сила армії зараз.',
    'rating.population': 'Населення', 'rating.population.d': 'Мешканці власних доменів, без доменів васалів.',
    'rating.age': 'Старість', 'rating.age.d': 'Скільки днів живе лорд. Лорди гравців, яких немає понад 30 днів, приховані.',
    'rating.kills': 'Убивства', 'rating.kills.d': 'Чужі воїни, убиті в боях за весь час.',
    'rating.losses': 'Втрати', 'rating.losses.d': 'Власні воїни, які загинули в боях за весь час.',
    'rating.vassals': 'Васали', 'rating.vassals.d': 'Прямі васали та васали васалів.',
    'rating.days': { one: '{n} день', few: '{n} дні', many: '{n} днів', other: '{n} дня' },
  },
  ru: {
    'rating.tabs': 'Рейтинги', 'rating.place': 'Место', 'rating.lord': 'Лорд', 'rating.you': 'вы',
    'rating.loading': 'Загрузка…', 'rating.error': 'Не удалось загрузить рейтинг. Попробуйте позже.',
    'rating.wealth': 'Богатство', 'rating.wealth.d': 'Деньги и товары по рыночной цене.',
    'rating.strength': 'Сила', 'rating.strength.d': 'Боевая сила армии сейчас.',
    'rating.population': 'Население', 'rating.population.d': 'Жители своих доменов, без доменов вассалов.',
    'rating.age': 'Старость', 'rating.age.d': 'Сколько дней живёт лорд. Лорды игроков, которых нет больше 30 дней, скрыты.',
    'rating.kills': 'Убийства', 'rating.kills.d': 'Чужие воины, убитые в боях за всё время.',
    'rating.losses': 'Потери', 'rating.losses.d': 'Свои воины, погибшие в боях за всё время.',
    'rating.vassals': 'Вассалы', 'rating.vassals.d': 'Прямые вассалы и вассалы вассалов.',
    'rating.days': { one: '{n} день', few: '{n} дня', many: '{n} дней', other: '{n} дня' },
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
