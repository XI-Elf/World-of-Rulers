// Энциклопедия: /encyclopedia — список разделов, /encyclopedia/<раздел> — раздел.
// Переходы внутри страницы без перезагрузки (history), кнопка «назад» браузера работает.
import { ALMANAC, SECTIONS, sectionFromPath } from './encsections.js';
import { t, initPage, onLangChange } from './i18n.js';

initPage();

const root = document.getElementById('enc');
const btn = (key) => `<a class="enc-btn" href="/encyclopedia/${key}" data-section="${key}">${t(`enc.${key}`)}</a>`;

function render() {
  const sec = sectionFromPath(location.pathname);
  if (!sec && location.pathname !== '/encyclopedia') history.replaceState(null, '', '/encyclopedia');
  document.title = sec ? `${t(`enc.${sec}`)} — ${t('enc.pageTitle')}` : t('enc.pageTitle');
  root.innerHTML = sec
    ? `<a class="enc-back" href="/encyclopedia" data-section="">${t('enc.back')}</a>
       <h1 class="enc-h">${t(`enc.${sec}`)}</h1>
       <p class="enc-empty">${t('enc.empty')}</p>`
    : `<h1 class="enc-h">${t('enc.title')}</h1>
       ${btn(ALMANAC)}
       <div class="enc-sub">${t('enc.sections')}</div>
       ${SECTIONS.map(btn).join('')}`;
}

root.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-section]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  history.pushState(null, '', a.getAttribute('href'));
  render();
  scrollTo(0, 0);
});
addEventListener('popstate', render);
onLangChange(render);
render();
