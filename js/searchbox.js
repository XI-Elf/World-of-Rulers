// Поиск по игре: лупа слева от вкладок — в полосе компьютера (js/sitenav.js) и в узкой полосе телефона (.topbar,
// у каждого раздела своя). Открывает поле и список: сразу — статьи энциклопедии и клетка по коду (js/sitesearch.js),
// чуть позже — темы и записи форума с сервера. Модуль поиска грузится при первом открытии. Описание — docs/search.md.
import { t, onLangChange } from './i18n.js';
import { navigate } from './router.js';
import './searchstrings.js';

const ICON = '<svg class="sn-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5" stroke-width="2.4"/></svg>';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WAIT_MS = 250; // пауза после ввода перед запросом к форуму

/** Разметка коробки поиска; btnClass — класс кнопки в этой полосе. */
export const boxHtml = (btnClass) => `
  <button type="button" class="${btnClass} sn-search-btn" aria-haspopup="dialog" aria-expanded="false" data-tip data-i18n-aria-label="search.title" aria-label="${esc(t('search.title'))}">${ICON}</button>
  <div class="sn-search-pop" hidden>
    <input type="search" class="sn-search-in" autocomplete="off" spellcheck="false" enterkeyhint="search" data-i18n-placeholder="search.ph" placeholder="${esc(t('search.ph'))}" data-i18n-aria-label="search.title" aria-label="${esc(t('search.title'))}">
    <div class="sn-search-res" role="listbox"></div>
  </div>`;

/** Оживить коробку поиска box (разметка boxHtml). */
export function mountSearchBox(box) {
  const btn = box.querySelector('.sn-search-btn'), pop = box.querySelector('.sn-search-pop');
  const input = pop.querySelector('input'), list = pop.querySelector('.sn-search-res');
  let mod = null, sel = 0, hits = [], timer = 0, seq = 0;
  let forum = { q: '', hits: [], state: 'idle' }; // state: idle | wait | done | error
  const row = (h, i) => `<a class="sn-hit" role="option" href="${esc(h.href)}"${i === sel ? ' aria-selected="true"' : ''}${h.lang ? ` lang="${esc(h.lang)}"` : ''}>`
    + `<b>${esc(h.title)}</b>${h.snip ? `<em>${esc(h.snip)}</em>` : ''}<span>${esc(h.where)}</span></a>`;
  const draw = () => {
    const q = input.value.trim();
    if (!q) { list.innerHTML = `<div class="sn-hint">${esc(t('search.hint'))}</div>`; hits = []; return; }
    const local = mod ? mod.search(q, 8) : [];
    const fromForum = forum.q === q ? forum.hits : [];
    hits = local.concat(fromForum);
    sel = Math.min(sel, Math.max(0, hits.length - 1));
    const waiting = q.length >= 2 && (forum.q !== q || forum.state === 'wait');
    const tail = waiting ? `<div class="sn-hint">${esc(t('search.forumWait'))}</div>`
      : forum.q === q && forum.state === 'error' ? `<div class="sn-hint">${esc(t('search.forumError'))}</div>` : '';
    list.innerHTML = hits.length ? hits.map(row).join('') + tail : (tail || `<div class="sn-hint">${esc(t('search.none'))}</div>`);
  };
  const askForum = () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2 || !mod) return;
    if (forum.q === q && forum.state !== 'error') return;
    const my = ++seq;
    timer = setTimeout(async () => {
      forum = { q, hits: [], state: 'wait' };
      const r = await mod.searchForum(q);
      if (my !== seq) return; // пока ждали ответа, запрос уже другой
      forum = { q, hits: r.hits, state: r.error ? 'error' : 'done' };
      draw();
    }, WAIT_MS);
  };
  const open = async () => {
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); box.classList.add('sn-open');
    input.focus(); draw();
    if (!mod) { mod = await import('./sitesearch.js'); draw(); mod.onReady?.(draw); askForum(); }
  };
  const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); box.classList.remove('sn-open'); };
  const go = (href) => { close(); navigate(href); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (pop.hidden) open(); else close(); });
  input.addEventListener('input', () => { sel = 0; draw(); askForum(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (hits.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; draw(); }
    } else if (e.key === 'Enter' && hits[sel]) {
      e.preventDefault(); go(hits[sel].href);
    } else if (e.key === 'Escape') { close(); btn.focus(); }
  });
  list.addEventListener('click', (e) => {
    const a = e.target.closest('a.sn-hit');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); go(a.getAttribute('href'));
  });
  document.addEventListener('click', (e) => { if (!pop.hidden && !box.contains(e.target)) close(); });
  addEventListener('wor:navigate', close);
  onLangChange(() => { if (!pop.hidden) { forum = { q: '', hits: [], state: 'idle' }; draw(); mod?.onReady?.(draw); askForum(); } });
  return { open, close };
}

/** Телефон: лупа в каждой узкой полосе (.topbar) перед кнопками разделов, после загрузки и каждого перехода. */
export function mountPhoneSearch() {
  const place = () => {
    for (const bar of document.querySelectorAll('.topbar')) {
      if (bar.querySelector('.tb-search')) continue;
      const box = document.createElement('div');
      box.className = 'tb-search';
      box.innerHTML = boxHtml('tb-btn');
      const first = bar.querySelector('.tb-btn:not(.tb-back)');
      if (first) bar.insertBefore(box, first); else bar.append(box);
      mountSearchBox(box);
    }
  };
  place();
  addEventListener('wor:navigate', place);
}
