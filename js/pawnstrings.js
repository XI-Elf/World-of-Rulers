// Тексты пешек (персонажи на карте) на трёх языках (EN, UK, RU). pawn.err.* — коды сервера (0009_pawns.sql).
import { DICT, t } from './i18n.js';
import { accountError } from './accountstrings.js';

const STRINGS = {
  en: {
    'pawn.move.h': 'Movement', 'pawn.move.go': 'Go', 'pawn.move.now': 'Arrival: at once', 'pawn.move.first': 'First appearance on the map',
    'pawn.map.way': 'Path of {name} to {code}. Open the cell to set off.',
    'pawn.chars.h': 'Your characters', 'pawn.chars.none': 'You have no characters yet.', 'pawn.chars.load': 'Loading characters…',
    'pawn.chars.offline': 'Characters could not be loaded. Check the internet and reload the page.',
    'pawn.here': 'on this cell', 'pawn.at': 'on {code}', 'pawn.off': 'not on the map yet',
    'pawn.pick': 'Select {name}', 'pawn.unpick': 'Deselect {name}', 'pawn.aria': '{name}, house {house}', 'pawn.yours': 'your character',
    'pawn.act.here': '{name} is on this cell: actions here are open to you.', 'pawn.act.drag': 'Drag the pawn to move it to another place in the cell.',
    'pawn.act.away': '{name} is on {code}. You can act only on the cell where your pawn stands.',
    'pawn.act.off': '{name} is not on the map yet. You can act only on the cell where your pawn stands.',
    'pawn.water': 'A pawn cannot stand on water.',
    'pawn.map.pick': 'Tap a point on the map to move {name} there.', 
    'pawn.map.open': 'Open the cell', 'pawn.map.cancel': 'Cancel', 'pawn.map.show': 'Show', 'pawn.map.unselect': 'Deselect',
    
    'pawn.err.not_yours': 'This is not your character.', 'pawn.err.outside': 'This cell is outside the map.', 'pawn.err.bad_slot': 'There is no such place in the cell.',
    'pawn.err.rate': 'Too many moves. Wait a minute and try again.',
  },
  uk: {
    'pawn.move.h': 'Рух', 'pawn.move.go': 'Іти', 'pawn.move.now': 'Прибуття: одразу', 'pawn.move.first': 'Перша поява на карті',
    'pawn.map.way': 'Шлях {name} до {code}. Відкрийте клітинку, щоб вирушити.',
    'pawn.chars.h': 'Ваші персонажі', 'pawn.chars.none': 'У вас ще немає персонажів.', 'pawn.chars.load': 'Завантажуємо персонажів…',
    'pawn.chars.offline': 'Не вдалося завантажити персонажів. Перевірте інтернет і оновіть сторінку.',
    'pawn.here': 'на цій клітинці', 'pawn.at': 'на {code}', 'pawn.off': 'ще не на карті',
    'pawn.pick': 'Вибрати: {name}', 'pawn.unpick': 'Зняти вибір: {name}', 'pawn.aria': '{name}, дім {house}', 'pawn.yours': 'ваш персонаж',
    'pawn.act.here': '{name} на цій клітинці: дії тут вам доступні.', 'pawn.act.drag': 'Пішака можна перетягнути на інше місце в клітинці.',
    'pawn.act.away': '{name} зараз на клітинці {code}. Діяти можна лише там, де стоїть ваш пішак.',
    'pawn.act.off': '{name} ще не на карті. Діяти можна лише там, де стоїть ваш пішак.',
    'pawn.water': 'Пішак не може стояти на воді.',
    'pawn.map.pick': 'Натисніть точку на карті, щоб перемістити туди: {name}.', 
    'pawn.map.open': 'Відкрити клітинку', 'pawn.map.cancel': 'Скасувати', 'pawn.map.show': 'Показати', 'pawn.map.unselect': 'Зняти вибір',
    
    'pawn.err.not_yours': 'Це не ваш персонаж.', 'pawn.err.outside': 'Ця клітинка за межами карти.', 'pawn.err.bad_slot': 'У клітинці немає такого місця.',
    'pawn.err.rate': 'Забагато ходів. Зачекайте хвилину й спробуйте знову.',
  },
  ru: {
    'pawn.move.h': 'Движение', 'pawn.move.go': 'Идти', 'pawn.move.now': 'Прибытие: сразу', 'pawn.move.first': 'Первое появление на карте',
    'pawn.map.way': 'Путь {name} к {code}. Откройте клетку, чтобы отправиться.',
    'pawn.chars.h': 'Ваши персонажи', 'pawn.chars.none': 'У вас ещё нет персонажей.', 'pawn.chars.load': 'Загружаем персонажей…',
    'pawn.chars.offline': 'Не удалось загрузить персонажей. Проверьте интернет и обновите страницу.',
    'pawn.here': 'на этой клетке', 'pawn.at': 'на {code}', 'pawn.off': 'ещё не на карте',
    'pawn.pick': 'Выбрать: {name}', 'pawn.unpick': 'Снять выбор: {name}', 'pawn.aria': '{name}, дом {house}', 'pawn.yours': 'ваш персонаж',
    'pawn.act.here': '{name} на этой клетке: действия здесь вам доступны.', 'pawn.act.drag': 'Пешку можно перетащить на другое место в клетке.',
    'pawn.act.away': '{name} сейчас на клетке {code}. Действовать можно только там, где стоит ваша пешка.',
    'pawn.act.off': '{name} ещё не на карте. Действовать можно только там, где стоит ваша пешка.',
    'pawn.water': 'Пешка не может стоять на воде.',
    'pawn.map.pick': 'Нажмите точку на карте, чтобы переместить туда: {name}.', 
    'pawn.map.open': 'Открыть клетку', 'pawn.map.cancel': 'Отмена', 'pawn.map.show': 'Показать', 'pawn.map.unselect': 'Снять выбор',
    
    'pawn.err.not_yours': 'Это не ваш персонаж.', 'pawn.err.outside': 'Эта клетка за краем карты.', 'pawn.err.bad_slot': 'В клетке нет такого места.',
    'pawn.err.rate': 'Слишком много ходов. Подождите минуту и попробуйте снова.',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

export const PAWN_STRINGS = STRINGS;
/** Текст ошибки хода: свои коды пешек, остальное — общие ошибки учётной записи. */
export const pawnError = (code) => {
  const k = `pawn.err.${String(code).replace(/^pawn_/, '')}`;
  return k in STRINGS.en ? t(k) : accountError(code);
};
