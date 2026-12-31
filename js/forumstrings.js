// Форум: адреса страниц, разбор текста записей и подписи на трёх языках. Модуль без DOM (тесты в node).
import { DICT } from './i18n.js';
import { parseCode, formatCode } from './coords.js';

/** Разделы: «Мир» — пишут лорды внутри мира, «Об игре» — игроки обсуждают саму игру. */
export const SECTIONS = ['world', 'game'];
export const PAGE_SIZE = 30; // тем и записей на странице, как в миграции 0004
export const TITLE_MAX = 120;
export const BODY_MAX = 8000;

/**
 * Страница форума по адресу: /forum, /forum/world, /forum/game, /forum/new/world, /forum/t/<номер>.
 * page — из ?p=. Неизвестный адрес — { view: 'none' }.
 */
export function parseForum(pathname, search = '') {
  const parts = pathname.replace(/\/+$/, '').split('/').slice(2);
  const p = Number(new URLSearchParams(search).get('p'));
  const page = Number.isInteger(p) && p > 1 ? Math.min(p, 10000) : 1;
  const [a, b] = parts;
  if (!parts.length) return { view: 'home' };
  if (parts.length === 1 && SECTIONS.includes(a)) return { view: 'section', section: a, page };
  if (parts.length === 2 && a === 'new' && SECTIONS.includes(b)) return { view: 'new', section: b };
  if (parts.length === 2 && a === 't' && /^[1-9]\d{0,14}$/.test(b)) return { view: 'topic', id: Number(b), page };
  return { view: 'none' };
}
export const topicPath = (id, page = 1) => `/forum/t/${id}${page > 1 ? `?p=${page}` : ''}`;
export const pagesOf = (total) => Math.max(1, Math.ceil(total / PAGE_SIZE));

/** Текст записи по кускам: { text } и { text, href } для кодов клеток, например 02900E01000N. */
export function bodyParts(body) {
  const out = [];
  let at = 0;
  for (const m of body.matchAll(/(?<![\p{L}\p{N}/])\d{5}[EWew]\d{5}[NSns](?![\p{L}\p{N}])/gu)) {
    let href;
    try { const c = parseCode(m[0]); href = `/map/${formatCode(c.x, c.y)}`; } catch { continue; }
    if (m.index > at) out.push({ text: body.slice(at, m.index) });
    out.push({ text: m[0], href });
    at = m.index + m[0].length;
  }
  if (at < body.length) out.push({ text: body.slice(at) });
  return out;
}

