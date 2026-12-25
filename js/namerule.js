// Имена лордов, названия домов и доменов (правило автора игры, 24.12.2026): только латиница A–Z,
// между буквами — одиночные пробелы и апострофы, без цифр и других знаков; от 2 до 40 символов.
// Та же проверка стоит в supabase/functions/_shared/http.ts (LATIN_NAME_RE, cleanName): менять вместе.
export const LATIN_NAME_RE = /^[A-Za-z](?:[A-Za-z]|[ '](?=[A-Za-z]))*$/;
export const NAME_MIN = 2;
export const NAME_MAX = 40;

/** Приводит ввод к виду, который проверяет сервер: типографский апостроф ’ → ', лишние пробелы убраны. */
export const cleanName = (v) => String(v ?? '').normalize('NFKC').replace(/[\u2019\u02BC]/g, "'").trim().replace(/\s+/g, ' ');

/** true, если имя подходит под правило. */
export const latinNameOk = (s) => s.length >= NAME_MIN && s.length <= NAME_MAX && LATIN_NAME_RE.test(s);

// Запрещённые имена (правило автора игры, 25.12.2026): Putin в любом написании — Putyn, Puttin, Pootin, Pooteen,
// Poutine, Poetin и т. п., также внутри имени. Написание сводится к ключу: только буквы, похожие сочетания
// заменены (oo/ou/oe → u, ee/ea/ie/y → i, ph → p, th → t), повторы букв схлопнуты. Та же проверка — в
// supabase/functions/_shared/http.ts и в базе (private.name_banned, миграция 0012): менять вместе.
export const banKey = (s) => String(s ?? '').toLowerCase().replace(/[^a-z]/g, '')
  .replace(/ph/g, 'p').replace(/th/g, 't')
  .replace(/o{2,}|ou|oe|w/g, 'u').replace(/e{2,}|ea|ie|y/g, 'i')
  .replace(/(.)\1+/g, '$1');
export const BANNED_RE = /p[uo]t[ie]?n/;
/** true, если имя запрещено. */
export const nameBanned = (s) => BANNED_RE.test(banKey(s));
