// Какой страницей (HTML-файлом) открывается адрес сайта: то же, что rewrites в vercel.json.
// Нужен js/router.js — переходам между разделами без перезагрузки.

/** Файлы страниц; ключ — «документ», в котором живёт раздел. */
export const DOC_FILE = {
  index: '/index.html',
  map: '/map.html',
  cell: '/cell.html',
  encyclopedia: '/encyclopedia.html',
  forum: '/forum.html',
  section: '/section.html',
  lord: '/lord.html', // свой лорд и управление юнитом
  anylord: '/lord.html', // любой лорд по номеру: открыта и гостям
  account: '/account.html',
  settlement: '/settlement.html',
  mail: '/mail.html', // почта между персонажами
};

/** Только для вошедших игроков (как js/gate.js). */
export const GATED = new Set(['map', 'cell', 'settlement', 'lord', 'account', 'mail']);

/** Страницы, которые сами ведут свои адреса внутри раздела (history + popstate). */
export const SELF_ROUTED = new Set(['index', 'forum', 'encyclopedia', 'settlement']);

/** Общие модули: грузятся один раз за заход на сайт и не перезапускаются при переходах. */
export const SHARED_SCRIPTS = ['/js/sitenav.js', '/js/presence.js', '/js/router.js'];

/** Документ для адреса (pathname) или null, если адрес не страница сайта. */
export function docOf(pathname) {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (p === '/' || p === '/register' || p === '/forgot' || p === '/index.html') return 'index';
  if (p === '/map' || p === '/map.html') return 'map';
  if (p.startsWith('/map/') || p === '/cell.html') return 'cell';
  if (p === '/encyclopedia' || p.startsWith('/encyclopedia/') || p === '/encyclopedia.html') return 'encyclopedia';
  if (p === '/forum' || p.startsWith('/forum/') || p === '/forum.html') return 'forum';
  if (p === '/rating' || p === '/armorial' || p.startsWith('/armorial/') || p === '/news' || p === '/section.html') return 'section';
  if (p === '/terms' || p === '/rules' || p === '/privacy') return 'section'; // документы игры (js/legal.js)
  if (p === '/lord' || p === '/lord/unit' || p === '/lord.html') return 'lord';
  if (p.startsWith('/lord/')) return 'anylord';
  if (p === '/account' || p === '/account.html') return 'account';
  if (p.startsWith('/settlement/') || p === '/settlement.html') return 'settlement';
  if (p === '/mail' || p === '/mail.html') return 'mail';
  return null;
}