export const FORUM_STRINGS = {
  en: {
    'forum.world': 'The World', 'forum.game': 'About the game',
    'forum.world.p': 'Lords speak here: wars, alliances, trade and the affairs of their houses.',
    'forum.game.p': 'News, questions, bugs and ideas about the game itself.',
    'forum.all': 'All topics', 'forum.new': 'New topic', 'forum.anyLang': 'All languages', 'forum.lang': 'Topic language',
    'forum.none': 'No topics yet.', 'forum.toForum': 'Forum', 'forum.loading': 'Loading…', 'forum.retry': 'Try again',
    'forum.last': 'last {when}', 'forum.house': 'House {house}', 'forum.nobody': 'Departed lord', 'forum.staff': 'Author of the game',
    'forum.pinned': 'Pinned', 'forum.closed': 'Closed', 'forum.closed.p': 'This topic is closed, no more replies.',
    'forum.edited': 'edited', 'forum.removed': 'This post was removed.',
    'forum.title': 'Title', 'forum.text': 'Text', 'forum.text.hint': 'A cell code such as 02900E01000N becomes a link to the cell. Links to this site work, other links stay plain text. **Bold**, *italic*; a line that starts with > is a quote.',
    'forum.publish': 'Publish', 'forum.reply': 'Your reply', 'forum.send': 'Reply', 'forum.save': 'Save', 'forum.cancel': 'Cancel',
    'forum.edit': 'Edit', 'forum.remove': 'Delete', 'forum.sure': 'Delete for good?', 'forum.yes': 'Yes, delete', 'forum.no': 'No',
    'forum.pin': 'Pin', 'forum.unpin': 'Unpin', 'forum.close': 'Close topic', 'forum.open': 'Open topic', 'forum.hide': 'Delete topic',
    'forum.signin': 'Sign in to write', 'forum.pages': 'Pages', 'forum.notFound': 'There is no such topic.', 'forum.noPage': 'There is no such page.',
    'forum.err.no_lord': 'Your account has no lord yet, and posts are signed by a lord.',
    'forum.err.title': 'Title: 3 to 120 characters.', 'forum.err.empty': 'Write the text first.', 'forum.err.long': 'The text is longer than 8000 characters.',
    'forum.err.gone': 'This topic or post no longer exists.', 'forum.err.closed': 'The topic is closed.', 'forum.err.denied': 'Only a moderator can do this.',
    'forum.err.bad': 'Invalid request.', 'forum.err.rate': 'You are writing too often. Wait a little and try again.',
    'forum.newIn': 'New topic in “{section}”', 'forum.crumbs': 'Forum path', 'forum.justNow': 'just now', 'forum.today': 'today at {time}', 'forum.yesterday': 'yesterday at {time}',
    'forum.quote': 'Quote', 'forum.quote.tip': 'Select part of the post to quote only that part.', 'forum.wrote': '{name} wrote:',
    'forum.history': 'History of edits', 'forum.history.ver': 'Version of {date}', 'forum.history.now': 'Now, since {date}', 'forum.history.hide': 'Hide history',
    'forum.removed.author': 'Removed by the author.', 'forum.removed.mod': 'Removed by moderation.', 'forum.removed.why': 'Removed by moderation: {reason}',
    'forum.reason': 'Reason for removal (everyone will see it)', 'forum.lordPage': 'Lord’s page',
    'forum.err.late': 'A post can be corrected only within {min} minutes after it is written.', 'forum.err.rules': 'Accept the forum rules first.',
    'forum.err.link': 'Links to adult, casino and betting sites are not allowed on the forum.', 'forum.linkHidden': '[link removed]',
    'forum.fmt': 'Formatting', 'forum.fmt.bold': 'Bold', 'forum.fmt.italic': 'Italic', 'forum.fmt.quote': 'Quote the selected lines', 'forum.fmt.linkShort': 'Link',
    'forum.fmt.link': 'Link to a page of this site', 'forum.fmt.preview': 'Preview', 'forum.fmt.write': 'Back to text', 'forum.fmt.empty': 'Nothing written yet.',
    'forum.closed.author': 'Closed by the author',
    'pl.reply': { one: 'reply', other: 'replies' },
  },
  uk: {
    'forum.world': 'Світ', 'forum.game': 'Про гру',
    'forum.world.p': 'Тут говорять лорди: війни, союзи, торгівля та справи своїх домів.',
    'forum.game.p': 'Новини, питання, помилки та ідеї щодо самої гри.',
    'forum.all': 'Усі теми', 'forum.new': 'Нова тема', 'forum.anyLang': 'Усі мови', 'forum.lang': 'Мова теми',
    'forum.none': 'Тем поки немає.', 'forum.toForum': 'Форум', 'forum.loading': 'Завантаження…', 'forum.retry': 'Спробувати ще раз',
    'forum.last': 'остання {when}', 'forum.house': 'Дім {house}', 'forum.nobody': 'Лорд, що пішов', 'forum.staff': 'Автор гри',
    'forum.pinned': 'Закріплено', 'forum.closed': 'Закрито', 'forum.closed.p': 'Тему закрито, відповідати вже не можна.',
    'forum.edited': 'виправлено', 'forum.removed': 'Запис видалено.',
    'forum.title': 'Заголовок', 'forum.text': 'Текст', 'forum.text.hint': 'Код клітинки, наприклад 02900E01000N, стане посиланням на неї. Посилання на цей сайт працюють, інші залишаються простим текстом. **Жирний**, *курсив*; рядок, що починається з >, — цитата.',
    'forum.publish': 'Опублікувати', 'forum.reply': 'Ваша відповідь', 'forum.send': 'Відповісти', 'forum.save': 'Зберегти', 'forum.cancel': 'Скасувати',
    'forum.edit': 'Виправити', 'forum.remove': 'Видалити', 'forum.sure': 'Видалити назавжди?', 'forum.yes': 'Так, видалити', 'forum.no': 'Ні',
    'forum.pin': 'Закріпити', 'forum.unpin': 'Відкріпити', 'forum.close': 'Закрити тему', 'forum.open': 'Відкрити тему', 'forum.hide': 'Видалити тему',
    'forum.signin': 'Увійдіть, щоб писати', 'forum.pages': 'Сторінки', 'forum.notFound': 'Такої теми немає.', 'forum.noPage': 'Такої сторінки немає.',
    'forum.err.no_lord': 'В акаунті ще немає лорда, а записи підписує лорд.',
    'forum.err.title': 'Заголовок: від 3 до 120 символів.', 'forum.err.empty': 'Спершу напишіть текст.', 'forum.err.long': 'Текст довший за 8000 символів.',
    'forum.err.gone': 'Цієї теми або запису вже немає.', 'forum.err.closed': 'Тему закрито.', 'forum.err.denied': 'Це може лише модератор.',
    'forum.err.bad': 'Некоректний запит.', 'forum.err.rate': 'Ви пишете надто часто. Зачекайте трохи та спробуйте ще раз.',
    'forum.newIn': 'Нова тема в розділі «{section}»', 'forum.crumbs': 'Шлях форумом', 'forum.justNow': 'щойно', 'forum.today': 'сьогодні о {time}', 'forum.yesterday': 'вчора о {time}',
    'forum.quote': 'Цитувати', 'forum.quote.tip': 'Виділіть частину запису, щоб процитувати лише її.', 'forum.wrote': '{name} пише:',
    'forum.history': 'Історія правок', 'forum.history.ver': 'Версія від {date}', 'forum.history.now': 'Зараз, з {date}', 'forum.history.hide': 'Сховати історію',
    'forum.removed.author': 'Видалено автором.', 'forum.removed.mod': 'Видалено модерацією.', 'forum.removed.why': 'Видалено модерацією: {reason}',
    'forum.reason': 'Причина видалення (її побачать усі)', 'forum.lordPage': 'Сторінка лорда',
    'forum.err.late': 'Запис можна виправити лише протягом {min} хв після написання.', 'forum.err.rules': 'Спершу прийміть правила форуму.',
    'forum.err.link': 'Посилання на сайти для дорослих, казино та ставки на форумі заборонені.', 'forum.linkHidden': '[посилання прибрано]',
    'forum.fmt': 'Оформлення', 'forum.fmt.bold': 'Жирний', 'forum.fmt.italic': 'Курсив', 'forum.fmt.quote': 'Процитувати виділені рядки', 'forum.fmt.linkShort': 'Посилання',
    'forum.fmt.link': 'Посилання на сторінку цього сайту', 'forum.fmt.preview': 'Попередній перегляд', 'forum.fmt.write': 'До тексту', 'forum.fmt.empty': 'Ще нічого не написано.',
    'forum.closed.author': 'Закрито автором',
    'pl.reply': { one: 'відповідь', few: 'відповіді', many: 'відповідей', other: 'відповіді' },
  },
  ru: {
    'forum.world': 'Мир', 'forum.game': 'Об игре',
    'forum.world.p': 'Здесь говорят лорды: войны, союзы, торговля и дела своих домов.',
    'forum.game.p': 'Новости, вопросы, ошибки и идеи о самой игре.',
    'forum.all': 'Все темы', 'forum.new': 'Новая тема', 'forum.anyLang': 'Все языки', 'forum.lang': 'Язык темы',
    'forum.none': 'Тем пока нет.', 'forum.toForum': 'Форум', 'forum.loading': 'Загрузка…', 'forum.retry': 'Попробовать ещё раз',
    'forum.last': 'последний {when}', 'forum.house': 'Дом {house}', 'forum.nobody': 'Ушедший лорд', 'forum.staff': 'Автор игры',
    'forum.pinned': 'Закреплено', 'forum.closed': 'Закрыто', 'forum.closed.p': 'Тема закрыта, отвечать больше нельзя.',
    'forum.edited': 'исправлено', 'forum.removed': 'Запись удалена.',
    'forum.title': 'Заголовок', 'forum.text': 'Текст', 'forum.text.hint': 'Код клетки, например 02900E01000N, станет ссылкой на неё. Ссылки на этот сайт работают, остальные остаются простым текстом. **Жирный**, *курсив*; строка, начатая с >, — цитата.',
    'forum.publish': 'Опубликовать', 'forum.reply': 'Ваш ответ', 'forum.send': 'Ответить', 'forum.save': 'Сохранить', 'forum.cancel': 'Отмена',
    'forum.edit': 'Исправить', 'forum.remove': 'Удалить', 'forum.sure': 'Удалить навсегда?', 'forum.yes': 'Да, удалить', 'forum.no': 'Нет',
    'forum.pin': 'Закрепить', 'forum.unpin': 'Открепить', 'forum.close': 'Закрыть тему', 'forum.open': 'Открыть тему', 'forum.hide': 'Удалить тему',
    'forum.signin': 'Войдите, чтобы писать', 'forum.pages': 'Страницы', 'forum.notFound': 'Такой темы нет.', 'forum.noPage': 'Такой страницы нет.',
    'forum.err.no_lord': 'В аккаунте ещё нет лорда, а записи подписывает лорд.',
    'forum.err.title': 'Заголовок: от 3 до 120 символов.', 'forum.err.empty': 'Сначала напишите текст.', 'forum.err.long': 'Текст длиннее 8000 символов.',
    'forum.err.gone': 'Этой темы или записи больше нет.', 'forum.err.closed': 'Тема закрыта.', 'forum.err.denied': 'Это может только модератор.',
    'forum.err.bad': 'Некорректный запрос.', 'forum.err.rate': 'Вы пишете слишком часто. Подождите немного и попробуйте ещё раз.',
    'forum.newIn': 'Новая тема в разделе «{section}»', 'forum.crumbs': 'Путь по форуму', 'forum.justNow': 'только что', 'forum.today': 'сегодня в {time}', 'forum.yesterday': 'вчера в {time}',
    'forum.quote': 'Цитировать', 'forum.quote.tip': 'Выделите часть записи, чтобы процитировать только её.', 'forum.wrote': '{name} пишет:',
    'forum.history': 'История правок', 'forum.history.ver': 'Версия от {date}', 'forum.history.now': 'Сейчас, с {date}', 'forum.history.hide': 'Скрыть историю',
    'forum.removed.author': 'Удалено автором.', 'forum.removed.mod': 'Удалено модерацией.', 'forum.removed.why': 'Удалено модерацией: {reason}',
    'forum.reason': 'Причина удаления (её увидят все)', 'forum.lordPage': 'Страница лорда',
    'forum.err.late': 'Запись можно исправить только в течение {min} мин. после написания.', 'forum.err.rules': 'Сначала примите правила форума.',
    'forum.err.link': 'Ссылки на сайты для взрослых, казино и ставки на форуме запрещены.', 'forum.linkHidden': '[ссылка убрана]',
    'forum.fmt': 'Оформление', 'forum.fmt.bold': 'Жирный', 'forum.fmt.italic': 'Курсив', 'forum.fmt.quote': 'Процитировать выделенные строки', 'forum.fmt.linkShort': 'Ссылка',
    'forum.fmt.link': 'Ссылка на страницу этого сайта', 'forum.fmt.preview': 'Предпросмотр', 'forum.fmt.write': 'К тексту', 'forum.fmt.empty': 'Пока ничего не написано.',
    'forum.closed.author': 'Закрыто автором',
    'pl.reply': { one: 'ответ', few: 'ответа', many: 'ответов', other: 'ответа' },
  },
};
for (const [lang, s] of Object.entries(FORUM_STRINGS)) Object.assign(DICT[lang], s);
