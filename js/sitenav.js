// Полоса вкладок для компьютера (шире 760 px): название игры, вкладки разделов подписями посередине
// (открытая — с золотой чертой; вид — по образцу автора от 31.12.2026, theme.css, docs/look.md),
// слева от вкладок — поиск по игре (лупа, js/searchbox.js), справа дата и время. На телефоне она
// скрыта стилями (sitenav.css) — там остаётся прежняя узкая полоса кнопок.
// Подключается отдельным <script type="module"> перед скриптом страницы (название «World of Rulers» — ссылка на начальную страницу,
// выбора языка на нём больше нет).
import { barTabs, activeTab, signedInNow } from './navstrings.js';
import { hasUnseen } from './news.js';

// Гость не видит ссылок, ведущих туда, куда ему нельзя (карта, клетки): элементы с data-players скрыты (sitenav.css).
document.documentElement.classList.toggle('wor-guest', !signedInNow());
import { t, getLang, locale, onLangChange } from './i18n.js';
import { mountUserMenu } from './usermenu.js';
import { mountGuestMenu } from './guestmenu.js';
import { boxHtml, mountSearchBox, mountPhoneSearch } from './searchbox.js';

/** Вкладки, которые видит этот посетитель (here — открытая). */
const tabsHtml = (here) => barTabs().map(({ key, href }) => `<a class="sn-tab" href="${href}"${key === here ? ' aria-current="page"' : ''}><span data-i18n="nav.${key}">${t(`nav.${key}`)}</span></a>`).join('');
/** Точка на вкладке «Что нового», пока есть изменения, которых игрок не видел (js/news.js). */
function markNews(nav) {
  const a = nav.querySelector('.sn-tab[href="/news"]');
  if (!a) return;
  const fresh = hasUnseen();
  a.classList.toggle('sn-new', fresh);
  if (fresh) a.setAttribute('aria-label', `${t('nav.news')}. ${t('news.new')}`); else a.removeAttribute('aria-label');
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
    <div class="sn-search">${boxHtml('sn-search-b')}</div>
    <nav class="sn-tabs" data-i18n-aria-label="nav.aria" aria-label="${t('nav.aria')}">
      ${tabsHtml(here)}
    </nav>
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
mountSearchBox(nav.querySelector('.sn-search')); // лупа слева от вкладок (js/searchbox.js)
mountPhoneSearch(); // и на телефоне — в узкой полосе раздела
// переход в другой раздел без перезагрузки (js/router.js): отметить вкладку раздела; после входа
// или выхода — показать или спрятать вкладки только для игроков (как при загрузке страницы)
addEventListener('wor:navigate', () => {
  document.documentElement.classList.toggle('wor-guest', !signedInNow());
  const here = activeTab(location.pathname), tabs = nav.querySelector('.sn-tabs');
  const want = barTabs().map((x) => x.href).join(), have = [...tabs.querySelectorAll('.sn-tab')].map((a) => a.getAttribute('href')).join();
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
