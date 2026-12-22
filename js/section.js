// Разделы /forum, /rating, /armorial (section.html). Форума и рейтинга пока нет — пустые
// страницы; гербовник — список игровых домов (js/houses.js) по алфавиту текущего языка, гербов пока нет.
import { pageFromPath } from './navstrings.js';
import { HOUSES } from './houses.js';
import './encsections.js'; // подпись «Карта» для кнопки «←» на телефоне
import { t, locale, initPage, onLangChange } from './i18n.js';

initPage();

const root = document.getElementById('page');
const SHIELD = `<svg class="arm-shield" viewBox="0 0 24 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M12 2l9 3.4v7c0 5.6-3.8 9.8-9 11.6-5.2-1.8-9-6-9-11.6v-7z"/></svg>`;

function render() {
  const page = pageFromPath(location.pathname) ?? 'forum';
  document.title = `${t(`nav.${page}`)} — World of Rulers`;
  const body = page === 'armorial'
    ? `<div class="enc-sub">${t('page.houses')}: ${HOUSES.length}</div>
       <div class="arm-list">${HOUSES.map((k) => t(`house.${k}`)).sort((a, b) => a.localeCompare(b, locale())).map((name) => `<div class="arm-row" title="${t('page.noArms')}">${SHIELD}<b>${name}</b></div>`).join('')}</div>`
    : `<p class="enc-empty">${t('page.empty')}</p>`;
  root.innerHTML = `<h1 class="enc-h">${t(`nav.${page}`)}</h1>${body}`;
}

onLangChange(render);
render();
