// Учётные записи: вход, регистрация, «Забыл пароль».
// Сервера учётных записей пока нет (его делает отдельная задача — сервер игры). Экраны
// начальной страницы вызывают только эти три функции; когда сервер появится, достаточно
// указать его адрес в AUTH_API и проверить формат запросов ниже.
//
// Ответ каждой функции: { ok: true, ... } или { ok: false, error: 'код' }.
// Код 'not-ready' — сервера нет, ничего никуда не отправлено.

export const AUTH_API = null; // например '/api/auth'

async function post(path, body) {
  if (!AUTH_API) return { ok: false, error: 'not-ready' };
  try {
    const r = await fetch(`${AUTH_API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, ...data } : { ok: false, error: data.error || `http-${r.status}` };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** Вход: имя игрока или email и пароль. */
export const login = ({ login, password }) => post('/login', { login, password });

/** Регистрация: учётная запись и первый персонаж. */
export const register = ({ name, email, password, character }) =>
  post('/register', { name, email, password, character });

/** Письмо со ссылкой для нового пароля. */
export const forgot = ({ email }) => post('/forgot', { email });

/**
 * Проверка формы регистрации до отправки. Возвращает ключ строки ошибки или null.
 * Обязательные поля и формат email проверяет сам браузер.
 */
export function checkRegistration({ password, password2 }) {
  if (String(password).length < 8) return 'start.err.passShort';
  if (password !== password2) return 'start.err.passMatch';
  return null;
}
