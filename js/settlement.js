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
import { loadTrees, TREES, stageLabel, tr as trl, stageUrl } from './trees.js';
import { domainObjects, sqYinOf, qingOf } from './domainobjects.js';
import { RESOURCE_NAMES } from './surface.js';
import { encUrl } from './enctree.js';
import { oreThumbUrl } from './fieldart.js';
import { ORE_PICTURES } from './hidden.js';
import { economyPage } from './economypage.js';
import { amount } from './economy.js';
import { buildingFace } from './goods.js';
import { buildingLinks } from './buildingpics.js';
import { LATIN_NAME_RE, nameBanned, cleanName } from './namerule.js';
import './settlestrings.js'; // settle.level.*, settle.map
import './settlementstrings.js';
import { nm } from './translit.js';
import { housePath } from './armorial.js';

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

/** Формы щита (автор, 26.12.2026, по его схеме). Пока доступен только итальянский, остальные показаны заблокированными (автор, 26.12.2026). */
export const SHIELD_OPEN = ['italian'];
export const SHIELDS = {
  italian: 'M50 4C78 4 94 30 94 58C94 84 76 104 57 110L50 118L43 110C24 104 6 84 6 58C6 30 22 4 50 4Z',
  french: 'M8 6H92V90Q92 100 78 101Q60 102 50 116Q40 102 22 101Q8 100 8 90Z',
  varangian: 'M8 6H92Q94 56 50 116Q6 56 8 6Z',
  icelandic: 'M12 6H88V80Q88 100 68 104Q58 106 50 112Q42 106 32 104Q12 100 12 80Z',
  german: 'M20 8Q35 17 50 8Q65 17 80 8Q93 20 86 34Q80 45 90 56Q97 72 84 86Q74 97 64 104Q57 108 50 117Q43 108 36 104Q26 97 16 86Q3 72 10 56Q20 45 14 34Q7 20 20 8Z',
};

