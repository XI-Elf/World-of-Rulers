// Уведомление об обновлении игры. Открытая вкладка сверяет свой номер выкладки (js/buildinfo.js)
// с номером на сервере (/version.json): вскоре после загрузки, при возвращении на вкладку, при
// появлении сети и раз в CHECK_MS. Номера разные — под полосой вкладок появляется «Вышла новая
// версия игры» с кнопкой «Обновить»; «Позже» убирает его на SNOOZE_MS.
// Отдельно: на адресах старых и пробных выкладок (*.vercel.app, кроме основного) — ссылка на основную игру.
import { BUILD } from './buildinfo.js';
import { onLangChange, t } from './i18n.js';
import './updatestrings.js';

export const MAIN_HOST = 'world-of-rulers.vercel.app';
const CHECK_MS = 5 * 60_000;
const MIN_GAP_MS = 30_000; // частые переключения вкладок не превращаются в поток запросов
const SNOOZE_MS = 15 * 60_000;
const OTHER_KEY = 'wor.otherBuildClosed';

/** Вышла ли другая версия: номер сервера известен и не совпадает с номером страницы. */
export const isNewer = (mine, server) => mine !== 'dev' && typeof server === 'string' && server !== '' && server !== 'dev' && server !== mine;

/** Адрес той же страницы в основной игре, если открыта отдельная выкладка Vercel; иначе null. */
export function mainUrlFor({ hostname, pathname, search = '', hash = '' }) {
  if (hostname === MAIN_HOST || !hostname.endsWith('.vercel.app')) return null;
  return `https://${MAIN_HOST}${pathname}${search}${hash}`;
}

/** Номер выкладки на сервере; ошибка сети или ответа — исключение. */
async function serverBuild() {
  const r = await fetch('/version.json', { cache: 'no-store', credentials: 'same-origin' });
  if (!r.ok) throw new Error(`version.json: ${r.status}`);
  return (await r.json()).build;
}

let box = null, unLang = null;
function hide() { box?.remove(); box = null; unLang?.abort(); unLang = null; }

/** Показывает уведомление; fill(box) заполняет его и вызывается снова при смене языка. */
function show(fill) {
  hide();
  box = document.createElement('div');
  box.className = 'upd';
  box.setAttribute('role', 'status');
  document.body.append(box);
  const draw = () => box.replaceChildren(...fill());
  draw();
  unLang = new AbortController();
  onLangChange(draw, unLang.signal);
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  n.className = cls; n.textContent = text;
  if (tag === 'button') n.type = 'button';
  return n;
}

const SETTLE_MS = 5000;
/**
 * Ждёт, пока новый сервис-воркер сменит прежний (не дольше SETTLE_MS). Загружать страницу посреди
 * смены нельзя: запрос попадает к воркеру, который браузер уже останавливает, и страница зависает.
 */
export async function workerSettled() {
  const settled = (async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) return;
    await reg.update();
    const next = reg.installing || reg.waiting || (reg.active?.state === 'activating' ? reg.active : null);
    if (!next) return;
    await new Promise((ok) => {
      const see = () => { if (next.state === 'activated' || next.state === 'redundant') ok(); };
      next.addEventListener('statechange', see); see();
    });
  })().catch(() => {});
  await Promise.race([settled, new Promise((ok) => { setTimeout(ok, SETTLE_MS); })]);
}

/** Загружает страницу заново уже с новыми файлами: кеш прежней выкладки убираем и сами, если воркер не сменился. */
async function reload() {
  await workerSettled();
  try { for (const k of await caches.keys()) if (k.startsWith('wor-')) await caches.delete(k); } catch { /* кеша нет */ }
  location.reload();
}

function showUpdate(onLater) {
  let going = false;
  show(() => {
    const text = el('div', 'upd-text', '');
    text.append(el('b', '', t('upd.text')), el('span', '', t('upd.hint')));
    const go = el('button', 'upd-go', t(going ? 'upd.going' : 'upd.go')), later = el('button', 'upd-later', t('upd.later'));
    go.disabled = going;
    go.onclick = () => { going = true; go.disabled = true; go.textContent = t('upd.going'); reload(); };
    later.onclick = () => { hide(); onLater(); };
    return [text, go, later];
  });
}

function showOther(href) {
  show(() => {
    const text = el('div', 'upd-text', ''), go = el('a', 'upd-go', t('upd.otherGo')), close = el('button', 'upd-later', t('upd.close'));
    text.append(el('b', '', t('upd.other')));
    go.href = href;
    close.onclick = () => { hide(); try { sessionStorage.setItem(OTHER_KEY, '1'); } catch { /* закрыто до перезагрузки */ } };
    return [text, go, close];
  });
}

/**
 * Следит за новыми версиями. onNew — вызывается, когда версия на сервере другая (роутер делает
 * следующий переход обычной загрузкой). Возвращает check(force): Promise<true|false|null>, null — узнать не удалось.
 */
export function watchUpdates(onNew) {
  let last = 0, snoozedTill = 0;
  async function check(force = false) {
    const now = Date.now();
    if (BUILD === 'dev' || (!force && now - last < MIN_GAP_MS)) return null;
    last = now;
    let newer;
    try { newer = isNewer(BUILD, await serverBuild()); } catch { return null; }
    if (!newer) return false;
    onNew();
    if (Date.now() >= snoozedTill && !box?.querySelector('button.upd-go')) {
      showUpdate(() => { snoozedTill = Date.now() + SNOOZE_MS; });
    }
    return true;
  }
  const other = mainUrlFor(location);
  let closed = false;
  try { closed = !!sessionStorage.getItem(OTHER_KEY); } catch { /* показываем */ }
  if (other && !closed) showOther(other);
  if (BUILD !== 'dev') {
    check();
    setInterval(() => { if (!document.hidden) check(); }, CHECK_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    addEventListener('online', () => check(true));
    addEventListener('pageshow', (e) => { if (e.persisted) check(true); }); // страница из памяти браузера («Назад»)
  }
  return check;
}
