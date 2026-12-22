// Сведения для начальной страницы: сколько игроков в игре и в сети, популярные темы игроков.
// Сервера учётных записей и базы игроков пока нет, поэтому числа — настоящие нули, а список
// тем пуст. Когда сервер появится, loadLobby() будет брать данные у него; формат ниже
// уже рассчитан на это.
//
// Тема (запись игрока) хранится на странице своего автора — персонажа или организации:
//   { title, lang, at,            // заголовок, язык записи ('en' | 'uk' | 'ru'), время ISO
//     href,                        // адрес записи на странице автора
//     author: { name, href, kind } // kind: 'character' | 'organization'
//   }

export const EMPTY_LOBBY = Object.freeze({ players: 0, online: 0, topics: Object.freeze([]) });

/** Данные начальной страницы. Пока игроков нет — пустые. */
export async function loadLobby() {
  return EMPTY_LOBBY;
}

/** Проверка записи темы перед показом: только записи с автором и адресом. */
export function validTopic(t) {
  return !!(t && typeof t.title === 'string' && t.title && typeof t.href === 'string'
    && t.author && typeof t.author.name === 'string' && typeof t.author.href === 'string'
    && (t.author.kind === 'character' || t.author.kind === 'organization'));
}
