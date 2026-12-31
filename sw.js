// Сервис-воркер: файлы сайта (страницы, код, стили, данные карты, картинки) хранятся на устройстве
// и берутся оттуда без запроса к серверу. Кеш свой у каждой выкладки: VERSION ставит
// tools/stamp_build.mjs при сборке на Vercel, поэтому sw.js меняется с каждой выкладкой, браузер
// ставит новый воркер, а тот начинает чистый кеш и удаляет старый. Так файлы разных выкладок
// не смешиваются. Открытая страница узнаёт о новой выкладке сама (js/update.js) и показывает уведомление,
// а следующий переход между разделами делает обычной загрузкой — уже с новыми файлами.
// Открытие сайта по ссылке: сначала сверяем номер с сервером (/version.json), и если вышла новая
// выкладка, кеш прежней удаляем и отдаём всё с сервера — ссылка всегда ведёт на актуальную игру.
// Файлы с отпечатками (код, стили, данные карты, текстуры, фото полей, картинки лордов, списки
// энциклопедии) лежат в отдельном кеше FILES_CACHE, который переживает выкладки: каждый файл хранится под
// отпечатком своего содержимого (FILES ставит tools/stamp_build.mjs). После выкладки заново скачивается только
// то, что в ней изменилось. Тот же список отпечатков приходит в /version.json: узнав о новой выкладке, воркер
// прежней берёт её список и отдаёт из кеша всё, что не изменилось, — первая загрузка после выкладки тоже быстрая.
// Аварийное выключение: выложить sw.js, где VERSION = 'off' — он удалит кеши и снимет себя.
const VERSION = 'dev';
const CACHE = `wor-${VERSION}`;
const FILES_CACHE = 'worfiles'; // не «wor-…»: такие кеши удаляются с каждой выкладкой
/** Адрес файла → отпечаток содержимого. В репозитории пусто, на Vercel заполняет tools/stamp_build.mjs. */
const FILES = {};
// Вышла новая выкладка, а этот воркер ещё старый: его отпечатки могут не совпасть с сервером, и файлы
// он берёт с сервера. Отметка — пустой кеш STALE: она переживает перезапуск воркера, а новый воркер
// удалит её вместе с остальными кешами «wor-…».
const STALE = `wor-stale-${VERSION}`;
let stale = false;
// Список отпечатков новой выкладки, полученный из /version.json, пока новый воркер ещё не встал. Хранится в кеше
// NEWER (переживает перезапуск воркера; новый воркер удалит его вместе с остальными кешами «wor-…»).
const NEWER = `wor-newer-${VERSION}`;
let files = null; // null — ещё не читали NEWER
async function currentFiles() {
  if (files) return files;
  try { const r = await (await caches.open(NEWER)).match('/files'); files = r ? (await r.json()) : FILES; } catch { files = FILES; }
  return files;
}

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
  if (p === '/terms' || p === '/rules' || p === '/privacy') return 'section'; // документы игры (js/legal.js)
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
    if (VERSION === 'off' || VERSION === 'dev') { await caches.delete(FILES_CACHE); await self.registration.unregister(); return; }
    await pruneFiles();
    await self.clients.claim();
  })());
});

