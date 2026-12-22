// Сведения для начальной страницы: сколько игроков в игре и в сети, популярные темы игроков.
// Числа берутся у сервера аккаунтов (world_stats: всего игроков и в сети за 5 минут).
// Записей игроков на сервере пока нет, поэтому список тем пуст.
//
// Тема (запись игрока) хранится на странице своего автора — персонажа или организации:
//   { title, lang, at,            // заголовок, язык записи ('en' | 'uk' | 'ru'), время ISO
//     href,                        // адрес записи на странице автора
//     author: { name, href, kind } // kind: 'character' | 'organization'
//   }

export const EMPTY_LOBBY = Object.freeze({ players: 0, online: 0, topics: Object.freeze([]) });

/** Данные начальной страницы; без связи с сервером — нули. */
export async function loadLobby(acc) {
  try {
    const a = acc ?? (await import('./account.js')).account;
    const { players, online } = await a.stats();
    return { players, online, topics: [] };
  } catch {
    return EMPTY_LOBBY;
  }
}

/** Проверка записи темы перед показом: только записи с автором и адресом. */
export function validTopic(t) {
  return !!(t && typeof t.title === 'string' && t.title && typeof t.href === 'string'
    && t.author && typeof t.author.name === 'string' && typeof t.author.href === 'string'
    && (t.author.kind === 'character' || t.author.kind === 'organization'));
}
