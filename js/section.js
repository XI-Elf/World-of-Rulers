// Разделы /rating, /armorial, /news (section.html). Рейтинг рисует js/rating.js, «Что нового» — js/newspage.js; Гербовник (все дома игроков и страница дома) — js/armorial.js.
import { pageFromPath } from './navstrings.js';
import './encsections.js'; // подпись «Карта» для кнопки «←» на телефоне
import { t, initPage, onLangChange } from './i18n.js';
import { renderRating } from './rating.js';
import { renderNews, resetNewsPage } from './newspage.js';
import { renderArmorial } from './armorial.js';
import { legalDoc } from './legaltext.js';
import { renderLegal } from './legal.js';

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
// signal отменяется, когда игрок уходит из раздела: им снимаются подписки на window/document и язык.
// Тело функции нарочно без лишнего отступа — так правки других задач в этом файле не конфликтуют.
export default async function mount({ signal } = {}) {

initPage();

const root = document.getElementById('page');

function render() {
  const legal = legalDoc(location.pathname); // /terms, /rules, /privacy
  if (legal) return renderLegal(root, legal);
  const page = pageFromPath(location.pathname) ?? 'rating';
  document.title = `${t(`nav.${page}`)} — World of Rulers`;
  if (page === 'rating') return renderRating(root);
  if (page === 'news') return renderNews(root);
  if (page === 'armorial') return renderArmorial(root, signal);
  root.innerHTML = `<h1 class="enc-h">${t(`nav.${page}`)}</h1><p class="enc-empty">${t('page.empty')}</p>`;
}

onLangChange(render, signal);
signal?.addEventListener('abort', resetNewsPage, { once: true });
render();
}
