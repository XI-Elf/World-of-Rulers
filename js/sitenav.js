// Полоса вкладок для компьютера (шире 760 px): название игры, вкладки разделов значками
// без подписей (карта, форум, энциклопедия, рейтинг, гербовник; название — в подсказке
// при наведении мыши или долгом нажатии пальцем, mountTips), поиск (лупа), дата и время. На телефоне она
// скрыта стилями (sitenav.css) — там остаётся прежняя узкая полоса кнопок.
// Подключается отдельным <script type="module"> перед скриптом страницы (название «World of Rulers» — ссылка на начальную страницу,
// выбора языка на нём больше нет).
import { visibleTabs, activeTab, signedInNow } from './navstrings.js';
import { hasUnseen } from './news.js';

// Гость не видит ссылок, ведущих туда, куда ему нельзя (карта, клетки): элементы с data-players скрыты (sitenav.css).
document.documentElement.classList.toggle('wor-guest', !signedInNow());
import { t, getLang, locale, onLangChange } from './i18n.js';
import { mountUserMenu } from './usermenu.js';
import { mountGuestMenu } from './guestmenu.js';
import { navigate } from './router.js';

const ICON = {
  map: '<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/><path d="M12 6.5l1.2 4.3L17.5 12l-4.3 1.2L12 17.5l-1.2-4.3L6.5 12l4.3-1.2z" fill="currentColor" stroke="none" opacity=".55"/>',
  forum: '<path d="M4 5h16v10H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  encyclopedia: '<path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z"/><path d="M12 6v14"/>',
  rating: '<path d="M8 20c-3.5-2-5.5-5.5-5-10M16 20c3.5-2 5.5-5.5 5-10"/><path d="M4.2 14.5c1.4-.2 2.4.3 3 1.3M3.1 10.8c1.4.2 2.2 1 2.4 2.2M5.6 17.6c1.2-.6 2.3-.5 3.1.3M19.8 14.5c-1.4-.2-2.4.3-3 1.3M20.9 10.8c-1.4.2-2.2 1-2.4 2.2M18.4 17.6c-1.2-.6-2.3-.5-3.1.3"/><path d="M12 5.5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z"/>',
  armorial: '<path d="M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6z"/>',
  news: '<path d="M7 4h10.5A1.5 1.5 0 0119 5.5V18a2 2 0 01-2 2H7"/><path d="M7 4a2 2 0 00-2 2v1.5h4V6a2 2 0 00-2-2zM7 20a2 2 0 01-2-2v-1.5h4V18a2 2 0 01-2 2z"/><path d="M11 9h5M11 12h5M11 15h3"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5" stroke-width="2.4"/>',
};
const svg = (key) => `<svg class="sn-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${ICON[key]}</svg>`;

/** Вкладки, которые видит этот посетитель (here — открытая). */
const tabsHtml = (here) => visibleTabs().map(({ key, href }) => `<a class="sn-tab" href="${href}"${key === here ? ' aria-current="page"' : ''} data-tip data-i18n-aria-label="nav.${key}" aria-label="${t(`nav.${key}`)}">${svg(key)}</a>`).join('');
/** Точка на вкладке «Что нового», пока есть изменения, которых игрок не видел (js/news.js). */
function markNews(nav) {
  const a = nav.querySelector('.sn-tab[href="/news"]');
  if (!a) return;
  const fresh = hasUnseen();
  a.classList.toggle('sn-new', fresh);
  a.setAttribute('aria-label', fresh ? `${t('nav.news')}. ${t('news.new')}` : t('nav.news'));
}

function build() {
  let nav = document.getElementById('sitenav');
  if (!nav) {
    nav = document.createElement('div');
    nav.id = 'sitenav';
    document.body.prepend(nav);
  }
  nav.className = 'sitenav';
  const here = activeTab(location.pathname);
  nav.innerHTML = `
    <span class="sn-brand brand"><a href="/">World of Rulers</a></span>
    <nav class="sn-tabs" data-i18n-aria-label="nav.aria" aria-label="${t('nav.aria')}">
      ${tabsHtml(here)}
    </nav>
    <div class="sn-search">
      <button type="button" class="sn-search-btn" aria-haspopup="dialog" aria-expanded="false" data-tip data-i18n-aria-label="search.title" aria-label="${t('search.title')}">${svg('search')}</button>
      <div class="sn-search-pop" hidden>
        <input type="search" class="sn-search-in" autocomplete="off" spellcheck="false" data-i18n-placeholder="search.ph" placeholder="${t('search.ph')}" data-i18n-aria-label="search.title" aria-label="${t('search.title')}">
        <div class="sn-search-res" role="listbox"></div>
      </div>
    </div>
    <div class="sn-clock" aria-live="off"><span class="sn-date"></span><span class="sn-time"></span></div>`;
  return nav;
}

