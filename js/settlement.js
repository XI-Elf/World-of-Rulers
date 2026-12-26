// Страница поселения: /settlement/<номер>[/<раздел>]. Раскладка — по снимкам Lands of Lords от автора игры (24.12.2026),
// вид — наш. Разделы: обзор, жители, постройки (возведённое и всё на территории домена), ресурсы, финансы, правка
// названия и девиза. Жителей, стройки, ресурсы, рынок и финансы ведёт js/economypage.js. Адреса внутри страницы она ведёт сама (history), без перезагрузки.
import { $, esc, fmt, loadWorld } from './common.js';
import { t, plural, locale, initPage, onLangChange } from './i18n.js';
import { account } from './account.js';
import { accountError } from './accountstrings.js';
import { fieldPath, formatCode } from './coords.js';
import { lordPortrait } from './lordart.js';
import { drawTopo } from './topomap.js';
import { legendHtml } from './topolegend.js';
import { watchPawns, onSelect, pawnsState, pawnDots } from './pawns.js';
import { loadTrees, TREES, STAGES, tr as trl, stageUrl } from './trees.js';
import { domainObjects, sqYinOf, qingOf } from './domainobjects.js';
import { RESOURCE_NAMES } from './surface.js';
import { encUrl } from './enctree.js';
import { oreThumbUrl } from './fieldart.js';
import { ORE_PICTURES } from './hidden.js';
import { economyPage } from './economypage.js';
import { LATIN_NAME_RE, nameBanned, cleanName } from './namerule.js';
import './settlestrings.js'; // settle.level.*, settle.map
import './settlementstrings.js';
import { nm } from './translit.js';

/** Разделы страницы: адрес → ключ. */
export const VIEWS = ['overview', 'residents', 'buildings', 'buildings/land', 'buildings/new', 'resources', 'resources/short', 'resources/market', 'finances', 'edit'];
/** Адрес → { id, view } или null. */
export function parseSettlementPath(pathname) {
  const m = /^\/settlement\/(\d{1,15})(?:\/([a-z/]*?))?\/?$/.exec(pathname);
  if (!m) return null;
  const view = m[2] || 'overview';
  return { id: Number(m[1]), view: VIEWS.includes(view) ? view : 'overview' };
}
export const settlementPath = (id, view = 'overview') => `/settlement/${id}${view === 'overview' ? '' : `/${view}`}`;

const NAME_MAX = 45, MOTTO_MAX = 80;
// Картинка места добычи: фото породы (миниатюры энциклопедии) или руды; где их нет — цветной квадрат.
const ROCK_THUMB = { granite: 1, basalt: 1, limestone: 1, sandstone: 1, marble: 1 };
const SWATCH = { clay: '#b6552f', peat: '#4b3b27', marsh: '#5e6d4b', alluvium: '#c9b07a', plain: '#9aa25a' };
const cache = new Map(); // номер поселения → { topo, objects } на весь заход: вкладки не считают заново

