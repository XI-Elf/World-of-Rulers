// Миниатюра лорда справа (на ней — число непрочитанных писем) в верхней полосе и её меню: страница лорда (рядом — роза ветров: к лорду на карте), управление юнитом, настройки аккаунта, «Выйти».
// Только для вошедшего игрока. Подключает js/sitenav.js на всех страницах.
import { account } from './account.js';
import { miniatureOf } from './lordface.js';
import { t, onLangChange } from './i18n.js';
import { selectPawn } from './pawns.js';
import { navigate } from './router.js';
import './unitstrings.js';
import './mailstrings.js';
import { hasUnseen } from './news.js';
import { nm } from './translit.js';

// роза ветров в меню лорда: сразу к лорду на карте (/map?lord, js/app.js); рисуется кодом
const ROSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".55"/>'
  + '<path d="M12 2.5l2 7.5 7.5 2-7.5 2-2 7.5-2-7.5-7.5-2 7.5-2z" fill="currentColor"/><path d="M12 2.5l2 7.5h-4z" fill="#c9543f"/></svg>';
const NAMES = 'wor.namesok'; // этот игрок уже исправил имена: не спрашивать на каждой странице
// без исправленных имён открыты главная (вход, регистрация, форма переименования) и страницы для чтения
const OPEN = /^\/(?:$|register|forgot|encyclopedia|section|forum|rating|armorial)/;
const CACHE = 'wor.lord'; // лорд прошлой страницы: миниатюра видна сразу, без мигания
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const read = () => { try { const c = JSON.parse(sessionStorage.getItem(CACHE)); return c?.user === account.user?.id ? c.lord : null; } catch { return null; } };
const write = (lord) => { try { if (lord) sessionStorage.setItem(CACHE, JSON.stringify({ user: account.user?.id, lord })); else sessionStorage.removeItem(CACHE); } catch { /* без хранилища */ } };

/** «Выйти»: забыть лорда и выбор, закончить сессию, начальная страница. */
export async function leave() {
  document.body.dataset.leaving = '';
  write(null); selectPawn(null);
  await account.signOut();
  location.assign('/');
}

/** Миниатюра и меню в полосе вкладок nav и в узкой полосе телефона (.topbar), которая у каждого раздела своя. */
export function mountUserMenu(nav) {
  let lord = read(), boxes = [], unread = 0, portraits = 0;
  const close = (b) => { b.pop.hidden = true; b.btn.setAttribute('aria-expanded', 'false'); };
  const make = (bar) => {
    const box = document.createElement('div');
    box.className = 'um';
    box.innerHTML = '<button type="button" class="um-btn" aria-haspopup="true" aria-expanded="false"></button><div class="um-pop" hidden></div>';
    bar.append(box);
    const b = { box, btn: box.firstChild, pop: box.lastChild };
    b.btn.addEventListener('click', () => { b.pop.hidden = !b.pop.hidden; b.btn.setAttribute('aria-expanded', String(!b.pop.hidden)); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !b.pop.hidden) { close(b); b.btn.focus(); } });
    b.pop.addEventListener('click', (e) => { if (e.target.closest('.um-go')) close(b); const out = e.target.closest('[data-out]'); if (out) { out.disabled = true; leave(); } });
    return b;
  };
  const draw = () => {
    for (const { btn, pop } of boxes) {
      btn.innerHTML = miniatureOf(lord ?? {}) + (unread ? `<span class="um-dot">${unread > 99 ? '99+' : unread}</span>` : '');
      btn.setAttribute('aria-label', (lord ? t('um.open', { name: nm(lord.name) }) : t('um.title')) + (unread ? `. ${t('mail.unread', { n: unread })}` : ''));
      btn.title = lord ? nm(lord.name) : t('um.title');
      pop.innerHTML = `${lord ? `<div class="um-head"><a class="um-lord" href="/lord"><b>${esc(nm(lord.name))}</b><span>${esc(t('unit.house', { house: nm(lord.house) }))}</span></a>
        <a class="um-go" data-players href="/map?lord" data-tip aria-label="${esc(t('um.toLord'))}">${ROSE}</a></div>
        <a href="/lord/unit">${t('unit.manage')}</a>
        <a href="/mail">${unread ? t('mail.menu.n', { n: unread }) : t('mail.menu')}</a>
        ${portraits > 1 ? `<a href="/lord#portraits">${t('portrait.change')}</a>` : ''}` : ''}
        <a href="/news">${t('nav.news')}${hasUnseen() ? ` <span class="um-new">${t('news.new')}</span>` : ''}</a>
        <a href="/account">${t('acct.h')}</a><button type="button" data-out>${t('um.out')}</button>`;
    }
  };
  let asked = null; // для какого игрока лорд уже запрошен
  function place() { // после загрузки, входа, выхода и каждого перехода между разделами
    const bars = account.session ? [nav, ...document.querySelectorAll('.topbar')] : [];
    for (const b of boxes) if (!bars.includes(b.box.parentElement)) b.box.remove();
    boxes = boxes.filter((b) => b.box.isConnected);
    for (const b of boxes) close(b);
    for (const bar of bars) if (!boxes.some((b) => b.box.parentElement === bar)) boxes.push(make(bar));
    if (account.session && asked !== account.user?.id) ask();
    draw();
    guard();
  }
  /** Пока имена лорда, дома или поселений не исправлены, игра закрыта: с игровых страниц — на главную, к форме
   *  «Переименуйте латиницей». Сервер всё равно не примет игровых действий (миграция 0020); здесь только путь. */
  function guard() {
    if (!account.session || OPEN.test(location.pathname)) return;
    const user = account.user?.id;
    try { if (sessionStorage.getItem(NAMES) === user) return; } catch { /* без хранилища — спросим */ }
    account.namesFine().then((ok) => {
      if (ok) { try { sessionStorage.setItem(NAMES, user); } catch { /* без хранилища */ } return; }
      if (!OPEN.test(location.pathname)) navigate('/');
    }, () => { /* сервер недоступен: решит сервер при действии */ });
  }
  function ask() {
    asked = account.user?.id; lord = read();
    account.myCharacters().then((list) => {
      const c = list[0];
      lord = c ? { name: c.name, house: c.house, sex: c.sex, look: c.look } : null;
      write(lord); draw();
    }).catch(() => { asked = null; /* сервер недоступен: остаётся прежняя миниатюра или силуэт, спросим при переходе */ });
    account.portraits.list().then((l) => { portraits = l.length; draw(); }, () => {});
    mail();
  }
  /** Число непрочитанных писем: при входе, переходах, прочтении письма и раз в минуту. */
  function mail() {
    if (!account.session) { unread = 0; return; }
    account.mail.unread().then((n) => { if (n !== unread) { unread = n; draw(); } }, () => {});
  }
  setInterval(() => { if (document.visibilityState !== 'hidden') mail(); }, 60_000);
  addEventListener('wor:mail', mail);
  addEventListener('wor:news', draw); // «Что нового» прочитано
  place();
  document.addEventListener('click', (e) => { for (const b of boxes) if (!b.box.contains(e.target)) close(b); });
  addEventListener('wor:navigate', () => { place(); mail(); });
  addEventListener('wor:lord', ask); // лорда переименовали
  account.onChange((s) => { if (!s) asked = null; place(); });
  onLangChange(draw);
}
