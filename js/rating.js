// Страница /rating: вкладки семи рейтингов и таблица открытого (адрес /rating#ключ).
import { account } from './account.js';
import { esc, fmt } from './common.js';
import { lordMiniature } from './lordart.js';
import './startstrings.js'; // подпись «Дом …»
import { RATINGS, ratingFromHash } from './ratingstrings.js';
import { t, plural } from './i18n.js';
import { nm } from './translit.js';

let rows = null; // строки «Старости»; null — ещё грузятся
let failed = false;
let root = null;

const tab = (r, open) => `<a class="rt-tab" href="#${r.key}"${r === open ? ' aria-current="page"' : ''}>${esc(t(`rating.${r.key}`))}</a>`;

const row = (r) => `<tr${r.mine ? ' class="rt-mine"' : ''}>
  <td class="rt-place">${fmt(r.place)}</td>
  <td><span class="rt-lord"><span class="rt-face">${r.look ? lordMiniature(r.look, r.sex) : ''}</span>
    <span class="rt-name"><b>${r.id ? `<a href="/lord/${Number(r.id)}">${esc(nm(r.name))}</a>` : esc(nm(r.name))}${r.mine ? ` <i>(${esc(t('rating.you'))})</i>` : ''}</b><span>${esc(t('lord.house', { house: nm(r.house) }))}</span></span></span></td>
  <td class="rt-num">${esc(plural(r.days, 'rating.days').replace('{n}', () => fmt(r.days)))}</td></tr>`;

function table(open) {
  const note = (key) => `<p class="enc-empty">${esc(t(key))}</p>`;
  if (!open.ready) return note('page.empty');
  if (failed) return note('rating.error');
  if (!rows) return note('rating.loading');
  if (!rows.length) return note('page.empty');
  return `<table class="rt-table"><thead><tr><th scope="col">${esc(t('rating.place'))}</th><th scope="col">${esc(t('rating.lord'))}</th>
    <th scope="col" class="rt-num">${esc(t(`rating.${open.key}`))}</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`;
}

function draw() {
  const open = ratingFromHash(location.hash);
  root.innerHTML = `<h1 class="enc-h">${esc(t('nav.rating'))}</h1>
    <nav class="rt-tabs" aria-label="${esc(t('rating.tabs'))}">${RATINGS.map((r) => tab(r, open)).join('')}</nav>
    <p class="enc-intro">${esc(t(`rating.${open.key}.d`))}</p>${table(open)}`;
}

/** Рисует страницу рейтинга в el; повторный вызов (смена языка) только перерисовывает. */
export function renderRating(el) {
  const first = !root;
  root = el;
  draw();
  if (!first) return;
  addEventListener('hashchange', draw);
  account.ratingAge().then((r) => { rows = r; }, () => { failed = true; }).then(draw);
}
