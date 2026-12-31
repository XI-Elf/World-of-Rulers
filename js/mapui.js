// Оформление общей карты по образцу автора (31.12.2026): слева — фильтр слоёв, справа сверху — роза ветров, у выбранного
// гекса — карточка, снизу — подсказки управления. Вид — theme.css, описание — docs/look.md.
import { hexCenter, formatCode, fieldPath } from './coords.js';
import { TERRAIN, weather } from './cellinfo.js';
import { terrainAt } from './terrainat.js';
import { ownerOf } from './settlements.js';
import { builtAt } from './builtarea.js';
import { TREES, tr, stageLabel } from './trees.js';
import { pawnsAt } from './pawns.js';
import { miniatureOf } from './lordface.js';
import { firstSentence } from './enctree.js';
import { RESOURCE_NAMES } from './surface.js';
import { esc } from './common.js';
import { nm } from './translit.js';
import { t, plural, onLangChange } from './i18n.js';
import './economystrings.js';
import './mapuistrings.js';

const g = (body, cls = '', box = 24) => `<svg class="${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const ICO = {
  domains: '<path d="M12 2.500l8.200 4.750v9.500L12 21.500l-8.200-4.750v-9.500z" stroke="#e9b453"/><path d="M9 8v8M9 8.500h6l-1.500 2 1.500 2H9" stroke="#fff3d6"/>',
  buildings: '<path d="M4 20V11l8-6 8 6v9z" stroke="#e8c9a0"/><path d="M10 20v-5h4v5" stroke="#e8c9a0"/>',
  lords: '<path d="M4 18h16M5 15.500L3.500 7.500l5 3.500L12 5l3.500 6 5-3.500-1.500 8z" stroke="#ffd36b"/>',
  forest: '<path d="M12 3l5 7h-3l4 6H6l4-6H7zM12 16v5" stroke="#8fc07a"/>',
  geology: '<path d="M3 19l6-11 4 6 2.500-4L21 19z" stroke="#b9c2cc"/>',
};
const EYE = '<path d="M2.500 12s3.500-6 9.500-6 9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z"/><circle cx="12" cy="12" r="2.600"/><path class="mf-slash" d="M4 20L20 4"/>';
const FUNNEL = '<path d="M4 5h16l-6.200 7.500V19l-3.600-2v-4.500z"/>';
const MOUSE = (part) => `<svg viewBox="0 0 14 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1.500" y="1" width="11" height="16" rx="5.500"/>${part}</svg>`;
const LEFT = '<path d="M7 1.200v6.300H1.700c0-3.800 1.800-6.300 5.300-6.300z" fill="currentColor" stroke="none"/>';
const ray = (a, r, w, o) => `<g transform="rotate(${a} 50 50)"><path d="M50 ${50 - r}L${50 + w} 50H50z" fill="currentColor" fill-opacity="${o}"/><path d="M50 ${50 - r}L${50 - w} 50H50z" fill="#1b130b" fill-opacity=".75"/></g>`;
const ROSE = `<svg viewBox="0 0 100 100" aria-hidden="true" stroke="currentColor" stroke-width=".9" fill="none"><circle cx="50" cy="50" r="32"/><circle cx="50" cy="50" r="28.500" stroke-opacity=".6"/><circle cx="50" cy="50" r="12" stroke-opacity=".6"/>
  ${[45, 135, 225, 315].map((a) => ray(a, 27, 5, 0.75)).join('')}${[0, 90, 180, 270].map((a) => ray(a, 37, 6, 1)).join('')}
  <g fill="currentColor" stroke="none" font-size="10" font-weight="600" text-anchor="middle"><text x="50" y="10">N</text><text x="50" y="98">S</text><text x="94" y="53.500">E</text><text x="6" y="53.500">W</text></g></svg>`;

/** Слои фильтра по порядку; off — скрыт, пока игрок сам не включит. */
export const LAYERS = [{ key: 'domains' }, { key: 'buildings' }, { key: 'lords' }, { key: 'forest' }, { key: 'geology', off: true }];
const KEY = 'wor.map.layers';
/** Видимость слоёв по сохранённому выбору saved (объект или что угодно испорченное). */
export const layerState = (saved) => Object.fromEntries(LAYERS.map(({ key, off }) => [key, typeof saved?.[key] === 'boolean' ? saved[key] : !off]));
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

/** Где встать карточке w×h у точки (x, y) на карте W×H: справа от неё, не помещается — слева, и целиком на карте. */
export function cardPlace(x, y, w, h, W, H, gap = 38, pad = 12) {
  const right = x + gap, left = right + w <= W - pad ? right : x - gap - w;
  const fit = (v, size, full) => Math.round(Math.max(pad, Math.min(v, full - size - pad)));
  return { left: fit(left, w, W), top: fit(y - 60, h, H) };
}

/**
 * Собирает оформление карты. view — MapView, world — данные мира, open(path) — открыть страницу, toLord() — к своему лорду,
 * settlements() — домены, back() — отменить выбор пешки (true, если было что отменять), isShown() — карта на экране.
 */
export function mountMapUi({ view, world, open, toLord, settlements, back, isShown }) {
  const main = view.canvas.parentElement;
  const add = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; main.append(e); return e; };
  add('div', 'mapui-shade').setAttribute('aria-hidden', 'true');
  const mark = add('div', 'mapui-mark'), filter = add('div', 'mapui-filter'), rose = add('button', 'mapui-rose', ROSE), hints = add('div', 'mapui-hints'), card = add('div', 'mapui-card');
  mark.hidden = card.hidden = true;
  filter.id = 'map-filter'; rose.type = 'button';
  card.setAttribute('role', 'dialog');
  rose.addEventListener('click', () => { close(); toLord(); });

  // ---------- фильтр ----------
  const on = layerState(load());
  const apply = (key) => { if (key === 'geology') { if (view.showGeology !== on.geology) view.setGeology(on.geology); } else view.setHidden(key, !on[key]); };
  for (const { key } of LAYERS) apply(key);
  const funnel = document.createElement('button');
  funnel.type = 'button'; funnel.className = 'mapui-funnel'; funnel.innerHTML = g(FUNNEL);
  funnel.setAttribute('aria-controls', filter.id);
  main.querySelector('.zoom').append(funnel);
  const unfold = (yes) => { filter.classList.toggle('open', yes); funnel.setAttribute('aria-expanded', String(yes)); };
  unfold(false);
  funnel.addEventListener('click', () => unfold(!filter.classList.contains('open')));
  view.canvas.addEventListener('pointerdown', () => unfold(false));
  filter.addEventListener('click', (e) => {
    const key = e.target.closest('[data-layer]')?.dataset.layer;
    if (!key) return;
    on[key] = !on[key];
    e.target.closest('[data-layer]').setAttribute('aria-pressed', String(on[key]));
    apply(key);
    try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* без хранилища: до перезагрузки */ }
  });

  // ---------- карточка гекса ----------
  let at = null, raf = 0, seen = '';
  const codeOf = (f) => { try { return formatCode(f.x, f.y); } catch { return ''; } };
  const line = (ico, text, small = '') => `<p class="mc-line">${ico}<span>${text}${small ? ` <small>${small}</small>` : ''}</span></p>`;
  function html({ x, y }) {
    const list = settlements(), { terrain, a } = terrainAt({ ...world, settlements: list }, x, y);
    const parts = [], dom = ownerOf(list, x, y), b = builtAt(x, y), who = pawnsAt(x, y);
    const sub = [codeOf({ x, y })];
    if (a?.elevation) sub.push(a.elevation[1] == null ? t('elev.from', { a: a.elevation[0] }) : t('elev.range', { a: a.elevation[0], b: a.elevation[1] }));
    const ter = TERRAIN[terrain];
    parts.push(`<h2 id="mc-h">${ter ? esc(ter.name) : t('kind.outside')}</h2><p class="mc-sub">${sub.join(' · ')}</p>${ter ? `<p class="mc-text">${firstSentence(ter.text, ter.name)}</p>` : ''}`);
    if (dom) parts.push(`<section><h3>${t('mu.domain')}</h3>${line(g(ICO.domains), `<a href="/settlement/${dom.id}">${esc(nm(dom.name))}</a>`, esc(t('mu.house', { house: nm(dom.house) })))}</section>`);
    const here = [];
    if (b) here.push(line(g(ICO.buildings), esc(t(`eco.b.${b.type}`)), b.site ? t('mu.site') : ''));
    if (a?.tree && !b) { const n = a.tree.count; here.push(line(g(ICO.forest), esc(tr(TREES[a.tree.species].name)), `${stageLabel(a.tree).toLowerCase()}, ${n} ${plural(n, 'pl.tree')}`)); }
    for (const d of a?.deposits ?? []) here.push(line(g(ICO.geology), d.resources.map((r) => esc(RESOURCE_NAMES[r])).join(', ')));
    if (who.length) here.push(`<p class="mc-line mc-who">${who.map((p) => `<span>${miniatureOf(p)}${esc(nm(p.name))}</span>`).join('')}</p>`);
    if (here.length) parts.push(`<section><h3>${t('mu.here')}</h3>${here.join('')}</section>`);
    if (ter) { const w = weather(x, y, new Date(), a, terrain); parts.push(`<section><h3>${t('mu.weather')}</h3>${line(`<span aria-hidden="true">${w.icon}</span>`, w.name, `${w.temp > 0 ? '+' : ''}${w.temp} °C`)}</section>`); }
    return `<button type="button" class="mc-x" aria-label="${t('mu.close')}" title="${t('mu.close')}">×</button>${parts.join('')}
      ${ter ? `<div class="mc-foot"><a class="mc-open" href="${fieldPath(x, y)}">${t('mu.open')} <kbd class="mapui-key">Enter</kbd></a></div>` : ''}`;
  }
  /** Отметка и карточка стоят у своего гекса, пока карту двигают; гекс ушёл с экрана — карточка закрывается. */
  function follow() {
    raf = 0;
    if (!at) return;
    const c = view.cam, key = `${c.x},${c.y},${c.s},${view.W},${view.H},${card.offsetHeight}`;
    if (key !== seen) {
      seen = key;
      const h = hexCenter(at.x, at.y), [sx, sy] = view.toScreen(h.X, h.Y);
      if (sx < 0 || sy < 0 || sx > view.W || sy > view.H) { close(); return; }
      const size = Math.max(46, Math.min(c.s * 1.25, 190));
      mark.style.cssText = `transform:translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px);width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px`;
      const p = cardPlace(sx, sy, card.offsetWidth, card.offsetHeight, view.W, view.H, size / 2 + 14);
      card.style.left = `${p.left}px`; card.style.top = `${p.top}px`;
    }
    raf = requestAnimationFrame(follow);
  }
  function close() {
    if (!at) return;
    at = null; cancelAnimationFrame(raf); raf = 0;
    mark.hidden = card.hidden = true;
    main.classList.remove('mapui-carded');
    drawHints();
  }
  function pick(f) {
    if (!codeOf(f)) return; // за краем карты
    if (at && at.x === f.x && at.y === f.y) { open(fieldPath(f.x, f.y)); return; }
    at = { x: f.x, y: f.y }; seen = '';
    card.innerHTML = html(at); card.scrollTop = 0;
    mark.hidden = card.hidden = false;
    main.classList.add('mapui-carded');
    // на телефоне карточка лежит снизу: гекс под ней — поднять карту, чтобы он был виден
    const h = hexCenter(f.x, f.y), sy = view.toScreen(h.X, h.Y)[1], top = card.offsetTop;
    if (matchMedia('(max-width:760px)').matches && sy > top - 40) view.flyTo(view.cam.x, view.cam.y - (sy - top * 0.6) / view.cam.s, view.cam.s);
    drawHints();
    if (!raf) raf = requestAnimationFrame(follow);
  }
  card.addEventListener('click', (e) => { if (e.target.closest('.mc-x')) close(); });

  // ---------- подсказки снизу и клавиши ----------
  function drawHints() {
    const item = (key, ico) => `<span>${t(key)} <kbd class="mapui-key">${ico}</kbd></span>`;
    hints.innerHTML = item('mu.move', MOUSE(`${LEFT}<path d="M7 9.500v5M5.300 13L7 14.700 8.700 13"/>`)) + item('mu.zoom', MOUSE('<path d="M7 4v4" stroke-width="2.200"/>')) + item('mu.select', MOUSE(LEFT)) + (at ? item('mu.back', 'Esc') : '');
  }
  addEventListener('keydown', (e) => {
    if (!isShown() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable], .sitenav, .topbar, .fs-letter-wrap')) return;
    if (e.key === 'Escape') { if (at) close(); else back(); } else if (e.key === 'Enter' && at && !e.target.closest?.('a, button')) open(fieldPath(at.x, at.y));
  });
  function draw() {
    filter.innerHTML = `<h2>${t('mu.filter')}</h2>${LAYERS.map(({ key }) => `<button type="button" data-layer="${key}" aria-pressed="${on[key]}">${g(ICO[key], 'mf-ico')}<span>${t(`mu.${key}`)}</span>${g(EYE, 'mf-eye')}</button>`).join('')}`;
    for (const [el, key] of [[rose, 'mu.rose'], [funnel, 'mu.filter']]) { el.title = t(key); el.setAttribute('aria-label', t(key)); }
    card.setAttribute('aria-label', t('mu.card'));
    if (at) card.innerHTML = html(at);
    drawHints();
  }
  draw();
  onLangChange(draw);
  return { pick, close };
}
