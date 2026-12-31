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
    id: '2026-12-30-construction', date: '2026-12-30', important: true,
    en: {
      title: 'Construction: huts, barn, storage',
      text: ['You now build yourself: the lord stands on the hex and works there for real hours. A hut takes about 10 hours, an open storage about 2 hours. Until the work is finished or cancelled, the lord does not leave the hex.',
        'Huts grow from one to six, the barn has four stages, and there is an open storage. An upgrade goes on the same hex, and the old stage serves until the new one is ready.',
        'Each job needs its own materials. What is missing can be bought from the travelling merchant if the settlement has a market square.'],
      why: 'The old building list was not based on the game’s rules, so it was removed together with what had been built. The square in the centre and the market square remain.',
    },
    uk: {
      title: 'Будівництво: хатини, комора, склад',
      text: ['Тепер ви будуєте самі: лорд стає на гекс і працює там справжні години. Хатина будується близько 10 годин, відкритий склад — близько 2 годин. Доки роботу не завершено чи не скасовано, лорд не йде з гекса.',
        'Хатини зростають від однієї до шести, комора — у чотири стадії, є відкритий склад. Поліпшення ставиться на тому ж гексі, а попередня стадія служить, доки нова не готова.',
        'Кожна робота потребує своїх матеріалів. Те, чого бракує, можна купити в мандрівного купця, якщо в поселенні є ринкова площа.'],
      why: 'Попередній список будівель не спирався на правила гри, тому його прибрано разом із уже збудованим. Лишилися площа в центрі й ринкова площа.',
    },
    ru: {
      title: 'Строительство: хижины, амбар, склад',
      text: ['Теперь вы строите сами: лорд встаёт на гекс и работает там настоящие часы. Хижина строится около 10 часов, открытый склад — около 2 часов. Пока работа не закончена или не отменена, лорд не уходит с гекса.',
        'Хижины растут от одной до шести, амбар — в четыре стадии, есть открытый склад. Улучшение ставится на том же гексе, а прежняя стадия служит, пока новая не готова.',
        'У каждой работы свои материалы. Недостающее можно купить у странствующего купца, если в поселении есть рыночная площадь.'],
      why: 'Прежний список построек не опирался на правила игры, поэтому он убран вместе с уже построенным. Остались площадь в центре и рыночная площадь.',
    },
  },
  {
    id: '2026-12-30-built-area', date: '2026-12-30', important: false,
    en: {
      title: 'Buildings on the map',
      text: ['Every building, finished or under construction, is now shown as a hexagon exactly over its hex: on the map, on the minimap and on the cell page. A construction site is translucent with a dashed edge.',
        'No trees are drawn on a built hex.'],
    },
    uk: {
      title: 'Будівлі видно на мапі',
      text: ['Кожну будівлю, готову чи в роботі, тепер видно шестикутником точно по гексу: на мапі, на мінімапі та на сторінці клітинки. Будова — напівпрозора, з пунктирним краєм.',
        'На забудованому гексі дерева не малюються.'],
    },
    ru: {
      title: 'Постройки видны на карте',
      text: ['Каждая постройка, готовая или в работе, теперь видна шестиугольником ровно по гексу: на карте, на мини-карте и на странице клетки. Стройка — полупрозрачная, с пунктирным краем.',
        'На застроенном гексе деревья не рисуются.'],
    },
  },
  {
    id: '2026-12-30-encyclopedia', date: '2026-12-30', important: false,
    en: {
      title: 'A fuller encyclopedia',
      text: ['The encyclopedia now has 1,464 articles from the game’s reference book: organizations, units, buildings, items, resources, geology, skills, actions and the almanac.',
        'Every section is split into subcategories, and search finds the new articles too.'],
    },
    uk: {
      title: 'Енциклопедія стала повнішою',
      text: ['В енциклопедії тепер 1 464 статті з довідника гри: організації, юніти, будівлі, предмети, ресурси, геологія, навички, дії та альманах.',
        'Кожен розділ поділено на підкатегорії, а пошук знаходить і нові статті.'],
    },
    ru: {
      title: 'Энциклопедия стала полнее',
      text: ['В энциклопедии теперь 1 464 статьи из справочника игры: организации, юниты, постройки, предметы, ресурсы, геология, навыки, действия и альманах.',
        'Каждый раздел разбит на подкатегории, а поиск находит и новые статьи.'],
    },
  },
  {
    id: '2026-12-30-faster-map', date: '2026-12-30', important: false,
    en: {
      title: 'A faster map, trees in their place',
      text: ['The map and the cell page no longer freeze because of buildings, and on slow phones the map pauses about half as long when it starts.',
        'Trees at the edge of a hex no longer stand on the water, shore or rock of the neighbouring hex.'],
    },
    uk: {
      title: 'Мапа швидша, дерева на своїх місцях',
      text: ['Мапа й сторінка клітинки більше не завмирають через будівлі, а на повільних телефонах мапа під час запуску завмирає приблизно вдвічі коротше.',
        'Дерева на краю гекса більше не стоять на воді, березі чи скелі сусіднього гекса.'],
    },
    ru: {
      title: 'Карта быстрее, деревья на своих местах',
      text: ['Карта и страница клетки больше не замирают из-за построек, а на медленных телефонах карта при запуске замирает примерно вдвое короче.',
        'Деревья на краю гекса больше не стоят на воде, берегу или скале соседнего гекса.'],
    },
  },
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
