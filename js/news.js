// «Что нового»: записи об изменениях в игре на трёх языках и что из них игрок уже видел.
// Модуль без DOM (тесты в node). Показ — js/newspage.js (страница /news, блок на начальной странице)
// и js/newspopup.js (окно после обновления). Тексты записей — только после «да» автора игры.
//
// Новая запись — в начало NEWS: id (дата и слово, латиницей), date (ГГГГ-ММ-ДД), important (true — её
// покажет окно «Что нового» после входа), и для каждого языка: title, text (абзацы), why (почему так;
// необязательно), todo (что сделать игроку; необязательно).
import { DICT } from './i18n.js';

export const NEWS = [
  {
    id: '2026-12-25-mail-house', date: '2026-12-25', important: false,
    en: {
      title: 'Find a recipient by house name',
      text: ['In the “To” field, start typing a house name or a lord’s name. The game lists the matching lords, those whose house name matches first.',
        'If exactly one lord matches, the game picks that lord and shows under the field who will receive the letter.'],
      why: 'Lords’ names can repeat in the game, but every house name belongs to one player. With the house name, a letter will not go to the wrong lord.',
    },
    uk: {
      title: 'Отримувач за прізвищем дому',
      text: ['У полі «Кому» почніть вводити прізвище дому або ім’я лорда. Гра покаже відповідних лордів, першими — тих, у кого збіглося прізвище дому.',
        'Якщо підходить рівно один лорд, гра сама вибере його й напише під полем, хто отримає лист.'],
      why: 'Імена лордів у грі можуть повторюватися, а прізвище дому в кожного своє. За прізвищем лист не потрапить не тому.',
    },
    ru: {
      title: 'Адресат по фамилии дома',
      text: ['В поле «Кому» начните вводить фамилию дома или имя лорда. Игра покажет подходящих лордов, первыми — тех, у кого совпала фамилия дома.',
        'Если подходит ровно один лорд, игра сама выберет его и напишет под полем, кто получит письмо.'],
      why: 'Имена лордов в игре могут повторяться, а фамилия дома у каждого своя. По фамилии письмо не уйдёт не тому.',
    },
  },
  {
    id: '2026-12-25-mail', date: '2026-12-25', important: true,
    en: {
      title: 'Mail between lords',
      text: ['Lords can now write letters to each other. Open the mail from the lord menu: the miniature in the top right corner. The number on the miniature shows unread letters.',
        'Another lord’s page has a “Write a letter” button. Trade, alliances and wars can now be agreed right in the game.'],
    },
    uk: {
      title: 'Пошта між лордами',
      text: ['Тепер лорди можуть писати одне одному листи. Пошта відкривається з меню лорда — мініатюри в правому верхньому куті. Число на мініатюрі показує непрочитані листи.',
        'На сторінці іншого лорда є кнопка «Написати лист». Домовлятися про торгівлю, союзи й війни тепер можна просто в грі.'],
    },
    ru: {
      title: 'Почта между лордами',
      text: ['Теперь лорды могут писать друг другу письма. Почта открывается из меню лорда — миниатюры в правом верхнем углу. Число на миниатюре показывает непрочитанные письма.',
        'На странице другого лорда есть кнопка «Написать письмо». Договариваться о торговле, союзах и войнах теперь можно прямо в игре.'],
    },
  },
  {
    id: '2026-12-24-latin', date: '2026-12-24', important: true,
    en: {
      title: 'Names in Latin letters only',
      text: ['Lord names, house names and settlement names are now written in Latin letters A–Z only. Words can be separated by a space or an apostrophe; digits and other characters are not allowed.',
        'The game itself stays in three languages: English, Ukrainian and Russian. The rule covers names only.'],
      why: 'Players come from different countries. Everyone can read a name in Latin letters and type it on their keyboard, for example to find you in the mail or in the rating. It also stops two nearly identical names made from look-alike letters of different alphabets.',
      todo: 'If your names were written differently, the game will ask you once for new ones when you sign in. Your portraits, settlements and letters stay.',
    },
    uk: {
      title: 'Імена — лише латиницею',
      text: ['Імена лордів, прізвища домів і назви поселень тепер пишуться лише латинськими літерами A–Z. Між словами можна ставити пробіл або апостроф, цифри та інші знаки не можна.',
        'Сама гра лишається трьома мовами: англійською, українською та російською. Правило стосується лише імен.'],
      why: 'Гравці приходять з різних країн. Ім’я латиницею кожен може прочитати й набрати на своїй клавіатурі, наприклад щоб знайти вас у пошті чи в рейтингу. А ще так не вийде зробити два майже однакові імені зі схожих літер різних абеток.',
      todo: 'Якщо ваші імена були написані інакше, під час входу гра один раз попросить дати нові. Портрети, поселення й листи збережуться.',
    },
    ru: {
      title: 'Имена — только латиницей',
      text: ['Имена лордов, фамилии домов и названия поселений теперь пишутся только латинскими буквами A–Z. Между словами можно ставить пробел или апостроф, цифры и другие знаки нельзя.',
        'Сама игра остаётся на трёх языках: английском, украинском и русском. Правило касается только имён.'],
      why: 'Игроки приходят из разных стран. Имя латиницей каждый может прочитать и набрать на своей клавиатуре, например чтобы найти вас в почте или в рейтинге. А ещё так не получится сделать два почти одинаковых имени из похожих букв разных алфавитов.',
      todo: 'Если ваши имена были написаны иначе, при входе игра один раз попросит дать новые. Портреты, поселения и письма сохранятся.',
    },
  },
];

