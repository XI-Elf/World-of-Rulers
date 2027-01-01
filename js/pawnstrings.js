// Тексты пешек (персонажи на карте) на трёх языках (EN, UK, RU). pawn.err.* — коды сервера (0009_pawns.sql, 0013_march.sql, функция march) и поиска дороги.
import { DICT, t } from './i18n.js';
import { accountError } from './accountstrings.js';

const STRINGS = {
  en: {
    'pawn.chars.h': 'Your characters', 'pawn.chars.none': 'You have no characters yet.', 'pawn.chars.load': 'Loading characters…',
    'pawn.chars.offline': 'Characters could not be loaded. Check the internet and reload the page.',
    'pawn.here': 'on this cell', 'pawn.at': 'on {code}', 'pawn.off': 'not on the map yet',
    'pawn.pick': 'Select {name}', 'pawn.unpick': 'Deselect {name}', 'pawn.aria': '{name}, house {house}', 'pawn.yours': 'your character',
    'pawn.act.here': '{name} is on this cell: actions here are open to you.', 'pawn.act.drag': 'To move it to another place in the hex, drag the pawn or tap a free place. Drag it over the edge of the hex, and it goes to the neighbouring one.',
    'pawn.act.away': '{name} is on {code}. You can act only on the cell where your pawn stands.',
    'pawn.act.off': '{name} is not on the map yet. They can appear on this cell; this can be done once.', 'pawn.act.appear': 'Appear here',
    'pawn.act.walks': '{name} is on the way to {code} and will act again on arrival.', 'pawn.walks': 'going to {code}, {time}',
    'pawn.works': 'building', 'pawn.stunned': 'stunned', 'pawn.busy': 'Sending…', 'pawn.water': 'A pawn cannot stand on water: choose a cell on land.',
    'pawn.move.h': 'Movement', 'pawn.move.help': 'About movement', 'pawn.move.go': 'Start moving (key G)', 'pawn.move.stop': 'Cancel', 'pawn.move.stop.t': '{name} will stay on the way, on the last cell reached',
    'pawn.move.search': 'Looking for a way…', 'pawn.move.time': 'Time on the way', 'pawn.move.arrival': 'Arrival', 'pawn.move.to': 'to {code}',
    'pawn.map.pick': 'Tap a point on the map to send {name} there.',
    'pawn.map.way': 'Way of {name} to {code}. Send them from here or open the cell.', 'pawn.map.go': 'Send', 'pawn.map.open': 'Open the cell', 'pawn.map.cancel': 'Cancel', 'pawn.map.show': 'Show', 'pawn.map.unselect': 'Deselect',
    'pawn.err.busy': 'The lord is at work here. Put the work off, cancel it, or wait for its end.',
    'pawn.err.not_yours': 'This is not your character.', 'pawn.err.bad_slot': 'There is no such place in the cell.',
    'pawn.err.rate': 'Too many moves. Wait a minute and try again.', 'pawn.err.water': 'One cannot stop on water: choose a cell on land.', 'pawn.err.sea': 'The way crosses the sea.',
    'pawn.err.no_way': 'This cell cannot be reached by land.', 'pawn.err.here': 'The pawn is already here.', 'pawn.err.moved': 'The pawn is on another cell now. Try again.',
    'pawn.err.walking': 'The pawn is on the way. Wait for the arrival or cancel the movement.', 'pawn.err.placed': 'The pawn is already on the map.', 'pawn.err.no_place': 'The pawn is not on the map yet.',
    'pawn.err.offline': 'The way could not be found: no connection.',
    'time.d': '{n} d', 'time.h': '{n} h', 'time.today': 'Today', 'time.tomorrow': 'Tomorrow',
  },
  uk: {
    'pawn.chars.h': 'Ваші персонажі', 'pawn.chars.none': 'У вас ще немає персонажів.', 'pawn.chars.load': 'Завантажуємо персонажів…',
    'pawn.chars.offline': 'Не вдалося завантажити персонажів. Перевірте інтернет і оновіть сторінку.',
    'pawn.here': 'на цій клітинці', 'pawn.at': 'на {code}', 'pawn.off': 'ще не на карті',
    'pawn.pick': 'Вибрати: {name}', 'pawn.unpick': 'Зняти вибір: {name}', 'pawn.aria': '{name}, дім {house}', 'pawn.yours': 'ваш персонаж',
    'pawn.act.here': '{name} на цій клітинці: дії тут вам доступні.', 'pawn.act.drag': 'Щоб пересунути пішака на інше місце в гексі, перетягніть його або торкніться вільного місця. Перетягніть за грань гекса, і він піде на сусідній.',
    'pawn.act.away': '{name} зараз на клітинці {code}. Діяти можна лише там, де стоїть ваш пішак.',
    'pawn.act.off': '{name} ще не на карті. Персонаж може з’явитися на цій клітинці; це можна зробити один раз.', 'pawn.act.appear': 'З’явитися тут',
    'pawn.act.walks': '{name} у дорозі до {code}. Діяти можна буде після прибуття.', 'pawn.walks': 'іде до {code}, {time}',
    'pawn.works': 'будує', 'pawn.stunned': 'оглушення', 'pawn.busy': 'Відправляємо…', 'pawn.water': 'Пішак не може стояти на воді: оберіть клітинку на суші.',
    'pawn.move.h': 'Рух', 'pawn.move.help': 'Про рух', 'pawn.move.go': 'Почати рух (клавіша G)', 'pawn.move.stop': 'Скасувати', 'pawn.move.stop.t': '{name} залишиться в дорозі, на останній пройденій клітинці',
    'pawn.move.search': 'Шукаємо дорогу…', 'pawn.move.time': 'Час у дорозі', 'pawn.move.arrival': 'Прибуття', 'pawn.move.to': 'до {code}',
    'pawn.map.pick': 'Натисніть точку на карті, щоб відправити туди: {name}.',
    'pawn.map.way': '{name}: шлях до {code}. Відправте звідси або відкрийте клітинку.', 'pawn.map.go': 'Відправити', 'pawn.map.open': 'Відкрити клітинку', 'pawn.map.cancel': 'Скасувати', 'pawn.map.show': 'Показати', 'pawn.map.unselect': 'Зняти вибір',
    'pawn.err.busy': 'Лорд тут працює. Відкладіть або скасуйте роботу чи дочекайтеся її кінця.',
    'pawn.err.not_yours': 'Це не ваш персонаж.', 'pawn.err.bad_slot': 'У клітинці немає такого місця.',
    'pawn.err.rate': 'Забагато ходів. Зачекайте хвилину й спробуйте знову.', 'pawn.err.water': 'На воді не зупиняються: оберіть клітинку на суші.', 'pawn.err.sea': 'Дорога йде через море.',
    'pawn.err.no_way': 'Сушею до цієї клітинки не дійти.', 'pawn.err.here': 'Пішак уже тут.', 'pawn.err.moved': 'Пішак уже на іншій клітинці. Спробуйте ще раз.',
    'pawn.err.walking': 'Пішак у дорозі. Дочекайтеся прибуття або скасуйте рух.', 'pawn.err.placed': 'Пішак уже на карті.', 'pawn.err.no_place': 'Пішака ще немає на карті.',
    'pawn.err.offline': 'Не вдалося знайти дорогу: немає зв’язку.',
    'time.d': '{n} д', 'time.h': '{n} год', 'time.today': 'Сьогодні', 'time.tomorrow': 'Завтра',
  },
  ru: {
    'pawn.chars.h': 'Ваши персонажи', 'pawn.chars.none': 'У вас ещё нет персонажей.', 'pawn.chars.load': 'Загружаем персонажей…',
    'pawn.chars.offline': 'Не удалось загрузить персонажей. Проверьте интернет и обновите страницу.',
    'pawn.here': 'на этой клетке', 'pawn.at': 'на {code}', 'pawn.off': 'ещё не на карте',
    'pawn.pick': 'Выбрать: {name}', 'pawn.unpick': 'Снять выбор: {name}', 'pawn.aria': '{name}, дом {house}', 'pawn.yours': 'ваш персонаж',
    'pawn.act.here': '{name} на этой клетке: действия здесь вам доступны.', 'pawn.act.drag': 'Чтобы передвинуть пешку на другое место в гексе, перетащите её или коснитесь свободного места. Перетащите за грань гекса, и она пойдёт на соседний.',
    'pawn.act.away': '{name} сейчас на клетке {code}. Действовать можно только там, где стоит ваша пешка.',
    'pawn.act.off': '{name} ещё не на карте. Персонаж может появиться на этой клетке; это можно сделать один раз.', 'pawn.act.appear': 'Появиться здесь',
    'pawn.act.walks': '{name} в пути к {code}. Действовать можно будет после прибытия.', 'pawn.walks': 'идёт к {code}, {time}',
    'pawn.works': 'строит', 'pawn.stunned': 'оглушение', 'pawn.busy': 'Отправляем…', 'pawn.water': 'Пешка не может стоять на воде: выберите клетку на суше.',
    'pawn.move.h': 'Движение', 'pawn.move.help': 'О движении', 'pawn.move.go': 'Начать движение (клавиша G)', 'pawn.move.stop': 'Отменить', 'pawn.move.stop.t': '{name} останется в пути, на последней пройденной клетке',
    'pawn.move.search': 'Ищем дорогу…', 'pawn.move.time': 'Время в пути', 'pawn.move.arrival': 'Прибытие', 'pawn.move.to': 'к {code}',
    'pawn.map.pick': 'Нажмите точку на карте, чтобы отправить туда: {name}.',
    'pawn.map.way': '{name}: путь к {code}. Отправьте отсюда или откройте клетку.', 'pawn.map.go': 'Отправить', 'pawn.map.open': 'Открыть клетку', 'pawn.map.cancel': 'Отмена', 'pawn.map.show': 'Показать', 'pawn.map.unselect': 'Снять выбор',
    'pawn.err.busy': 'Лорд здесь работает. Отложите работу, отмените её или дождитесь конца.',
    'pawn.err.not_yours': 'Это не ваш персонаж.', 'pawn.err.bad_slot': 'В клетке нет такого места.',
    'pawn.err.rate': 'Слишком много ходов. Подождите минуту и попробуйте снова.', 'pawn.err.water': 'На воде не останавливаются: выберите клетку на суше.', 'pawn.err.sea': 'Дорога идёт через море.',
    'pawn.err.no_way': 'По суше до этой клетки не дойти.', 'pawn.err.here': 'Пешка уже здесь.', 'pawn.err.moved': 'Пешка уже на другой клетке. Попробуйте ещё раз.',
    'pawn.err.walking': 'Пешка в пути. Дождитесь прибытия или отмените движение.', 'pawn.err.placed': 'Пешка уже на карте.', 'pawn.err.no_place': 'Пешки ещё нет на карте.',
    'pawn.err.offline': 'Не удалось найти дорогу: нет связи.',
    'time.d': '{n} д', 'time.h': '{n} ч', 'time.today': 'Сегодня', 'time.tomorrow': 'Завтра',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

export const PAWN_STRINGS = STRINGS;
/** Текст ошибки хода: свои коды пешек, остальное — общие ошибки учётной записи. */
export const pawnError = (code) => {
  const k = `pawn.err.${String(code).replace(/^pawn_/, '')}`;
  return k in STRINGS.en ? t(k) : accountError(code);
};
