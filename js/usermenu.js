// Миниатюра лорда справа (на ней — число непрочитанных писем) в верхней полосе и её меню: страница лорда (рядом — роза ветров: к лорду на карте), управление юнитом, настройки аккаунта, «Выйти».
// Только для вошедшего игрока. Подключает js/sitenav.js на всех страницах.
import { account } from './account.js';
import { miniatureOf } from './lordface.js';
import { t, onLangChange } from './i18n.js';
import { selectPawn, selectedPawn, onSelect, reload as reloadPawns } from './pawns.js';
import { mySettlements } from './mydomains.js';
import './accountstrings.js'; // acc.err.* для смены имени
import { formatCode } from './coords.js';
import { fmt } from './common.js';
import { plural } from './i18n.js';
import { cleanName, latinNameOk } from './namerule.js';
import './tokensstrings.js';
import { navigate } from './router.js';
import './unitstrings.js';
import './mailstrings.js';
import { hasUnseen } from './news.js';
import { nm } from './translit.js';

// значки меню лорда по образцу автора (02.01.2027), рисуются кодом: место на карте, карандаш, квадрат выбора
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5c0 4.6 6.5 12.5 6.5 12.5s6.5-7.9 6.5-12.5A6.5 6.5 0 0 0 12 2.5z" fill="currentColor"/><circle cx="12" cy="9" r="2.4" fill="#2b2824"/></svg>';
const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L16.6 4a1.6 1.6 0 0 1 2.3 0l1.1 1.1a1.6 1.6 0 0 1 0 2.3L8.6 18.8z" fill="currentColor"/><path d="M4 20l4.6-1.2-3.4-3.4z" fill="#2b2824" opacity=".55"/></svg>';
const BOX = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>${on ? '<path d="M7.5 12.5l3 3 6-7" fill="none" stroke="#6fb0ff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
// адрес страницы поселения, как settlementPath в js/settlement.js (тот модуль тяжёлый, здесь не нужен целиком)
const settlementPath = (id, view = '') => `/settlement/${id}${view ? `/${view}` : ''}`;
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
  let lord = read(), boxes = [], unread = 0, portraits = 0, towns = [], balance = null, editing = false, editMsg = '';
  const close = (b) => { b.pop.hidden = true; b.btn.setAttribute('aria-expanded', 'false'); };
  const make = (bar) => {
    const box = document.createElement('div');
    box.className = 'um';
    box.innerHTML = '<button type="button" class="um-btn" aria-haspopup="true" aria-expanded="false"></button><div class="um-pop" hidden></div>';
    bar.append(box);
    const b = { box, btn: box.firstChild, pop: box.lastChild };
    b.btn.addEventListener('click', () => { b.pop.hidden = !b.pop.hidden; b.btn.setAttribute('aria-expanded', String(!b.pop.hidden)); if (!b.pop.hidden) extras(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !b.pop.hidden) { close(b); b.btn.focus(); } });
    b.pop.addEventListener('click', (e) => {
      if (e.target.closest('.um-go')) close(b);
      const out = e.target.closest('[data-out]'); if (out) { out.disabled = true; leave(); return; }
      if (e.target.closest('[data-pick]') && lord?.id) { selectPawn(selectedPawn() === lord.id ? null : lord.id); return; } // выбрать для перемещения
      if (e.target.closest('[data-rename]')) { editing = !editing; editMsg = ''; draw(); b.pop.querySelector('#um-name')?.focus(); return; }
      if (e.target.closest('[data-cancel]')) { editing = false; editMsg = ''; draw(); }
    });
    b.pop.addEventListener('submit', async (e) => { // новое имя лорда
      e.preventDefault();
      const name = cleanName(e.target.elements.name.value);
      if (!latinNameOk(name)) { editMsg = t('acc.err.bad_char_name'); draw(); return; }
      e.target.querySelector('button[type=submit]').disabled = true;
      try { await account.setLordName(name); editing = false; editMsg = ''; dispatchEvent(new Event('wor:lord')); reloadPawns().catch(() => {}); }
      catch (err) { editMsg = t(`acc.err.${err.code}`) !== `acc.err.${err.code}` ? t(`acc.err.${err.code}`) : t('um.name.fail'); draw(); }
    });
    return b;
  };
  const draw = () => {
    for (const { btn, pop } of boxes) {
      btn.innerHTML = miniatureOf(lord ?? {}) + (unread ? `<span class="um-dot">${unread > 99 ? '99+' : unread}</span>` : '');
      btn.setAttribute('aria-label', (lord ? t('um.open', { name: nm(lord.name) }) : t('um.title')) + (unread ? `. ${t('mail.unread', { n: unread })}` : ''));
      btn.title = lord ? nm(lord.name) : t('um.title');
      const picked = lord?.id && selectedPawn() === lord.id;
      const full = lord ? `${nm(lord.name)} ${nm(lord.house)}` : '';
      pop.innerHTML = `${lord ? `<div class="um-row um-head"><a class="um-lord" href="/lord"><b>${esc(full)}</b></a>
          ${lord.id ? `<button type="button" class="um-ico" data-pick aria-pressed="${!!picked}" title="${esc(t('um.pick', { name: nm(lord.name) }))}" aria-label="${esc(t('um.pick', { name: nm(lord.name) }))}">${BOX(picked)}</button>` : ''}
          <button type="button" class="um-ico" data-rename aria-expanded="${editing}" title="${esc(t('um.rename'))}" aria-label="${esc(t('um.rename'))}">${PEN}</button>
          <a class="um-ico um-go" data-players href="/map?lord" title="${esc(t('um.toLord'))}" aria-label="${esc(t('um.toLord'))}">${PIN}</a></div>
        ${editing ? `<form class="um-edit"><label for="um-name">${t('um.name.label')}</label><input id="um-name" name="name" maxlength="40" autocomplete="off" value="${esc(lord.name)}">
          <span class="um-edit-btns"><button type="submit">${t('um.name.save')}</button><button type="button" data-cancel>${t('um.name.cancel')}</button></span>${editMsg ? `<p class="um-err" role="alert">${esc(editMsg)}</p>` : ''}</form>` : ''}
        ${towns.map((s) => `<div class="um-row"><a class="um-town" href="${settlementPath(s.id)}">${t('um.town', { name: esc(nm(s.name)) })}</a>
          <a class="um-ico" href="${settlementPath(s.id, 'edit')}" title="${esc(t('um.town.rename'))}" aria-label="${esc(t('um.town.rename'))}">${PEN}</a>
          <a class="um-ico um-go" data-players href="/map?at=${formatCode(s.x, s.y)}" title="${esc(t('um.town.show'))}" aria-label="${esc(t('um.town.show'))}">${PIN}</a></div>`).join('')}
        ${balance != null ? `<div class="um-tok"><span class="um-coin" aria-hidden="true"></span>${fmt(balance)} ${plural(balance, 'pl.token')}</div>` : ''}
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
      lord = c ? { id: c.id, name: c.name, house: c.house, sex: c.sex, look: c.look } : null;
      write(lord); draw();
    }).catch(() => { asked = null; /* сервер недоступен: остаётся прежняя миниатюра или силуэт, спросим при переходе */ });
    account.portraits.list().then((l) => { portraits = l.length; draw(); }, () => {});
    extras();
    mail();
  }
  /** Поселения и жетоны для меню: при входе и при каждом открытии меню (могли основать поселение или потратить жетоны). */
  function extras() {
    if (!account.session) return;
    account.settlements.map().then((m) => { towns = mySettlements(m.settlements); draw(); }, () => {});
    account.tokens.me().then((w) => { balance = Number(w?.balance ?? 0); draw(); }, () => {});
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
  // касание вне меню закрывает его; кнопка внутри меню могла уже перерисоваться (выбор, карандаш) — это не «вне»
  document.addEventListener('click', (e) => { if (!e.target.isConnected) return; for (const b of boxes) if (!b.box.contains(e.target)) close(b); });
  addEventListener('wor:navigate', () => { place(); mail(); });
  addEventListener('wor:lord', ask); // лорда переименовали
  account.onChange((s) => { if (!s) asked = null; place(); });
  onLangChange(draw);
  onSelect(draw); // квадрат выбора следует за выбором на гексе и на карте
}