export default async function mount({ signal } = {}) {

initPage();
const root = $('page');
let route = parseSettlementPath(location.pathname);
let s = null, failed = null, eco = null; // eco — хозяйство (js/economypage.js), появляется вместе с s
const store = () => (cache.get(route.id) ?? cache.set(route.id, {}).get(route.id));

const when = (d) => new Date(d).toLocaleDateString(locale(), { dateStyle: 'long' });
const cellLink = (x, y, text = formatCode(x, y)) => `<a href="${fieldPath(x, y)}">${esc(text)}</a>`;
const levelName = () => t(`settle.level.${s.level || 1}`);
const shield = (big = false) => `<svg class="stl-shield${big ? ' big' : ''}" viewBox="0 0 100 120" role="img" aria-label="${esc(t('stl.arms'))}"><title>${esc(t('stl.arms'))}</title>
  <path d="M8 8h84v46c0 32-20 50-42 60C28 104 8 86 8 54z"/></svg>`;
const portrait = (cls) => {
  const svg = s.look ? lordPortrait(s.look, s.sex, { label: s.lord }) : '';
  return `<span class="${cls}">${svg || '<span class="stl-noface" aria-hidden="true"></span>'}</span>`;
};

// ---------- части страницы ----------
function navBar() {
  const items = [['overview', '⌂'], ['residents', '👥'], ['buildings', '🏠'], ['resources', '📦'], ['finances', '💰']];
  const cur = route.view.split('/')[0];
  return `<nav class="stl-nav" aria-label="${esc(t('stl.nav.aria'))}">${items.map(([v, ico]) => `<a href="${settlementPath(s.id, v)}"${cur === v ? ' aria-current="page"' : ''}><span class="ico" aria-hidden="true">${ico}</span><span>${t(`stl.nav.${v}`)}</span></a>`).join('')}</nav>`;
}
function crumbs() {
  const head = `<a href="${settlementPath(s.id)}">${esc(levelName())} ${esc(nm(s.name))}</a>`;
  if (route.view === 'overview') return `<p class="stl-crumbs">${esc(levelName())} ${esc(nm(s.name))}</p>`;
  const tail = route.view === 'edit' ? t('stl.edit.h') : t(`stl.nav.${route.view.split('/')[0]}`);
  return `<p class="stl-crumbs">${head} <span aria-hidden="true">→</span> ${esc(tail)}</p>`;
}
function header() {
  return `<header class="stl-head">${shield()}<div><h1>${esc(levelName())} ${esc(nm(s.name))}</h1>${s.motto ? `<p class="stl-motto">«${esc(s.motto)}»</p>` : ''}</div></header>`;
}
const row = (label, items) => `<section class="stl-row"><h3>${label}</h3><div class="stl-tiles">${items || '<p class="stl-note">—</p>'}</div></section>`;
const lordTile = () => `<a class="stl-tile" href="${settlementPath(s.id, 'residents')}">${portrait('stl-face')}<b>${esc(nm(s.lord))}</b><small>${t('stl.head')}</small></a>`;
const squareTile = () => `<a class="stl-tile" href="${settlementPath(s.id, 'buildings')}"><span class="stl-swatch square" aria-hidden="true"></span><b>${eco.square()}</b><small>1</small></a>`;

function overview() {
  return `<article class="stl-card stl-overview">
    ${shield(true)}<p class="stl-arms dim">${t('stl.arms')}</p>
    <h1>${esc(levelName())} ${esc(nm(s.name))}</h1>
    ${s.motto ? `<p class="stl-motto">«${esc(s.motto)}»</p>` : ''}
    <p class="stl-founded">${t('stl.founded', { date: when(s.founded_at) })}</p>
    <dl class="stl-facts">
      <dt>${t('stl.area')}</dt><dd>${(() => { const y2 = Math.round(sqYinOf(s.land)); return t('stl.area.value', { n: fmt(y2), yin: plural(y2, 'pl.sqyin'), qing: fmt(qingOf(s.land), 2) }); })()}</dd>
      <dt>${t('stl.population')}</dt><dd>${eco.people() ?? '…'}</dd>
      <dt>${t('stl.people')}</dt><dd>${esc(nm(s.lord))}, ${esc(nm(s.house))}: ${t('stl.head').toLowerCase()}</dd>
    </dl></article>
    <p class="stl-links"><a href="/map?at=${formatCode(s.x, s.y)}">${t('stl.find')}</a>${s.mine ? ` · <a href="${settlementPath(s.id, 'edit')}">${t('stl.edit')}</a>` : ''}</p>
    ${row(t('stl.members'), lordTile())}
    ${row(t('stl.nav.buildings'), squareTile())}`;
}

function residents() {
  return `${row(t('stl.members'), lordTile())}${eco.residents()}`;
}

function counters(o) {
  const c = (ico, n, label) => `<div class="stl-count" title="${esc(label)}"><span class="ico" aria-hidden="true">${ico}</span><b>${n == null ? '…' : fmt(n)}</b><small>${label}</small></div>`;
  return `<div class="stl-counts">${c('🌳', o?.treeTotal, t('stl.count.trees'))}${c('🌲', o?.forestCells, t('stl.count.forest'))}${c('⛏', o?.deposits.length, t('stl.count.deposits'))}${c('🏠', eco.ready ? 1 + eco.count() : null, t('stl.count.buildings'))}</div>`;
}
const cellsList = (cells) => `<details class="stl-cells"><summary>${t('stl.cells')}: ${fmt(cells.length)}</summary><p>${cells.map(({ x, y }) => cellLink(x, y)).join(' ')}</p></details>`;
function treeRow(g) {
  const sp = TREES[g.species], url = encUrl(g.species, 'trees');
  return `<li class="stl-item"><img class="stl-thumb contain" src="${stageUrl(g.species, g.stage)}" alt="" loading="lazy"><div>
    <b>${url ? `<a href="${url}">${esc(trl(sp.name))}</a>` : esc(trl(sp.name))}</b> <small>(${esc(trl(STAGES[g.stage - 1]).toLowerCase())})</small>
    <p>${t('stl.trees.row', { n: fmt(g.trees), trees: plural(g.trees, 'pl.tree'), k: fmt(g.cells.length), cells: plural(g.cells.length, 'pl.cellOn') })}</p>${cellsList(g.cells)}</div></li>`;
}
function depositRow(d) {
  const ore = d.resources.find((r) => ORE_PICTURES.includes(r));
  const pic = ore ? `<img class="stl-thumb" src="${oreThumbUrl(ore)}" alt="" loading="lazy">`
    : ROCK_THUMB[d.rock] ? `<img class="stl-thumb" src="/field-photos/thumb/${d.rock}.webp" alt="" loading="lazy">`
      : `<span class="stl-thumb stl-swatch" style="background:${SWATCH[d.rock] || '#5b5244'}" aria-hidden="true"></span>`;
  const name = t(`stl.origin.${d.origin}`) === `stl.origin.${d.origin}` ? d.origin : t(`stl.origin.${d.origin}`);
  const url = ROCK_THUMB[d.rock] ? encUrl(d.rock) : null; // горы и карьеры пород — статьи энциклопедии
  return `<li class="stl-item">${pic}<div><b>${url ? `<a href="${url}">${esc(name)}</a>` : esc(name)}</b>
    <p>${d.resources.map((r) => esc(RESOURCE_NAMES[r] ?? r)).join(', ')} <span class="dim" title="${t('stl.richness')}">(${'●'.repeat(d.richness)}${'○'.repeat(3 - d.richness)})</span> · ${t('stl.dep.row', { k: fmt(d.cells.length), cells: plural(d.cells.length, 'pl.cell') })}</p>${cellsList(d.cells)}</div></li>`;
}
function buildings() {
  const land = route.view === 'buildings/land', fresh = route.view === 'buildings/new', o = store().objects ?? null;
  const tabs = `<div class="stl-tabs" role="tablist"><a role="tab" href="${settlementPath(s.id, 'buildings')}" aria-selected="${!land && !fresh}">${t('stl.bld.built')}</a>${s.mine ? `<a role="tab" href="${settlementPath(s.id, 'buildings/new')}" aria-selected="${fresh}">${t('eco.new.tab')}</a>` : ''}<a role="tab" href="${settlementPath(s.id, 'buildings/land')}" aria-selected="${land}">${t('stl.bld.land')}</a></div>`;
  let body;
  if (fresh) body = eco.build();
  else if (!land) {
    const url = encUrl('square');
    body = `${eco.ready ? eco.says() : ''}<ul class="stl-list"><li class="stl-item"><span class="stl-thumb stl-swatch square" aria-hidden="true"></span><div>
      <b>${url ? `<a href="${url}">${eco.square()}</a>` : eco.square()}</b><p>${t('stl.centre')}: ${cellLink(s.x, s.y)}</p></div></li>${eco.works()}</ul>${eco.sites()}`;
  } else if (!o) body = `<p class="stl-note">${t('stl.land.counting')}</p>`;
  else if (!o.trees.length && !o.deposits.length) body = `<p class="stl-empty">${t('stl.land.none')}</p>`;
  else body = `<ul class="stl-list">${o.deposits.map(depositRow).join('')}${o.trees.map(treeRow).join('')}</ul>`;
  return `${counters(o)}${tabs}${body}`;
}

function resources() {
  const cur = route.view.split('/')[1] ?? 'have', view = { have: 'resources', short: 'resources/short', market: 'resources/market' };
  const tabs = Object.keys(view).map((k) => `<a role="tab" href="${settlementPath(s.id, view[k])}" aria-selected="${k === cur}">${t(`stl.res.${k}`)}</a>`).join('');
  return `<div class="stl-tabs" role="tablist">${tabs}</div>${{ have: eco.stock, short: eco.short, market: eco.market }[cur]()}`;
}
const finances = () => eco.finances();
function edit() {
  if (!s.mine) return `<p class="stl-empty">${t('stl.edit.notMine')}</p>`;
  return `<form class="stl-card stl-form" id="stl-edit" autocomplete="off">
    <h2>${t('stl.edit.h')}</h2>${shield(true)}<p class="stl-arms dim">${t('stl.arms')}</p>
    <label for="stl-name">${t('stl.edit.name')}</label><input id="stl-name" name="name" maxlength="${NAME_MAX}" required value="${esc(s.name)}">
    <label for="stl-motto">${t('stl.edit.motto')}</label><input id="stl-motto" name="motto" maxlength="${MOTTO_MAX}" placeholder="${esc(t('stl.edit.mottoPh'))}" value="${esc(s.motto || '')}">
    <p class="dim small">${t('stl.edit.rule')}</p>
    <button class="btn">${t('stl.edit.save')}</button><p class="neg" id="stl-err" role="alert"></p></form>`;
}

function side() {
  const n = (v) => `<b>${v}</b>`;
  return `<aside class="stl-side">
    <div class="stl-side-head">${shield()}<div><b>${esc(levelName())} ${esc(nm(s.name))}</b><small>${t('settle.lord', { name: esc(nm(s.lord)), house: esc(nm(s.house)) })}</small></div></div>
    <dl class="stl-sum">
      <dt><a href="${settlementPath(s.id, 'finances')}">${t('stl.sum.finances')}</a></dt><dd>${n(eco.cash() ?? '—')}</dd>
      <dt><a href="${settlementPath(s.id, 'residents')}">${t('stl.sum.residents')}</a></dt><dd>${n(eco.people() ?? '—')}</dd>
      <dt><a href="${settlementPath(s.id, 'buildings')}">${t('stl.sum.buildings')}</a></dt><dd>${n(eco.ready ? fmt(1 + eco.count()) : '—')}</dd>
      <dt><a href="${settlementPath(s.id, 'resources')}">${t('stl.sum.resources')}</a></dt><dd>${n(eco.kinds() ?? '—')}</dd>
    </dl>
    <figure class="stl-domain"><div id="stl-topo" role="img" aria-label="${esc(t('settle.map', { name: nm(s.name) }))}"></div><figcaption>${esc(t('settle.map', { name: nm(s.name) }))}<span id="stl-legend"></span></figcaption></figure>
  </aside>`;
}
function lordCard() {
  return `<aside class="stl-lord">${portrait('stl-portrait')}<b>${esc(nm(s.lord))}</b><small>${t('stl.head')} ${esc(nm(s.name))}</small></aside>`;
}

const VIEW_HTML = { overview, residents, buildings, 'buildings/land': buildings, 'buildings/new': buildings, resources, 'resources/short': resources, 'resources/market': resources, finances, edit };

function render() {
  if (failed) { root.innerHTML = `<p class="stl-empty">${failed}</p>`; return; }
  if (!s) { root.innerHTML = `<p class="stl-note">${t('stl.loading')}</p>`; return; }
  document.title = `${levelName()} ${nm(s.name)} — World of Rulers`;
  $('tb-back').href = `/map?at=${formatCode(s.x, s.y)}`;
  const center = `${crumbs()}${route.view === 'overview' || route.view === 'edit' ? '' : header()}${navBar()}${VIEW_HTML[route.view]()}`;
  root.innerHTML = `<div class="stl-grid">${lordCard()}<div class="stl-main">${center}</div>${side()}</div>`;
  showTopo();
  if (route.view.startsWith('buildings') && !store().objects) countObjects(); // счётчики — на обеих вкладках
}

// ---------- данные мира: миникарта домена и объекты территории ----------
let worldP = null;
const world = () => (worldP ??= Promise.all([loadWorld(), loadTrees()]).then(([w]) => w));
function showTopo() {
  const c = store();
  c.topo ??= world().then((w) => drawTopo(w.sfc, s, { x: s.x, y: s.y }, 480));
  c.topo.then(({ canvas, pawns, places, legend }) => { places(eco?.eco?.places ?? []); pawns(pawnDots()); const box = $('stl-topo'); if (box && s) box.replaceChildren(canvas); legend((L) => { const el = $('stl-legend'); if (el) el.innerHTML = legendHtml(L); }); })
    .catch(() => $('stl-topo')?.closest('figure')?.remove()); // без высот — без миникарты
}
// пешки точками на миникарте домена (автор, 25.12.2026)
const drawPawnDots = () => { store().topo?.then(({ pawns }) => pawns(pawnDots())).catch(() => { /* миникарты нет — точек тоже */ }); };
function countObjects() {
  const c = store(), id = route.id;
  c.counting ??= world().then((w) => { c.objects = domainObjects(w.sfc, s); }).catch(() => { c.objects = { trees: [], deposits: [], treeTotal: 0, forestCells: 0, landCells: s.land }; });
  c.counting.then(() => { if (route.id === id && route.view.startsWith('buildings')) render(); });
}

// ---------- переходы внутри страницы ----------
function go(path, push = true) {
  const r = parseSettlementPath(path);
  if (!r) return false;
  if (r.id !== route.id) return false; // другое поселение — обычным переходом роутера
  if (push) history.pushState(null, '', path);
  route = r;
  render();
  scrollTo(0, 0);
  return true;
}
root.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a) return;
  const url = new URL(a.href, location.href);
  if (url.origin === location.origin && go(url.pathname)) e.preventDefault();
});
addEventListener('popstate', () => {
  const r = parseSettlementPath(location.pathname);
  if (r && route && r.id === route.id) go(location.pathname, false);
  else if (r) location.reload(); // назад к другому поселению: роутер страницу не меняет, она сама ведёт свои адреса
}, { signal });

