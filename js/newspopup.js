// Окно «Что нового в игре»: вошедший игрок видит важные изменения, которых ещё не видел на этом устройстве
// (не больше трёх, новые первыми). «Понятно» или Esc отмечают их прочитанными; «Все изменения» ведёт на /news.
// Подключает js/router.js после загрузки страницы и после каждого перехода (например, сразу после входа).
import { forPopup, loadSeen, saveSeen } from './news.js';
import { entryHtml } from './newspage.js';
import { signedInNow } from './navstrings.js';
import { t, onLangChange } from './i18n.js';
import { esc } from './common.js';

let dlg = null;

export function maybeShowNews() {
  const demo = location.search.includes('newsdemo'); // TEMP: окно на тестовой версии без входа (убрать перед выкладкой)
  if (dlg || (!signedInNow() && !demo) || location.pathname === '/news') return;
  const items = forPopup(demo ? null : loadSeen());
  if (!items.length || typeof HTMLDialogElement !== 'function') return;
  dlg = document.createElement('dialog');
  dlg.className = 'nw-pop';
  dlg.setAttribute('aria-labelledby', 'nw-pop-h');
  const draw = () => {
    if (!dlg) return;
    dlg.innerHTML = `<h2 class="nw-pop-h" id="nw-pop-h">${esc(t('news.popup'))}</h2>
      <div class="nw-pop-list">${items.map((n) => entryHtml(n, { tag: 'section', heading: 'h3' })).join('')}</div>
      <div class="nw-pop-btns"><a class="nw-pop-all" href="/news">${esc(t('news.all'))}</a><button type="button" class="nw-pop-ok" autofocus>${esc(t('news.ok'))}</button></div>`;
  };
  draw();
  const lang = new AbortController();
  onLangChange(draw, lang.signal);
  const done = () => { saveSeen(items.map((n) => n.id)); lang.abort(); dlg?.remove(); dlg = null; };
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('.nw-pop-ok')) dlg.close();
    else if (e.target.closest('.nw-pop-all')) dlg.close(); // переход по ссылке делает роутер
  });
  dlg.addEventListener('close', done);
  document.body.append(dlg);
  dlg.showModal();
}
