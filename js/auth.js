// Учётные записи для экранов начальной страницы: вход, регистрация, «Забыл пароль».
// Работают через сервер аккаунтов (js/account.js → Supabase «world-of-rulers»).
// Ответ каждой функции: { ok: true, ... } или { ok: false, error: 'код', message: 'ключ строки' }.
// Тексты ошибок — js/accountstrings.js (EN, UK, RU).
import { account, AccountError } from './account.js';
import { ACCOUNT_STRINGS } from './accountstrings.js';

export const AUTH_API = account.configured() ? 'supabase' : null;

const fail = (e) => {
  const code = e instanceof AccountError ? e.code : 'server';
  const key = ACCOUNT_STRINGS.en[`acc.err.${code}`] ? `acc.err.${code}` : 'acc.err.server';
  return { ok: false, error: code === 'not_configured' ? 'not-ready' : code, message: key };
};

/** Вход: имя игрока или email и пароль. */
export async function login({ login, password }) {
  try { const user = await account.signIn({ login, password }); return { ok: true, user }; } catch (e) { return fail(e); }
}

/** Регистрация: учётная запись и первый персонаж; после неё игрок сразу вошёл. */
export async function register({ name, email, password, character, website = '' }) {
  try { const user = await account.signUp({ name, email, password, character, website }); return { ok: true, user }; } catch (e) { return fail(e); }
}

/** Письмо со ссылкой для нового пароля (ответ одинаковый, есть такой адрес или нет). */
export async function forgot({ email }) {
  try { await account.resetPassword(email, `${location.origin}/forgot`); return { ok: true, message: 'acc.reset.sent' }; } catch (e) { return fail(e); }
}

/**
 * Проверка формы регистрации до отправки. Возвращает ключ строки ошибки или null.
 * Обязательные поля и формат email проверяет сам браузер.
 */
export function checkRegistration({ password, password2 }) {
  if (String(password).length < 8) return 'start.err.passShort';
  if (password !== password2) return 'start.err.passMatch';
  return null;
}
