// Переходы между разделами без перезагрузки страницы. Сайт остаётся многостраничным (каждый адрес
// открывается и напрямую, см. vercel.json), но после первой страницы ссылки внутри сайта не грузят
// документ заново: роутер берёт разметку нужной страницы (её HTML, один раз за заход), меняет
// содержимое <body>, подключает стили и вызывает функцию mount модуля страницы. Полоса вкладок
// (js/sitenav.js) остаётся на месте, экран не моргает.
//
// Карта (js/app.js) создаётся один раз и не уничтожается: уходя в другой раздел, она прячется,
// а возвращение на неё мгновенное. Пока игрок на других страницах, роутер в простое заранее
// собирает её скрытой — так и первое открытие карты не ждёт загрузки и расчёта рельефа.
//
// Модуль страницы экспортирует default async function mount({ signal, hidden }). signal отменяется,
// когда игрок уходит из раздела: им страница снимает подписки на window/document и язык (i18n.onLangChange).
import { DOC_FILE, GATED, SELF_ROUTED, SHARED_SCRIPTS, docOf } from './routes.js';
import { BUILD } from './buildinfo.js';
import { watchUpdates, workerSettled } from './update.js';

const live = typeof document !== 'undefined';
const SESSION_KEY = 'wor.session'; // как в js/account.js и js/gate.js

let navSeq = 0;
let cur = null; // { doc, nodes, scope } — открытый раздел (кроме карты)
let map = null; // { nodes, ready: Promise<{show, hide}> } — карта, живая с первого открытия
let mapStale = false; // игрок вышел: карту прежнего входа не показываем, следующий заход — с загрузкой
let newBuild = false; // вышла новая версия сайта: следующий переход — обычной загрузкой, с новыми файлами
const templates = new Map();

const signedIn = () => {
  try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); return !!(s && s.refresh_token); } catch { return false; }
};

