// Миниатюра лорда справа в верхней полосе и её меню: страница лорда, управление юнитом, настройки аккаунта, «Выйти».
// Только для вошедшего игрока. Подключает js/sitenav.js на всех страницах.
import { account } from './account.js';
import { miniatureOf } from './lordface.js';
import { t, onLangChange } from './i18n.js';
import { select } from './unit.js';
import './unitstrings.js';

const CACHE = 'wor.lord'; // лорд прошлой страницы: миниатюра видна сразу, без мигания
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const read = () => { try { const c = JSON.parse(sessionStorage.getItem(CACHE)); return c?.user === account.user?.id ? c.lord : null; } catch { return null; } };
const write = (lord) => { try { if (lord) sessionStorage.setItem(CACHE, JSON.stringify({ user: account.user?.id, lord })); else sessionStorage.removeItem(CACHE); } catch { /* без хранилища */ } };

/** «Выйти»: забыть лорда и выбор, закончить сессию, начальная страница. */
export async function leave() {
  document.body.dataset.leaving = '';
  write(null); select(null);
  await account.signOut();
  location.assign('/');
}

export function mountUserMenu(...bars) {
  if (!account.session) return;
  let lord = read();
  const boxes = bars.filter(Boolean).map((bar) => {
    const box = document.createElement('div');
    box.className = 'um';
    box.innerHTML = '<button type="button" class="um-btn" aria-haspopup="true" aria-expanded="false"></button><div class="um-pop" hidden></div>';
    bar.append(box);
    const btn = box.firstChild, pop = box.lastChild;
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', () => { pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); });
    document.addEventListener('click', (e) => { if (!box.contains(e.target)) close(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
    pop.addEventListener('click', (e) => { const out = e.target.closest('[data-out]'); if (out) { out.disabled = true; leave(); } });
    return { btn, pop };
  });
  const draw = () => {
    for (const { btn, pop } of boxes) {
      btn.innerHTML = miniatureOf(lord ?? {});
      btn.setAttribute('aria-label', lord ? t('um.open', { name: lord.name }) : t('um.title'));
      btn.title = lord?.name ?? t('um.title');
      pop.innerHTML = `${lord ? `<a class="um-lord" href="/lord"><b>${esc(lord.name)}</b><span>${esc(t('unit.house', { house: lord.house }))}</span></a>
        <a href="/lord/unit">${t('unit.manage')}</a>` : ''}
        <a href="/account">${t('acct.h')}</a><button type="button" data-out>${t('um.out')}</button>`;
    }
  };
  draw();
  onLangChange(draw);
  account.myCharacters().then((list) => {
    const c = list[0];
    lord = c ? { name: c.name, house: c.house, sex: c.sex, look: c.look } : null;
    write(lord); draw();
  }).catch(() => { /* сервер недоступен: остаётся прежняя миниатюра или силуэт */ });
}
