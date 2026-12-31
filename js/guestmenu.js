// Меню разделов для гостя в узкой полосе телефона (.topbar): рейтинг, гербовник, «Что нового».
// На компьютере гость видит эти разделы вкладками полосы js/sitenav.js; на телефоне в узкой полосе места хватает
// только для форума и энциклопедии, поэтому остальные разделы — в меню по кнопке справа, там, где у вошедшего
// игрока миниатюра лорда (js/usermenu.js). У вошедшего игрока этого меню нет.
// Подключает js/sitenav.js на всех страницах.
import { TABS, activeTab, signedInNow } from './navstrings.js';
import { t, onLangChange } from './i18n.js';
import { hasUnseen } from './news.js';
import { account } from './account.js';

/** Разделы меню гостя: те, которых нет кнопками в узкой полосе. */
export const GUEST_MENU = ['rating', 'armorial', 'news'];
const hrefOf = (key) => TABS.find((x) => x.key === key).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BARS = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';

export function mountGuestMenu() {
  let boxes = [];
  const close = (b) => { b.pop.hidden = true; b.btn.setAttribute('aria-expanded', 'false'); };
  const make = (bar) => {
    const box = document.createElement('div');
    box.className = 'um gm';
    box.innerHTML = '<button type="button" class="tb-btn gm-btn" aria-haspopup="true" aria-expanded="false"></button><div class="um-pop" hidden></div>';
    bar.append(box);
    const b = { box, btn: box.firstChild, pop: box.lastChild };
    b.btn.addEventListener('click', () => { b.pop.hidden = !b.pop.hidden; b.btn.setAttribute('aria-expanded', String(!b.pop.hidden)); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !b.pop.hidden) { close(b); b.btn.focus(); } });
    b.pop.addEventListener('click', (e) => { if (e.target.closest('a')) close(b); });
    return b;
  };
  const draw = () => {
    const fresh = hasUnseen(), here = activeTab(location.pathname);
    for (const { btn, pop } of boxes) {
      btn.innerHTML = BARS + (fresh ? '<span class="gm-dot" aria-hidden="true"></span>' : '');
      btn.setAttribute('aria-label', fresh ? `${t('nav.aria')}. ${t('news.new')}` : t('nav.aria'));
      btn.classList.toggle('gm-here', GUEST_MENU.includes(here));
      pop.innerHTML = GUEST_MENU.map((key) => `<a href="${hrefOf(key)}"${key === here ? ' aria-current="page"' : ''}>${esc(t(`nav.${key}`))}${key === 'news' && fresh ? ` <span class="um-new">${esc(t('news.new'))}</span>` : ''}</a>`).join('');
    }
  };
  /** После загрузки, входа, выхода и каждого перехода (у каждого раздела своя узкая полоса). */
  function place() {
    const bars = signedInNow() ? [] : [...document.querySelectorAll('.topbar')];
    for (const b of boxes) if (!bars.includes(b.box.parentElement)) b.box.remove();
    boxes = boxes.filter((b) => b.box.isConnected);
    for (const b of boxes) close(b);
    for (const bar of bars) if (!boxes.some((b) => b.box.parentElement === bar)) boxes.push(make(bar));
    draw();
  }
  place();
  document.addEventListener('click', (e) => { for (const b of boxes) if (!b.box.contains(e.target)) close(b); });
  addEventListener('wor:navigate', place);
  addEventListener('wor:news', draw);
  addEventListener('storage', (e) => { if (e.key === 'wor.session') place(); else if (e.key === 'wor.news.seen') draw(); });
  onLangChange(draw);
  account.onChange(() => place());
}