/** Разметка страницы doc (Document), один раз за заход. */
function template(doc) {
  let p = templates.get(doc);
  if (!p) {
    p = fetch(DOC_FILE[doc], { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${DOC_FILE[doc]}: ${r.status}`))))
      .then((text) => new DOMParser().parseFromString(text, 'text/html'));
    p.catch(() => templates.delete(doc));
    templates.set(doc, p);
  }
  return p;
}

const pathOf = (src) => new URL(src, location.href).pathname;
const moduleScripts = (root) => [...root.querySelectorAll('script[type="module"][src]')].map((s) => pathOf(s.getAttribute('src')));
const pageScript = (root) => moduleScripts(root).filter((p) => !SHARED_SCRIPTS.includes(p)).pop() || null;
const sharedScripts = (root) => moduleScripts(root).filter((p) => SHARED_SCRIPTS.includes(p) && !p.endsWith('/router.js'));
/** Видимые части страницы: всё в <body>, кроме скриптов. */
const bodyParts = (body) => [...body.children].filter((n) => n.tagName !== 'SCRIPT' && n.id !== 'sitenav');

// ---------- стили ----------
const sheets = () => new Map([...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => [pathOf(l.getAttribute('href')), l]));
/** Подгружает стили страницы tpl (пока выключенными); возвращает функцию, которая включит нужные и выключит лишние. */
async function prepareStyles(tpl) {
  const want = [...tpl.querySelectorAll('head link[rel="stylesheet"]')].map((l) => l.getAttribute('href'));
  const have = sheets(), wait = [];
  for (const href of want) {
    if (have.has(pathOf(href))) continue;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href; l.media = 'not all'; // грузится, но пока не действует
    wait.push(new Promise((ok) => { l.onload = l.onerror = ok; setTimeout(ok, 4000); }));
    document.head.append(l);
  }
  await Promise.all(wait);
  const on = new Set(want.map(pathOf));
  return () => { for (const [p, l] of sheets()) { l.disabled = !on.has(p); if (on.has(p) && l.media === 'not all') l.media = ''; } };
}

// ---------- карта ----------
/** Прячет карту, не трогая её размер: холст и WebGL остаются как есть, возвращение — без перерисовки с нуля. */
function hideMap() {
  if (!map || map.hidden) return;
  map.hidden = true;
  for (const n of map.nodes) {
    if (!('routerStyle' in n.dataset)) n.dataset.routerStyle = n.getAttribute('style') ?? '';
    if (n.tagName === 'MAIN') {
      const r = n.getBoundingClientRect(), w = r.width || innerWidth, h = r.height || innerHeight;
      n.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${w}px;height:${h}px;flex:none;visibility:hidden;pointer-events:none;z-index:-1`;
    } else n.style.cssText = 'display:none';
    if (n.contains(document.activeElement)) document.activeElement.blur();
  }
  map.ready.then((api) => { if (map?.hidden) api.hide(); }).catch(() => {});
}
function showMap(url) {
  map.hidden = false;
  for (const n of map.nodes) {
    const s = n.dataset.routerStyle;
    if (s) n.setAttribute('style', s); else n.removeAttribute('style');
    delete n.dataset.routerStyle;
  }
  map.ready.then((api) => { if (!map.hidden) api.show(url); }).catch(() => {});
}
/** Создаёт карту из разметки map.html; hidden — в фоне, невидимой (размер — как у окна). */
function createMap(tpl, hidden) {
  const nodes = bodyParts(tpl.body).map((n) => document.importNode(n, true));
  document.body.append(...nodes);
  map = { nodes, hidden: false };
  if (hidden) {
    // размер — как будет на странице карты: под полосой вкладок (компьютер) или узкой полосой (телефон, 48 px),
    // чтобы при показе карта не перерисовывалась из-за смены размера
    const sn = document.getElementById('sitenav');
    const top = sn && sn.offsetHeight ? Math.round(sn.getBoundingClientRect().bottom) : matchMedia('(max-width:760px)').matches ? 48 : 0;
    map.hidden = true;
    for (const n of nodes) {
      n.dataset.routerStyle = n.getAttribute('style') ?? '';
      n.style.cssText = n.tagName === 'MAIN'
        ? `position:fixed;left:0;top:${top}px;width:${innerWidth}px;height:${innerHeight - top}px;flex:none;visibility:hidden;pointer-events:none;z-index:-1`
        : 'display:none';
    }
  }
  for (const s of sharedScripts(tpl)) import(s).catch(() => {});
  map.ready = import(pageScript(tpl)).then((m) => m.default({ hidden }));
  map.ready.catch((e) => console.error('Карта не запустилась:', e));
}

// ---------- разделы ----------
function mountPage(doc, src, nodes) {
  const scope = new AbortController();
  if (src) import(src).then((m) => m.default?.({ signal: scope.signal })).catch((e) => console.error(`Раздел ${doc} не открылся:`, e));
  return { doc, nodes, scope };
}
/** Уйти из открытого раздела: снять его подписки (сразу) и убрать разметку. */
function leave() {
  if (!cur) return;
  cur.scope?.abort();
  if (cur.doc === 'map') hideMap();
  for (const n of cur.nodes) n.remove(); // всплывающие окна раздела закрываются сами по событию wor:navigate
}
function setBody(tpl) {
  const b = document.body;
  for (const a of [...b.attributes]) b.removeAttribute(a.name);
  for (const a of tpl.body.attributes) b.setAttribute(a.name, a.value);
}

/** Показать раздел doc по разметке tpl; url уже в адресной строке. */
async function swap(doc, tpl, url, seq) {
  const applyStyles = await prepareStyles(tpl);
  if (seq !== navSeq) return;
  leave();
  setBody(tpl);
  applyStyles();
  document.title = tpl.title;
  if (doc === 'map') {
    if (map) showMap(url); else createMap(tpl, false);
    cur = { doc, nodes: [], scope: null };
  } else {
    for (const s of sharedScripts(tpl)) import(s).catch(() => {});
    const nodes = bodyParts(tpl.body).map((n) => document.importNode(n, true));
    const before = map ? map.nodes[0] : null; // разметка раздела — перед скрытой картой, как на своей странице
    for (const n of nodes) document.body.insertBefore(n, before);
    cur = mountPage(doc, pageScript(tpl), nodes);
  }
  dispatchEvent(new Event('wor:navigate'));
  later(warm);
}

const gateUrl = (url) => new URL(`/?next=${encodeURIComponent(url.pathname + url.search)}`, location.href);

/** Перейти по адресу внутри сайта без перезагрузки (что не страница сайта — обычным переходом). */
export async function navigate(href, { replace = false } = {}) {
  let url = new URL(href, location.href);
  if (!live) return;
  if (url.origin !== location.origin) { location.assign(url.href); return; }
  let doc = docOf(url.pathname);
  if (doc && GATED.has(doc) && !signedIn()) { url = gateUrl(url); doc = 'index'; }
  if (newBuild) await workerSettled();
  if (!doc || newBuild || (mapStale && GATED.has(doc))) { location.assign(url.href); return; }
  const seq = ++navSeq, t0 = performance.now();
  let tpl;
  try { tpl = await template(doc); } catch { location.assign(url.href); return; }
  if (seq !== navSeq) return;
  if (replace || url.href === location.href) history.replaceState(null, '', url.href);
  else history.pushState(null, '', url.href);
  await swap(doc, tpl, url, seq);
  if (seq !== navSeq) return;
  if (!url.hash) scrollTo(0, 0);
  // для замеров (/map?debug, js/terrain/terrain.js): от нажатия до первого кадра нового раздела
  requestAnimationFrame(() => { globalThis.__lastNav = { doc, ms: Math.round(performance.now() - t0) }; });
}

// ---------- заранее: разметка и модули разделов, карта в фоне ----------
/** Окно «Что нового в игре» (js/newspopup.js), если вошедший игрок ещё не видел важных изменений. */
const news = () => import('./newspopup.js').then((m) => m.maybeShowNews()).catch(() => {});
const later = (fn) => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500));
let warmed = false;
function canPreloadMap() {
  const c = navigator.connection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return false; // экономия трафика
  if (new URLSearchParams(location.search).has('nopreload')) return false; // для замеров
  return signedIn() && !mapStale;
}
function warm() {
  if (!warmed) {
    warmed = true;
    for (const doc of Object.keys(DOC_FILE)) {
      template(doc).then((tpl) => { const s = pageScript(tpl); if (s && doc !== 'map') import(s).catch(() => {}); }).catch(() => {});
    }
  }
  if (!map && canPreloadMap()) template('map').then((tpl) => { if (!map && canPreloadMap()) createMap(tpl, true); }).catch(() => {});
}