export default async function mount({ signal } = {}) {

initPage();
const root = $('page');
let route = parseSettlementPath(location.pathname);
let s = null, failed = null, eco = null; // eco — хозяйство (js/economypage.js), появляется вместе с s
const store = () => (cache.get(route.id) ?? cache.set(route.id, {}).get(route.id));

const when = (d) => new Date(d).toLocaleDateString(locale(), { dateStyle: 'long' });
const cellLink = (x, y, text = formatCode(x, y)) => `<a href="${fieldPath(x, y)}">${esc(text)}</a>`;
const levelName = () => t(`settle.level.${s.level || 1}`);
// на щите — место под герб дома (вверху) и под знак поселения (внизу); гербов в игре пока нет, места пустые
const shield = (big = false, shape = s.shield) => { const d = SHIELDS[shape] || SHIELDS.italian, id = `stl-clip-${big ? 'b' : 's'}`;
  return `<svg class="stl-shield${big ? ' big' : ''}" viewBox="0 0 100 120" role="img" aria-label="${esc(t('stl.arms'))}"><title>${esc(t('stl.arms'))}</title>
  <defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>
  <g clip-path="url(#${id})"><rect class="part" x="0" y="0" width="100" height="52"><title>${esc(t('stl.shield.family'))}</title></rect><rect class="part" x="0" y="52" width="100" height="68"><title>${esc(t('stl.shield.sign'))}</title></rect><path class="fess" d="M0 52H100"/></g>
  <path class="rim" d="${d}"/></svg>`; };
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
// страница домена — в Гербовнике, в разделе дома владельца (автор, 26.12.2026); страниц домов пока нет
function crumbs() {
  const arrow = ' <span aria-hidden="true">→</span> ', title = `${esc(levelName())} ${esc(nm(s.name))}`;
  const lead = `<a href="/armorial">${esc(t('nav.armorial'))}</a>${arrow}<a href="${housePath(s.house)}">${esc(t('stl.house', { name: nm(s.house) }))}</a>${arrow}`;
  if (route.view === 'overview') return `<p class="stl-crumbs">${lead}${title}</p>`;
  const tail = route.view === 'edit' ? t('stl.edit.h') : t(`stl.nav.${route.view.split('/')[0]}`);
  return `<p class="stl-crumbs">${lead}<a href="${settlementPath(s.id)}">${title}</a>${arrow}${esc(tail)}</p>`;
}
function header() {
  return `<header class="stl-head">${shield()}<div><h1>${esc(levelName())} ${esc(nm(s.name))}</h1>${s.motto ? `<p class="stl-motto">«${esc(s.motto)}»</p>` : ''}</div></header>`;
}
const row = (label, items) => `<section class="stl-row"><h3>${label}</h3><div class="stl-tiles">${items || '<p class="stl-note">—</p>'}</div></section>`;
const lordTile = () => `<a class="stl-tile" href="${settlementPath(s.id, 'residents')}">${portrait('stl-face')}<b>${esc(nm(s.lord))}</b><small>${t('stl.head')}</small></a>`;
const squareTile = () => `<a class="stl-tile" href="${settlementPath(s.id, 'buildings')}"><span class="stl-swatch stl-pic" aria-hidden="true">${buildingFace(eco.squareCode())}</span><b>${eco.square()}</b><small>1</small></a>`;

// обзор по образцу автора (26.12.2026): щит, тип и название, дата, государство и материк, площадь, население,
// ключевые фигуры; ниже — члены, вассальное дерево, мирные специалисты, постройки и ресурсы. Военных видит только владелец
// (автор, 26.12.2026; войск в игре пока нет, сервер их никому не отдаёт); чужому — только то, чем домен торгует, владельцу — все запасы.
const ECO_ICON = { wheat: '🌾', flour: '🥣', bread: '🍞', meat: '🍖', fish: '🐟', timber: '🪵', stone: '🪨', ore: '⛏', tools: '🔨', nails: '📌' };
const tile = (ico, name, n, href = null) => { const pic = buildingFace(ico), inner = `<span class="stl-swatch ${pic ? 'stl-pic' : 'stl-ico'}" aria-hidden="true">${pic || ECO_ICON[ico] || ''}</span><b title="${esc(name)}">${esc(name)}</b><small>${n}</small>`;
  return href ? `<a class="stl-tile" href="${href}">${inner}</a>` : `<div class="stl-tile">${inner}</div>`; };
const ECO_ORDER = ['market', 'hut', 'yard', 'barn'], kindOf = (code) => code.replace(/\d+$/, '');
function staffRow() {
  const e = eco.ready ? eco.eco : null;
  if (!e) return row(t('stl.staff'), `<p class="stl-note">${eco.ready ? '—' : '…'}</p>`);
  const staff = e.staff || {}, tiles = Object.keys(staff).filter((k) => staff[k] > 0)
    .map((k) => tile(k, t(`stl.job.${k}`), fmt(staff[k]), settlementPath(s.id, 'residents'))).join('');
  return row(t('stl.staff'), tiles);
}
function worksRow() {
  const e = eco.ready ? eco.eco : null, works = e?.works || {};
  const tiles = Object.keys(works).filter((k) => k !== 'market').sort((a, b) => ECO_ORDER.indexOf(kindOf(a)) - ECO_ORDER.indexOf(kindOf(b)) || (a < b ? -1 : 1)).map((k) => tile(kindOf(k), t(`eco.b.${k}`), fmt(works[k][0]), settlementPath(s.id, 'buildings'))).join('');
  return row(t('stl.nav.buildings'), squareTile() + tiles);
}
function goodsRow() {
  const e = eco.ready ? eco.eco : null;
  if (!e) return row(t('stl.trade'), `<p class="stl-note">${eco.ready ? '—' : '…'}</p>`);
  const selling = new Set(e.selling || []), codes = Object.keys(ECO_ICON).filter((k) => !ECO_ORDER.includes(k));
  if (!e.mine) return row(t('stl.trade'), codes.filter((k) => selling.has(k)).map((k) => tile(k, t(`eco.r.${k}`), '')).join(''));
  const tiles = codes.filter((k) => (e.stocks?.[k] ?? 0) >= 1000).map((k) => tile(k, t(`eco.r.${k}`), `${amount(e.stocks[k])}${selling.has(k) ? ` · ${t('stl.onSale')}` : ''}`, settlementPath(s.id, 'resources'))).join('');
  return row(t('stl.nav.resources'), tiles);
}
function vassalTree() {
  return `<section class="stl-card stl-tree"><h3>${t('stl.tree')}</h3><ul><li><b>${esc(levelName())} ${esc(nm(s.name))}</b> <span class="dim">— ${esc(nm(s.lord))}</span></li></ul>
    <p class="dim small">${t('stl.tree.alone')}</p></section>`;
}
function overview() {
  return `<article class="stl-card stl-overview">
    ${shield(true)}<p class="stl-arms dim">${t('stl.arms')}</p>
    <h1>${esc(levelName())} ${esc(nm(s.name))}</h1>
    ${s.motto ? `<p class="stl-motto">«${esc(s.motto)}»</p>` : ''}
    <p class="stl-founded">${t('stl.founded', { date: when(s.founded_at) })}</p>
    <dl class="stl-facts">
      <dt>${t('stl.state')}</dt><dd>${t('stl.state.none')}</dd>
      <dt>${t('continent')}</dt><dd>${t('stl.continent.none')}</dd>
      <dt>${t('stl.area')}</dt><dd>${(() => { const y2 = Math.round(sqYinOf(s.land)); return t('stl.area.value', { n: fmt(y2), yin: plural(y2, 'pl.sqyin'), qing: fmt(qingOf(s.land), 2) }); })()}</dd>
      <dt>${t('stl.population')}</dt><dd>${eco.people() ?? '…'}</dd>
      <dt>${t('stl.people')}</dt><dd>${esc(nm(s.lord))}, ${esc(nm(s.house))}: ${t('stl.head').toLowerCase()}</dd>
    </dl></article>
    <p class="stl-links"><a href="/map?at=${formatCode(s.x, s.y)}">${t('stl.find')}</a>${s.mine ? ` · <a href="${settlementPath(s.id, 'edit')}">${t('stl.edit')}</a>` : ''}</p>
    ${row(t('stl.members'), lordTile())}
    ${vassalTree()}
    ${staffRow()}
    ${s.mine ? row(t('stl.military'), `<p class="stl-note">${t('stl.military.none')}</p>`) : ''}
    ${worksRow()}
    ${goodsRow()}`;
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
  return `<li class="stl-item"><img class="stl-thumb contain" src="${stageUrl(g.species, g.stage, g.dead)}" alt="" loading="lazy"><div>
    <b>${url ? `<a href="${url}">${esc(trl(sp.name))}</a>` : esc(trl(sp.name))}</b> <small>(${esc(stageLabel(g).toLowerCase())})</small>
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
    body = `${eco.ready ? eco.says() : ''}<ul class="stl-list"><li class="stl-item">${buildingLinks(eco.squareCode(), [[s.x, s.y]])}<div>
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
    <fieldset class="stl-shapes"><legend>${t('stl.shield.h')}</legend>${Object.keys(SHIELDS).map((k) => { const open = SHIELD_OPEN.includes(k);
      return `<label${open ? '' : ` class="locked" title="${esc(t('stl.shield.locked'))}"`}><input type="radio" name="shield" value="${k}"${(s.shield || 'italian') === k ? ' checked' : ''}${open ? '' : ' disabled'}><svg viewBox="0 0 100 120" aria-hidden="true"><path d="${SHIELDS[k]}"/></svg><span>${t(`stl.shield.${k}`)}</span>${open ? '' : `<small>🔒 ${t('stl.shield.locked')}</small>`}</label>`; }).join('')}</fieldset>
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
    <figure class="stl-domain"><div id="stl-topo" role="img" aria-label="${esc(t('settle.map', { name: nm(s.name) }))}"></div><figcaption>${esc(t('settle.map', { name: nm(s.name) }))}</figcaption></figure>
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
  c.topo ??= world().then((w) => drawTopo(w.sfc, s, 480));
  c.topo.then(({ canvas }) => { const box = $('stl-topo'); if (box && s) box.replaceChildren(canvas); })
    .catch(() => $('stl-topo')?.closest('figure')?.remove()); // без высот — без миникарты
}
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

// форма щита в правке: щит над выбором сразу её показывает
root.addEventListener('change', (e) => {
  if (e.target.name !== 'shield' || !SHIELDS[e.target.value]) return;
  for (const p of root.querySelectorAll('#stl-edit .stl-shield.big clipPath path, #stl-edit .stl-shield.big .rim')) p.setAttribute('d', SHIELDS[e.target.value]);
});
// правка названия и девиза
root.addEventListener('submit', async (e) => {
  if (e.target.id !== 'stl-edit') return;
  e.preventDefault();
  const btn = e.target.querySelector('button'), err = $('stl-err');
  const name = cleanName($('stl-name').value), motto = $('stl-motto').value.replace(/\s+/g, ' ').trim();
  const shape = e.target.querySelector('input[name="shield"]:checked')?.value || s.shield || 'italian';
  err.textContent = '';
  if (name !== s.name && !(name.length >= 2 && name.length <= NAME_MAX && LATIN_NAME_RE.test(name))) { err.textContent = t('stl.err.bad_name'); return; }
  if (name !== s.name && nameBanned(name)) { err.textContent = t('stl.err.banned_name'); return; }
  if (motto.length > MOTTO_MAX) { err.textContent = t('stl.err.bad_motto'); return; }
  btn.disabled = true; btn.textContent = t('stl.edit.saving');
  try {
    await account.settlements.edit(s.id, name, motto, shape);
    Object.assign(s, { name, motto, shield: shape });
    const c = store(); delete c.topo; // подпись миникарты — с новым названием
    history.pushState(null, '', settlementPath(s.id));
    route = parseSettlementPath(location.pathname);
    render();
  } catch (ex) {
    btn.disabled = false; btn.textContent = t('stl.edit.save');
    err.textContent = ['bad_name', 'banned_name', 'bad_motto', 'bad_shield', 'gone'].includes(ex.code) ? t(`stl.err.${ex.code}`) : accountError(ex.code);
  }
});

onLangChange(render, signal);

if (!route) { failed = t('stl.notFound'); render(); return; }
render();
world().catch(() => {}); // данные карты — заранее, пока идёт ответ сервера
// поселение, его хозяйство и правила спрашиваются сразу, а не друг за другом
const first = account.economy.get(route.id);
for (const p of [first, account.economy.catalog()]) p.catch(() => { /* разбирает js/economypage.js */ });
try {
  s = await account.settlements.get(route.id);
  if (!s) failed = t('stl.notFound');
  else eco = economyPage({ s, root, signal, first, render: () => { if (route.view !== 'edit') render(); } });
} catch (ex) {
  failed = ex.code === 'signed_out' ? accountError(ex.code) : t('settle.offline');
}
if (signal?.aborted) return;
render();
}