/** Дата «22 декабря 2026» на языке интерфейса и время «13:22:58». */
function tick(nav) {
  const now = new Date();
  const loc = getLang() === 'en' ? 'en-GB' : locale();
  const dm = now.toLocaleDateString(loc, { day: 'numeric', month: 'long' });
  nav.querySelector('.sn-date').textContent = `${dm} ${now.getFullYear()}`;
  nav.querySelector('.sn-time').textContent = now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

/** Поиск: кнопка-лупа открывает поле и список; модуль поиска грузится при первом открытии. */
function mountSearch(nav) {
  const btn = nav.querySelector('.sn-search-btn'), pop = nav.querySelector('.sn-search-pop');
  const input = pop.querySelector('input'), list = pop.querySelector('.sn-search-res');
  let mod = null, sel = 0, hits = [];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const draw = () => {
    if (!input.value.trim()) { list.innerHTML = `<div class="sn-hint">${esc(t('search.hint'))}</div>`; hits = []; return; }
    hits = mod ? mod.search(input.value) : [];
    sel = Math.min(sel, Math.max(0, hits.length - 1));
    list.innerHTML = hits.length
      ? hits.map((h, i) => `<a class="sn-hit" role="option" href="${h.href}"${i === sel ? ' aria-selected="true"' : ''}><b>${esc(h.title)}</b><span>${esc(h.where)}</span></a>`).join('')
      : `<div class="sn-hint">${esc(t('search.none'))}</div>`;
  };
  const open = async () => {
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
    input.focus(); draw();
    if (!mod) { mod = await import('./sitesearch.js'); draw(); mod.onReady?.(draw); }
  };
  const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (pop.hidden) open(); else close(); });
  input.addEventListener('input', () => { sel = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (hits.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; draw(); }
    } else if (e.key === 'Enter' && hits[sel]) {
      e.preventDefault(); close(); navigate(hits[sel].href);
    } else if (e.key === 'Escape') { close(); btn.focus(); }
  });
  document.addEventListener('click', (e) => { if (!pop.hidden && !nav.querySelector('.sn-search').contains(e.target)) close(); });
  onLangChange(() => { if (!pop.hidden) { draw(); mod?.onReady?.(draw); } });
}

/**
 * Подсказки к значкам: название раздела сразу при наведении мыши или фокусе с клавиатуры,
 * а на сенсорном экране — по долгому нажатию (~0,45 с; переход по ссылке тогда не делается).
 * Работает для значков полосы ([data-tip]), кнопок узкой полосы телефона (.topbar .tb-btn) и розы ветров в меню лорда.
 * Текст — aria-label или title элемента, поэтому он всегда на текущем языке.
 */
function mountTips() {
  const SEL = '.sitenav [data-tip], .topbar .tb-btn, .um-go';
  const tip = document.createElement('div');
  tip.className = 'sn-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
  document.body.append(tip);
  let owner = null, hideTimer = 0, pressTimer = 0, eatClick = false;
  const text = (el) => el.getAttribute('aria-label') || el.getAttribute('title') || '';
  const show = (el) => {
    const s = text(el);
    if (!s) return;
    owner = el; clearTimeout(hideTimer);
    tip.textContent = s; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = `${Math.max(4, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 4))}px`;
    tip.style.top = `${r.bottom + 6}px`;
  };
  const hide = () => { tip.hidden = true; owner = null; };
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest?.(SEL);
    if (el && el !== owner && !el.closest('[aria-expanded="true"]')) show(el);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch' || !owner) return;
    if (!owner.contains(e.relatedTarget)) hide();
  });
  document.addEventListener('focusin', (e) => { const el = e.target.closest?.(SEL); if (el && el.matches(':focus-visible')) show(el); });
  document.addEventListener('focusout', () => hide());
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') { hide(); return; }
    const el = e.target.closest?.(SEL);
    clearTimeout(pressTimer);
    if (!el) return;
    eatClick = false;
    pressTimer = setTimeout(() => { show(el); eatClick = true; }, 450);
  });
  const release = () => {
    clearTimeout(pressTimer);
    if (owner) { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 1500); }
  };
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  // после долгого нажатия палец отпускают — переход по значку не нужен, только подсказка
  document.addEventListener('click', (e) => {
    if (eatClick && e.target.closest?.(SEL)) { e.preventDefault(); e.stopPropagation(); }
    eatClick = false;
  }, true);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest?.(SEL)) e.preventDefault(); });
  addEventListener('scroll', hide, true);
  addEventListener('resize', hide);
}

const nav = build();
mountTips();
mountSearch(nav);
// переход в другой раздел без перезагрузки (js/router.js): отметить вкладку раздела; после входа
// или выхода — показать или спрятать вкладки только для игроков (как при загрузке страницы)
addEventListener('wor:navigate', () => {
  document.documentElement.classList.toggle('wor-guest', !signedInNow());
  const here = activeTab(location.pathname), tabs = nav.querySelector('.sn-tabs');
  const want = visibleTabs().map((x) => x.href).join(), have = [...tabs.querySelectorAll('.sn-tab')].map((a) => a.getAttribute('href')).join();
  if (want !== have) { tabs.innerHTML = tabsHtml(here); markNews(nav); return; }
  for (const a of tabs.querySelectorAll('.sn-tab')) {
    if (activeTab(a.getAttribute('href')) === here) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
});
markNews(nav);
addEventListener('wor:news', () => markNews(nav));
addEventListener('storage', (e) => { if (e.key === 'wor.news.seen') markNews(nav); });
tick(nav);
setTimeout(function loop() { tick(nav); setTimeout(loop, 1000 - (Date.now() % 1000)); }, 1000 - (Date.now() % 1000));
onLangChange(() => { tick(nav); markNews(nav); });
mountUserMenu(nav); // миниатюра лорда справа: на компьютере и на телефоне
mountGuestMenu(); // гость на телефоне: рейтинг, гербовник, «Что нового» — в меню справа (js/guestmenu.js)