// ---------- файлы на устройстве (sw.js) ----------
let checkUpdate = async () => null;
function registerWorker() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  if (BUILD === 'dev') { sw.getRegistration().then((r) => r?.unregister()).catch(() => {}); return; } // без номера выкладки — без кеша
  const had = !!sw.controller;
  // новый воркер — вышла новая выкладка; но сама страница может быть уже из неё (sw.js, dropIfStale), поэтому сверяем номера
  sw.addEventListener('controllerchange', async () => { if (had && (await checkUpdate(true)) === null) newBuild = true; });
  sw.register('/sw.js', { updateViaCache: 'none' }).catch((e) => console.warn('Кеш файлов на устройстве не включился:', e));
  // первый заход: файлы этой страницы загрузились до воркера — пусть он сложит их на устройство (sw.js, keep)
  if (!had) {
    sw.ready.then((reg) => {
      const urls = [location.href, ...performance.getEntriesByType('resource').map((r) => r.name)];
      reg.active?.postMessage({ type: 'keep', urls });
    }).catch(() => {});
  }
}

// ---------- запуск ----------
function onClick(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href]');
  if (!a) return;
  const target = a.target?.baseVal ?? a.target; // у ссылок в SVG — SVGAnimatedString
  if ((target && target !== '_self') || a.hasAttribute('download') || /\bexternal\b/.test(a.getAttribute('rel') || '')) return;
  const url = new URL(a.href?.baseVal ?? a.href, location.href);
  if (url.origin !== location.origin || !docOf(url.pathname)) return;
  if (url.hash && url.pathname === location.pathname && url.search === location.search) return; // переход к якорю
  e.preventDefault();
  navigate(url.href);
}

function onPopState() {
  const url = new URL(location.href), doc = docOf(url.pathname);
  if (doc && doc === cur?.doc && (SELF_ROUTED.has(doc) || doc === 'map')) return; // раздел сам ведёт свои адреса
  if (!doc || (GATED.has(doc) && (!signedIn() || mapStale))) { location.replace(doc && !signedIn() ? gateUrl(url).href : url.href); return; }
  cur?.scope?.abort(); // сразу: обработчики popstate уходящего раздела (они дальше в очереди) уже не сработают
  const seq = ++navSeq;
  template(doc).then((tpl) => { if (seq === navSeq) return swap(doc, tpl, url, seq); }, () => location.reload());
}

function start() {
  const doc = docOf(location.pathname);
  const src = pageScript(document);
  const nodes = bodyParts(document.body);
  if (doc === 'map') {
    map = { nodes, hidden: false, ready: import(src).then((m) => m.default({})) };
    map.ready.catch((e) => console.error('Карта не запустилась:', e));
    cur = { doc, nodes: [], scope: null };
  } else cur = mountPage(doc, src, nodes);
  addEventListener('click', onClick); // на window: после обработчиков страниц (они могут сами вести переход)
  addEventListener('popstate', onPopState);
  addEventListener('storage', (e) => { if (e.key === SESSION_KEY && !e.newValue) mapStale = !!map; });
  import('./account.js').then(({ account }) => account.onChange((s) => { if (!s && map) mapStale = true; })).catch(() => {});
  const go = () => setTimeout(() => {
    checkUpdate = watchUpdates(() => {
      newBuild = true;
      navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}); // пусть новый кеш готовится заранее
    });
    later(warm); later(registerWorker);
    news(); addEventListener('wor:navigate', () => setTimeout(news, 300)); // после входа — на следующем разделе
    import('./account.js').then(({ account }) => account.onChange((s) => { if (s) setTimeout(news, 300); })).catch(() => {});
  }, 1000); // сначала — сама страница и её картинки
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

if (live) start();
