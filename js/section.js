// Разделы /rating, /armorial (section.html). Рейтинг рисует js/rating.js; домов в гербовнике нет, пока их не создадут игроки.
import { pageFromPath } from './navstrings.js';
import './encsections.js'; // подпись «Карта» для кнопки «←» на телефоне
import { t, initPage, onLangChange } from './i18n.js';
import { renderRating } from './rating.js';

initPage();

const root = document.getElementById('page');

function render() {
  const page = pageFromPath(location.pathname) ?? 'rating';
  document.title = `${t(`nav.${page}`)} — World of Rulers`;
  if (page === 'rating') return renderRating(root);
  root.innerHTML = `<h1 class="enc-h">${t(`nav.${page}`)}</h1><p class="enc-empty">${t('page.empty')}</p>`;
}

onLangChange(render);
render();