const STRINGS = {
  en: { 'news.h': 'What’s new', 'news.popup': 'What’s new in the game', 'news.why': 'Why:', 'news.todo': 'What to do:', 'news.all': 'All changes', 'news.ok': 'Got it', 'news.empty': 'No changes yet.', 'news.new': 'New' },
  uk: { 'news.h': 'Що нового', 'news.popup': 'Що нового в грі', 'news.why': 'Чому так:', 'news.todo': 'Що вам зробити:', 'news.all': 'Усі зміни', 'news.ok': 'Зрозуміло', 'news.empty': 'Змін поки немає.', 'news.new': 'Нове' },
  ru: { 'news.h': 'Что нового', 'news.popup': 'Что нового в игре', 'news.why': 'Почему так:', 'news.todo': 'Что вам сделать:', 'news.all': 'Все изменения', 'news.ok': 'Понятно', 'news.empty': 'Изменений пока нет.', 'news.new': 'Новое' },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export { STRINGS };

/** Записи, которые человек впервые на этом устройстве ещё увидит: не старше FRESH_DAYS. Старые считаются прочитанными. */
export const FRESH_DAYS = 14;
const DAY_MS = 86_400_000;

/**
 * Какие записи ещё не видены. seen — сохранённый список id или null (на устройстве ещё ничего не сохраняли:
 * тогда новыми считаются записи за последние FRESH_DAYS дней). now — время в мс.
 */
export function unseen(seen, now = Date.now(), news = NEWS) {
  if (Array.isArray(seen)) return news.filter((n) => !seen.includes(n.id));
  return news.filter((n) => now - Date.parse(`${n.date}T00:00:00Z`) < FRESH_DAYS * DAY_MS);
}

/** Что показать в окне после входа: невиденные важные записи, не больше max, новые первыми. */
export const forPopup = (seen, now = Date.now(), news = NEWS, max = 3) => unseen(seen, now, news).filter((n) => n.important).slice(0, max);

/** Список после того, как ids прочитаны: прежние id (если были) плюс новые, без повторов и только существующие. */
export function markSeen(seen, ids, news = NEWS, now = Date.now()) {
  const known = new Set(news.map((n) => n.id));
  const fresh = unseen(null, now, news);
  const base = Array.isArray(seen) ? seen : news.filter((n) => !fresh.includes(n)).map((n) => n.id);
  return [...new Set([...base, ...ids])].filter((id) => known.has(id));
}

/** Текст записи на языке lang (нет перевода — английский). */
export const entryText = (n, lang) => n[lang] ?? n.en;

const KEY = 'wor.news.seen';
/** Сохранённый список виденных записей или null. */
export function loadSeen() {
  try { const v = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null'); return Array.isArray(v) ? v : null; } catch { return null; }
}
/** Отметить записи прочитанными на этом устройстве и сообщить об этом значкам (событие wor:news). */
export function saveSeen(ids) {
  const next = markSeen(loadSeen(), ids);
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(next)); } catch { /* браузер не даёт хранить: окно покажется снова */ }
  globalThis.dispatchEvent?.(new Event('wor:news'));
  return next;
}
/** Есть ли невиденные записи (точка на вкладке и в меню). */
export const hasUnseen = () => unseen(loadSeen()).length > 0;
