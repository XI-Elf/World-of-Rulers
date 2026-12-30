// Сведения для начальной страницы: сколько игроков в игре и в сети, популярные темы игроков.
// Числа берутся у сервера аккаунтов (world_stats: всего игроков и в сети за 5 минут).
// Темы — самые обсуждаемые на форуме за неделю (forum_popular).
//
// Тема (запись игрока):
//   { title, lang, at,            // заголовок, язык записи ('en' | 'uk' | 'ru'), время ISO
//     href,                        // адрес темы на форуме
//     author: { name, href, kind } // kind: 'character' | 'organization'; href пуст, пока у автора нет своей страницы
//   }

export const EMPTY_LOBBY = Object.freeze({ players: 0, online: 0, topics: Object.freeze([]) });

/** Данные начальной страницы; без связи с сервером — нули. */
export async function loadLobby(acc) {
  try {
    const a = acc ?? (await import('./account.js')).account;
    const [{ players, online }, topics] = await Promise.all([
      a.stats(),
      Promise.resolve(a.forum?.popular() ?? []).catch(() => []), // без форума числа всё равно видны
    ]);
    return { players, online, topics: topics.map((x) => ({
      title: x.title, lang: x.lang, at: x.last_post_at, href: `/forum/t/${x.id}`, author: { name: x.author, href: null, kind: 'character' },
    })) };
  } catch {
    return EMPTY_LOBBY;
  }
}

// Последние числа «Игроков в игре» и «Сейчас в сети» хранятся в браузере, чтобы при новом заходе
// на начальную страницу (в т. ч. переходом без перезагрузки) сразу показать их, а не 0, пока сервер отвечает.
// Числа старше COUNTS_FRESH_MS не показываются: вместо них заглушка «…» до ответа сервера.
const COUNTS_KEY = 'wor.lobbyCounts';
export const COUNTS_FRESH_MS = 10 * 60 * 1000;
const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

/** Сохранённые числа с сервера, если они свежие; иначе null. */
export function savedCounts(now = Date.now(), s = store()) {
  try {
    const v = JSON.parse(s?.getItem(COUNTS_KEY) ?? 'null');
    if (v && Number.isFinite(v.players) && Number.isFinite(v.online) && Number.isFinite(v.at)
      && now - v.at >= 0 && now - v.at < COUNTS_FRESH_MS) return { players: v.players, online: v.online };
  } catch { /* испорченная запись — как будто её нет */ }
  return null;
}

/** Запомнить числа, полученные от сервера. */
export function saveCounts(c, now = Date.now(), s = store()) {
  try { s?.setItem(COUNTS_KEY, JSON.stringify({ players: c.players, online: c.online, at: now })); } catch { /* хранилище недоступно */ }
}

/** Проверка записи темы перед показом: только записи с автором и адресом. */
export function validTopic(t) {
  return !!(t && typeof t.title === 'string' && t.title && typeof t.href === 'string'
    && t.author && typeof t.author.name === 'string' && (t.author.href == null || typeof t.author.href === 'string')
    && (t.author.kind === 'character' || t.author.kind === 'organization'));
}