/** Сверка с сервером при открытии страницы. Нет сети или ответа за CHECK_MS — остаёмся на кеше (игра открывается и так). */
const CHECK_MS = 2000;
async function dropIfStale() {
  try {
    const r = await fetch('/version.json', { cache: 'no-store', signal: AbortSignal.timeout(CHECK_MS) });
    const v = r.ok ? await r.json() : null, build = v && v.build;
    if (!build || build === 'dev' || build === VERSION) return;
    await caches.delete(CACHE); // нового воркера поставит сама страница (js/router.js), когда загрузится
    if (v.files && typeof v.files === 'object') { // список новой выкладки: неизменившееся — из кеша
      if (JSON.stringify(v.files) === JSON.stringify(await currentFiles())) return;
      files = v.files;
      await (await caches.open(NEWER)).put('/files', new Response(JSON.stringify(v.files), { headers: { 'content-type': 'application/json' } }));
      return;
    }
    stale = true;
    await caches.open(STALE);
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

/** Ключ файла в FILES_CACHE: адрес и отпечаток; null — файл не из списка (или адрес с параметрами). list — список отпечатков. */
function fileKey(url, list = FILES) {
  const hash = !url.search && Object.prototype.hasOwnProperty.call(list, url.pathname) ? list[url.pathname] : null;
  return hash ? `${url.origin}${url.pathname}?v=${hash}` : null;
}

/** Отпечаток содержимого, как в tools/stamp_build.mjs: первые 12 знаков SHA-256. */
async function hashOf(buf) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  let s = '';
  for (let i = 0; i < 6; i++) s += d[i].toString(16).padStart(2, '0');
  return s;
}

/** Помечает воркер устаревшим: дальше файлы — с сервера (новый воркер удалит отметку вместе с кешами «wor-…»). */
async function markStale() { stale = true; await caches.open(STALE).catch(() => {}); }

/**
 * Из кеша файлов по отпечатку; нет — с сервера и в кеш. Старый воркер после выкладки берёт файлы с сервера.
 * С сервера файл приходит по обычному адресу, без отпечатка: если выкладка уже сменилась, а этот воркер о ней ещё не
 * знает, придёт файл новой выкладки. Под старый ключ он не кладётся: в кеш попадает только файл, чьё содержимое
 * совпало с отпечатком в ключе. Иначе после отката выкладки старый ключ снова стал бы нужным, а под ним лежал бы чужой
 * файл. Несовпадение значит, что вышла другая выкладка: остальные файлы этот воркер тоже берёт с сервера.
 */
async function keptFile(req, key, wait = () => {}) {
  if (stale || (stale = await caches.has(STALE))) return fetch(req);
  const cache = await caches.open(FILES_CACHE);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.status === 200 && res.type === 'basic') {
    const copy = res.clone();
    wait((async () => {
      const buf = await copy.arrayBuffer();
      if ((await hashOf(buf)) !== key.slice(key.lastIndexOf('=') + 1)) { await markStale(); return; }
      await cache.put(key, new Response(buf, { status: 200, statusText: copy.statusText, headers: copy.headers }));
    })().catch(() => {}));
  }
  return res;
}

/** Убирает из кеша файлов то, чего нет в списке этой выкладки (файл изменился или удалён). Список новее — у нового воркера, он и чистит. */
async function pruneFiles() {
  try {
    const cache = await caches.open(FILES_CACHE), want = new Set(Object.keys(FILES).map((p) => `${self.location.origin}${p}?v=${FILES[p]}`));
    for (const r of await cache.keys()) if (!want.has(r.url)) await cache.delete(r);
  } catch { /* кеша нет — нечего чистить */ }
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
    e.respondWith(dropIfStale().then(async () => {
      const page = new Request(DOC_FILE[doc], { credentials: 'same-origin' }), key = fileKey(new URL(DOC_FILE[doc], url), await currentFiles());
      return key ? keptFile(page, key, (p) => e.waitUntil(p)) : cached(page);
    }).catch(() => fetch(req)));
    return;
  }
  e.respondWith(currentFiles().then((list) => {
    const key = fileKey(url, list);
    return key ? keptFile(req, key, (p) => e.waitUntil(p)) : cached(req);
  }).catch(() => fetch(req)));
});

// Первый заход: страница загрузилась раньше, чем встал воркер, и её файлы прошли мимо кеша. Страница присылает
// их список (js/router.js), воркер складывает файлы с отпечатками в кеш — второй заход уже весь с устройства.
// Браузер отдаёт их из своего кеша, сверив с сервером (короткий ответ «не изменился»), так что заново они не скачиваются.
self.addEventListener('message', (e) => {
  const d = e.data;
  if (VERSION === 'dev' || VERSION === 'off' || !d || d.type !== 'keep' || !Array.isArray(d.urls)) return;
  e.waitUntil(keepAll(d.urls.slice(0, 400)));
});
async function keepAll(urls) {
  const list = await currentFiles(), todo = [];
  for (const u of urls) {
    let url;
    try { url = new URL(u, self.location.origin); } catch { continue; }
    if (url.origin !== self.location.origin) continue;
    const doc = docOf(url.pathname); // страница — по своему адресу (/map?debug → /map.html), файл — только без параметров
    if (!doc && url.search) continue;
    const path = doc ? DOC_FILE[doc] : url.pathname, key = fileKey(new URL(path, self.location.origin), list);
    if (key) todo.push({ path, key });
  }
  const seen = new Set(), queue = todo.filter((t) => !seen.has(t.key) && seen.add(t.key));
  const cache = await caches.open(FILES_CACHE);
  const worker = async () => {
    for (let t; (t = queue.shift());) {
      if (stale) return;
      if (await cache.match(t.key)) continue;
      const waits = [];
      try { await keptFile(new Request(t.path, { credentials: 'same-origin' }), t.key, (p) => waits.push(p)); await Promise.all(waits); } catch { /* нет сети — возьмём в следующий раз */ }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}