// правка названия и девиза
root.addEventListener('submit', async (e) => {
  if (e.target.id !== 'stl-edit') return;
  e.preventDefault();
  const btn = e.target.querySelector('button'), err = $('stl-err');
  const name = cleanName($('stl-name').value), motto = $('stl-motto').value.replace(/\s+/g, ' ').trim();
  err.textContent = '';
  if (name !== s.name && !(name.length >= 2 && name.length <= NAME_MAX && LATIN_NAME_RE.test(name))) { err.textContent = t('stl.err.bad_name'); return; }
  if (name !== s.name && nameBanned(name)) { err.textContent = t('stl.err.banned_name'); return; }
  if (motto.length > MOTTO_MAX) { err.textContent = t('stl.err.bad_motto'); return; }
  btn.disabled = true; btn.textContent = t('stl.edit.saving');
  try {
    await account.settlements.edit(s.id, name, motto);
    Object.assign(s, { name, motto });
    const c = store(); delete c.topo; // подпись миникарты — с новым названием
    history.pushState(null, '', settlementPath(s.id));
    route = parseSettlementPath(location.pathname);
    render();
  } catch (ex) {
    btn.disabled = false; btn.textContent = t('stl.edit.save');
    err.textContent = ['bad_name', 'banned_name', 'bad_motto', 'gone'].includes(ex.code) ? t(`stl.err.${ex.code}`) : accountError(ex.code);
  }
});

onLangChange(render, signal);
if (route) {
  watchPawns(drawPawnDots, signal);
  onSelect(drawPawnDots, signal);
  const ticking = setInterval(() => { if (document.visibilityState !== 'hidden' && pawnsState().mine.some((p) => p.walk)) drawPawnDots(); }, 500);
  signal?.addEventListener('abort', () => clearInterval(ticking), { once: true });
}

if (!route) { failed = t('stl.notFound'); render(); return; }
render();
world().catch(() => {}); // данные карты — заранее, пока идёт ответ сервера
try {
  s = await account.settlements.get(route.id);
  if (!s) failed = t('stl.notFound');
  else eco = economyPage({ s, root, signal, render: () => { if (route.view !== 'edit') render(); } });
} catch (ex) {
  failed = ex.code === 'signed_out' ? accountError(ex.code) : t('settle.offline');
}
if (signal?.aborted) return;
render();
}
