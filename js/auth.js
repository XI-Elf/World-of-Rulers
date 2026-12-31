// Учётные записи для экранов начальной страницы: вход, регистрация, «Забыл пароль».
// Работают через сервер аккаунтов (js/account.js → Supabase «world-of-rulers»).
// Ответ каждой функции: { ok: true, ... } или { ok: false, error: 'код', message: 'ключ строки' }.
// Тексты ошибок — js/accountstrings.js (EN, UK, RU).
import { cleanName, latinNameOk, nameBanned } from './namerule.js';
import { account, AccountError } from './account.js';
import { ACCOUNT_STRINGS } from './accountstrings.js';

export const AUTH_API = account.configured() ? 'supabase' : null;

const fail = (e) => {
  const code = e instanceof AccountError ? e.code : 'server';
  const key = ACCOUNT_STRINGS.en[`acc.err.${code}`] ? `acc.err.${code}` : 'acc.err.server';
  return { ok: false, error: code === 'not_configured' ? 'not-ready' : code, message: key };
};

/** Вход: email и пароль. */
export async function login({ login, password }) {
  try { const user = await account.signIn({ login, password }); return { ok: true, user }; } catch (e) { return fail(e); }
}

/** Регистрация: email, пароль и первый персонаж (имени игрока нет); после неё игрок сразу вошёл. */
export async function register({ name, email, password, character, captcha = '', website = '', terms = '' }) {
  try { const user = await account.signUp({ name, email, password, character, captcha, website, terms }); return { ok: true, user }; } catch (e) { return fail(e); }
}

/** Письмо со ссылкой для нового пароля (ответ одинаковый, есть такой адрес или нет). */
export async function forgot({ email }) {
  try { await account.resetPassword(email, `${location.origin}/forgot`); return { ok: true, message: 'acc.reset.sent' }; } catch (e) { return fail(e); }
}

/**
 * Проверка формы регистрации до отправки. Возвращает ключ строки ошибки или null.
 * Обязательные поля и формат email проверяет сам браузер.
 */
export function checkRegistration({ password, password2, charName, house }) {
  if (charName !== undefined && !latinNameOk(cleanName(charName))) return 'acc.err.bad_char_name';
  if (house !== undefined && !latinNameOk(cleanName(house))) return 'acc.err.bad_house';
  if ((charName !== undefined && nameBanned(charName)) || (house !== undefined && nameBanned(house))) return 'acc.err.banned_name';
  if (String(password).length < 8) return 'start.err.passShort';
  if (password !== password2) return 'start.err.passMatch';
  return null;
}

/** Новый пароль по ссылке из письма (игрок уже вошёл по этой ссылке). */
export async function newPassword({ password }) {
  try { await account.setPassword(password); return { ok: true, message: 'acc.newpass.done' }; } catch (e) { return fail(e); }
}

/**
 * Что пришло в адресе после ссылки из письма: 'recovery' — открыть экран нового пароля (вход по ссылке
 * уже выполнен), 'bad-link' — ссылка просрочена или неверна, null — обычный заход.
 */
export function readEmailLink(hash) {
  const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  if (p.get('error') || p.get('error_code')) return 'bad-link';
  if (!p.get('access_token')) return null;
  return account.takeRecoveryFromUrl(hash) ? 'recovery' : null;
}

/** Вошёл ли игрок (есть сохранённая сессия). */
export const signedIn = () => !!account.session;

/** Имя вошедшего игрока (и отметка «в сети»); null — сессия больше не действует. */
export async function whoAmI() {
  try { const me = await account.touch(); return { name: me?.name || account.user?.email || '' }; } catch (e) {
    if (e instanceof AccountError && e.code === 'signed_out') { await account.signOut(); return null; } // сессия устарела: забыть её
    return { name: account.user?.email || '' };
  }
}

/** Лорд вошедшего игрока (первый персонаж): { name, house, sex, look } или null. */
export async function myLord() {
  try { return (await account.myCharacters())[0] ?? null; } catch { return null; } // без портрета экран всё равно работает
}

export async function signOut() { await account.signOut(); }
