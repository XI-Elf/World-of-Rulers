// Настройки аккаунта (/account): почта, язык, новый пароль, «Выйти».
import { account } from './account.js';
import { accountError } from './accountstrings.js';
import { checkRegistration } from './auth.js';
import './startstrings.js'; // тексты проверки пароля
import './encsections.js';
import './unitstrings.js';
import { leave } from './usermenu.js';
import { esc } from './common.js';
import { t, LANGS, getLang, setLang, initPage, onLangChange } from './i18n.js';

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
export default async function mount({ signal } = {}) {

initPage();
const root = document.getElementById('page');

function render() {
  document.title = `${t('acct.h')} — World of Rulers`;
  root.innerHTML = `<h1 class="enc-h">${t('acct.h')}</h1>
    <section class="ld-card"><h2>${t('acct.email')}</h2><p>${esc(account.user?.email ?? '')}</p></section>
    <section class="ld-card"><h2>${t('acct.lang')}</h2><div class="ac-langs">${LANGS.map((l) => `<button type="button" data-lang="${l.code}" aria-pressed="${l.code === getLang()}">${l.name}</button>`).join('')}</div></section>
    <form class="ld-card ac-form"><h2>${t('acct.pass')}</h2>
      <input type="email" autocomplete="username" value="${esc(account.user?.email ?? '')}" hidden>
      <label>${t('acct.new')}<input type="password" name="password" autocomplete="new-password" minlength="8" maxlength="72" required></label>
      <label>${t('acct.again')}<input type="password" name="password2" autocomplete="new-password" required></label>
      <button class="btn">${t('acc.newpass.btn')}</button><p role="status" hidden></p></form>
    <button type="button" class="ac-out" data-out>${t('um.out')}</button>`;
}
root.addEventListener('click', (e) => {
  const lang = e.target.closest('[data-lang]')?.dataset.lang;
  if (lang) setLang(lang);
  const out = e.target.closest('[data-out]');
  if (out) { out.disabled = true; leave(); }
});
root.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target, btn = form.querySelector('.btn'), msg = form.querySelector('[role=status]');
  const say = (text, ok) => { msg.hidden = false; msg.className = ok ? 'pos' : 'neg'; msg.textContent = text; };
  const v = Object.fromEntries(new FormData(form)), bad = checkRegistration(v);
  if (bad) return say(t(bad));
  btn.disabled = true;
  try { await account.setPassword(v.password); form.reset(); say(t('acc.newpass.done'), true); } catch (err) { say(accountError(err.code)); }
  btn.disabled = false;
});
onLangChange(render, signal);
render();
}
