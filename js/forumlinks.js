// Форум: ссылки на сайты для взрослых, казино и ставки. Такие записи сервер не принимает (код forum: link),
// а уже написанные страница показывает без адреса. Тот же список слов — в базе
// (миграция supabase/migrations/…_forum_links.sql, private.forum_link_bad); tests/forumlinks.test.mjs следит, чтобы списки совпадали.
// Описание — docs/forumlinks.md.

/** Слова в имени сайта (без последней части, .com и т. п.). Только буквы, цифры и дефис. */
export const BAD_WORDS = [
  'porn', 'xxx', 'xvideo', 'xhamster', 'xnxx', 'redtube', 'youjizz', 'brazzers', 'onlyfans', 'fansly', 'chaturbate',
  'stripchat', 'camsoda', 'livejasmin', 'bongacams', 'hentai', 'rule34', 'sex', 'escort', 'casino', 'kazino', 'kasino',
  'gambl', 'poker', 'slots', 'roulette', 'jackpot', '1xbet', 'xbet', 'bet365', 'betway', 'betfair', 'betting', 'bookmaker',
  'parimatch', 'melbet', 'fonbet', 'mostbet', 'ggbet', 'pinup', 'pin-up', 'vavada', 'joycasino', 'vulkan', 'roobet',
];
/** Окончания сайтов для взрослых и азартных игр. */
export const BAD_TLDS = ['xxx', 'porn', 'sex', 'sexy', 'adult', 'casino', 'bet', 'poker'];
/** Обычные слова, внутри которых есть запретное (графства Англии). */
export const OK_PARTS = ['essex', 'sussex', 'middlesex', 'wessex'];

const WORDS_RE = new RegExp(BAD_WORDS.join('|'));
const OK_RE = new RegExp(OK_PARTS.join('|'), 'g');
// Имя сайта в тексте: со схемой или без, «www.» не важно; до него — не буква, не цифра, не точка, не дефис и не @.
const HOST_RE = /(?<![\p{L}\p{N}._@-])(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?::\d+)?(?:[/?#][^\s<>"'`]*)?/giu;

/** Запретный ли сайт (имя без схемы и пути). */
export function badHost(host) {
  const h = String(host).toLowerCase();
  const dot = h.lastIndexOf('.');
  if (dot < 1) return false;
  if (BAD_TLDS.includes(h.slice(dot + 1))) return true;
  return WORDS_RE.test(h.slice(0, dot).replace(OK_RE, ''));
}

/** Запретные сайты в тексте (имена, по разу); пусто — текст можно публиковать. */
export function badLinks(text) {
  const out = new Set();
  for (const m of String(text ?? '').matchAll(HOST_RE)) if (badHost(m[1])) out.add(m[1].toLowerCase());
  return [...out];
}

/** Текст, где каждая ссылка на запретный сайт (со схемой и путём) заменена словом mark. */
export function hideBadLinks(text, mark) {
  return String(text ?? '').replace(HOST_RE, (all, host) => {
    if (!badHost(host)) return all;
    const tail = /[.,;:!?)\]}»”’…]+$/u.exec(all.slice(all.indexOf(host) + host.length))?.[0] ?? ''; // знак после ссылки остаётся
    return mark + tail;
  });
}
