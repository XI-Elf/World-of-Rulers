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
