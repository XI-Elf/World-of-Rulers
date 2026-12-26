// Сервис-воркер: файлы сайта (страницы, код, стили, данные карты, картинки) хранятся на устройстве
// и берутся оттуда без запроса к серверу. Кеш свой у каждой выкладки: VERSION ставит
// tools/stamp_build.mjs при сборке на Vercel, поэтому sw.js меняется с каждой выкладкой, браузер
// ставит новый воркер, а тот начинает чистый кеш и удаляет старый. Так файлы разных выкладок
// не смешиваются. Открытая страница узнаёт о новой выкладке сама (js/update.js) и показывает уведомление,
// а следующий переход между разделами делает обычной загрузкой — уже с новыми файлами.
// Открытие сайта по ссылке: сначала сверяем номер с сервером (/version.json), и если вышла новая
// выкладка, кеш прежней удаляем и отдаём всё с сервера — ссылка всегда ведёт на актуальную игру.
// Аварийное выключение: выложить sw.js, где VERSION = 'off' — он удалит кеши и снимет себя.
const VERSION = 'dev';
const CACHE = `wor-${VERSION}`;

// Адрес → файл страницы (как rewrites в vercel.json и docOf в js/routes.js; тест сверяет их).
const DOC_FILE = { index: '/index.html', map: '/map.html', cell: '/cell.html', encyclopedia: '/encyclopedia.html', forum: '/forum.html', section: '/section.html', lord: '/lord.html', anylord: '/lord.html', account: '/account.html', settlement: '/settlement.html', mail: '/mail.html' };
function docOf(pathname) {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (p === '/' || p === '/register' || p === '/forgot' || p === '/index.html') return 'index';
  if (p === '/map' || p === '/map.html') return 'map';
  if (p.startsWith('/map/') || p === '/cell.html') return 'cell';
  if (p === '/encyclopedia' || p.startsWith('/encyclopedia/') || p === '/encyclopedia.html') return 'encyclopedia';
  if (p === '/forum' || p.startsWith('/forum/') || p === '/forum.html') return 'forum';
  if (p === '/rating' || p === '/armorial' || p === '/news' || p === '/section.html') return 'section';
  if (p === '/lord' || p === '/lord/unit' || p === '/lord.html') return 'lord';
  if (p.startsWith('/lord/')) return 'anylord';
  if (p === '/account' || p === '/account.html') return 'account';
  if (p.startsWith('/settlement/') || p === '/settlement.html') return 'settlement';
  if (p === '/mail' || p === '/mail.html') return 'mail';
  return null;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('wor-') && k !== CACHE) await caches.delete(k);
    if (VERSION === 'off' || VERSION === 'dev') { await self.registration.unregister(); return; }
    await self.clients.claim();
  })());
});

/** Сверка с сервером при открытии страницы. Нет сети или ответа за CHECK_MS — остаёмся на кеше (игра открывается и так). */
const CHECK_MS = 2000;
async function dropIfStale() {
  try {
    const r = await fetch('/version.json', { cache: 'no-store', signal: AbortSignal.timeout(CHECK_MS) });
    const build = r.ok ? (await r.json()).build : null;
    if (!build || build === 'dev' || build === VERSION) return;
    await caches.delete(CACHE); // нового воркера поставит сама страница (js/router.js), когда загрузится
  } catch { /* остаёмся на кеше */ }
}

/** Из кеша выкладки; нет — с сервера (через обычный кеш браузера) и в кеш. */
async function cached(req, key = req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.status === 200 && res.type === 'basic') cache.put(key, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (VERSION === 'dev' || VERSION === 'off' || req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname === '/sw.js' || url.pathname === '/version.json' || url.pathname.startsWith('/_vercel')) return;
  if (req.mode === 'navigate') {
    const doc = docOf(url.pathname);
    if (!doc) return;
    // страница раздела — один файл на все его адреса (/map/<код> → cell.html), как на сервере
    e.respondWith(dropIfStale().then(() => cached(new Request(DOC_FILE[doc], { credentials: 'same-origin' }))).catch(() => fetch(req)));
    return;
  }
  e.respondWith(cached(req).catch(() => fetch(req)));
});
