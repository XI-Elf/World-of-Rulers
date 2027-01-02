// Постройки на странице гекса: что здесь стоит и вкладка «Строительство». Разметка; данные — economy_hex и economy_catalog
// (миграции 0016 и construction; правила — docs/construction.md), поведение — js/cell.js. Строит и сносит только лорд поселения, стоя на гексе; решает сервер.
import { esc, fmt } from './common.js';
import { t } from './i18n.js';
import { coins, freeLand, placeAt, needs } from './economy.js';
import { duration, arrival } from './march.js';
import './pawnstrings.js'; // подписи времени
import { buildingIcon } from './buildingart.js';
import { fieldPath, formatCode } from './coords.js';
import { moreHtml } from './almanac.js';
import { nm } from './translit.js';
import { goodsRow, swapOf, withSwap, withFelling, buildingLink } from './goods.js';
import { effort, experts, skillNote, startRow, workQuality, sitePanel, carePanel, careAt, careLine, spaceShort } from './works.js';
import { fellCard, fellSiteAt, fellHere, fellOthers } from './felling.js';
import { isStreet } from './streets.js';
import { isSpec } from './almanacbuildings.js'; // специализации построек: docs/almanac-buildings.md

const bld = (code) => t(`eco.b.${code}`), good = (code) => t(`eco.r.${code}`), milli = (q) => coins(q * 1000, 1);
const typeOf = (cat, code) => cat.buildings.find((b) => b.code === code);

/** Что даёт постройка. */
export const buildingGives = (b) => {
  if (b.code === 'market' || b.code === 'square') return t(`eco.${b.code}.gives`);
  const store = b.store ? t('eco.store', { n: fmt(b.store) }) : '';
  if (isStreet(b.code)) return t('eco.street.gives', { n: b.housing }) + (store ? `, ${store.toLowerCase()}` : '');
  if (b.housing) return t('eco.lives', { n: b.housing }) + (store ? `, ${store.toLowerCase()}` : '');
  if (!b.out) return store;
  const ins = Object.entries(b.in).map(([r, q]) => `${good(r).toLowerCase()} ${milli(q)}`).join(' + ');
  return t('eco.makes', { n: b.workers, in: ins ? `${ins} → ` : '', out: `${good(b.out).toLowerCase()} ${milli(b.out_qty)}` });
};
const list = (q) => Object.entries(q).map(([r, n]) => `${good(r).toLowerCase()} ${milli(n)}`).join(', ');
/** Работы постройки с материалами каждой, время и сколько чего нужно всего. */
export const buildingCosts = (cat, eco, b) => `<ul class="bld-jobs">${(b.jobs ?? []).map((j) => `<li>${t(`eco.job.${j.job}`)} ×${j.n}<span>${list(j.need ?? {}) || t('eco.job.free')}</span>${skillNote(j, eco)}</li>`).join('')}</ul>
  <p class="dim">${effort(b.jobs, eco) || t('eco.time', { time: duration(b.labour * 60) })}${Object.keys(needs(b)).length ? `. ${t('eco.total', { list: list(needs(b)) })}` : ''}${b.land ? `; ${t('eco.takes', { n: b.cells, land: t(`eco.land.${b.land}`), free: fmt(freeLand(cat, eco, b.land)) })}` : ''}</p>`;
const percent = (p) => t('eco.sites.done', { n: Math.floor(100 * p.done) });
const doing = (p) => t(p.off ? 'works.off' : p.op === 'repair' ? 'works.repairing' : 'eco.hex.site');
const progress = (p) => (p.site == null ? '' : p.done == null ? doing(p) : `${doing(p)}, ${percent(p)}`);
/**
 * Гексы материалов, работы с навыками под спойлером и низ карточки; id — поселение, attrs и supply — пометки кнопок (нет attrs — только показать).
 * trees — деревья гекса, на котором ставится новая постройка: сначала их вырубка, в конце ряда — их древесина (docs/felling.md).
 */
export function buildCard(cat, eco, b0, { id, face = '', attrs = '', supply = '', verb, off = '', trees = null }) {
  const b = withFelling(withSwap(b0, swapOf(id, b0.code)), trees);
  return `${goodsRow({ eco, b, face, wood: trees?.work ? trees : null, need: experts(b.jobs, eco.unit), quality: eco.unit && Object.keys(needs(b)).length ? workQuality(b.jobs, eco) : null })}<details class="bld-more"><summary>${t('goods.more')}</summary>${buildingCosts(cat, eco, b)}</details>${startRow({ cat, eco, b, attrs, supply, verb, off })}`;
}

/** Таймер стройки: страница раз в секунду меняет текст [data-ends] (tickSites). */
export const siteClock = (ends) => `<p>${t('eco.left', { left: `<b data-ends="${Math.round(ends)}">${duration((ends - Date.now()) / 1000)}</b>`, at: arrival((ends - Date.now()) / 1000) })}</p>`;
/** Обновить таймеры внутри root; true — какая-то стройка закончилась. */
export function tickSites(root, now = Date.now()) {
  let over = false;
  for (const el of root.querySelectorAll('[data-from-now]')) el.textContent = arrival(Number(el.dataset.fromNow), new Date(now)); // «начать сейчас — закончится тогда»
  for (const el of root.querySelectorAll('[data-ends]')) {
    const left = (Number(el.dataset.ends) - now) / 1000;
    el.textContent = duration(left);
    if (left <= 0) over = true;
  }
  return over;
}

/** Блок «что здесь построено» в сведениях о гексе; площадь в центре описывает сама страница. */
export function placeSection(cat, eco, x, y) {
  const p = placeAt(cat, eco, x, y), b = p && typeOf(cat, p.type);
  if (!b) return '';
  return `<section class="place"><h2>${buildingLink(p.type)}${p.site == null ? '' : ` <small>(${progress(p)})</small>`}</h2><p class="desc">${buildingGives(b)}.</p>${careAt(eco, x, y) ? `<p class="desc">${careLine(careAt(eco, x, y))}</p>` : ''}${p.was && p.op !== 'repair' ? `<p class="desc">${t('eco.was', { name: bld(p.was) })}</p>` : ''}</section>`;
}

/** Остальные стройки поселения строками списка: что, где, сколько готово, идёт или отложена. Сама стройка этого гекса — первой строкой, с кнопками. */
function otherSites(cat, eco, x, y) {
  return (eco.places ?? []).filter((q) => q[3] != null && !(q[0] === x && q[1] === y)).map(([px, py]) => {
    const p = placeAt(cat, eco, px, py);
    return `<li>${buildingIcon(p.type)}<div><b>${buildingLink(p.type)}</b> <a href="${fieldPath(px, py)}">${formatCode(px, py)}</a><p>${progress(p)}</p>${p.done == null ? '' : `<progress max="1" value="${p.done.toFixed(3)}"></progress>`}${p.ends ? siteClock(p.ends) : ''}</div></li>`;
  }).join('');
}

/**
 * Вкладка «Строительство» на гексе, где стоит выбранный персонаж. hex — { state: 'load' | 'offline' | 'ready', cat, eco },
 * dom — домен, lord — id выбранного персонажа, raze — игрок уже нажал «Снести» один раз, busy — ждём ответа.
 */
export function buildPanel({ hex, dom, x, y, lord, raze = false, busy = false, book = null, face = '' }) { // face — картинка лорда для гекса строителя
  // book — здания альманаха (js/almanac.js)
  if (!dom.mine || dom.lord_id !== lord) return t('eco.hex.foreign', { name: `<a href="/settlement/${dom.id}">${esc(nm(dom.name))}</a>` });
  if (hex.state === 'load') return t('eco.loading');
  if (hex.state === 'offline' || !hex.eco?.mine || hex.eco.ground === false) return `${t('eco.offline')} <button type="button" class="btn pawn-go" data-bld="retry">${t('eco.retry')}</button>`;
  const { cat, eco } = hex, p = placeAt(cat, eco, x, y), off = busy ? ' disabled' : '';
  const centre = x === dom.x && y === dom.y;
  // что здесь нельзя и почему — в статье энциклопедии о постройке (автор, 02.01.2027: «Не нужен этот список на гексе», js/encfit.js)
  const more = (on) => moreHtml(eco, book, { on, centre: dom, x, y });
  const all = `<p class="small"><a href="/settlement/${dom.id}/buildings">${t('eco.hex.all')}</a></p>`;
  const sitesList = (here = '') => { const all = here + otherSites(cat, eco, x, y) + fellOthers(eco, x, y); return all && `<h3 class="act-h">${t('works.all')}</h3><ul class="bld-list">${all}</ul>`; };
  const rows = (codes, verb, last = '') => `<ul class="bld-list">${codes.map((b) => {
    return `<li class="bld-card">${buildingIcon(b.code)}<div><b>${buildingLink(b.code)}</b><p>${buildingGives(b)}</p>${buildCard(cat, eco, b, { id: dom.id, face, verb: verb(b), off, trees: p ? null : eco.trees,
      attrs: `data-bld="build" data-type="${b.code}"${b.version ? ` data-version="${b.version}"` : ''}`, supply: `data-bld="supply" data-type="${b.code}"` })}</div></li>`;
  }).join('')}${last}</ul>`;
  const list = cat.buildings.filter((b) => eco.fits.includes(b.code));
  // деревья гекса рубят отдельной работой: последний вариант списка (docs/felling.md)
  const cut = fellSiteAt(eco, x, y), fell = p ? '' : fellCard({ cat, eco, x, y, off });
  if (cut) return `${sitesList(fellHere({ cat, eco, site: cut, off }))}${all}`;
  if (p) {
    const button = (kind, text) => `<button type="button" class="btn pawn-go" data-bld="${kind}"${p.site == null ? '' : ` data-n="${p.site}"`}${off}>${t(text)}</button>`;
    const site = p.site != null && eco.sites.find((s) => s.id === p.site);
    if (site?.jobs?.length) return `${sitesList(`<li>${buildingIcon(p.type)}<div><b>${buildingLink(p.type)}</b> <small class="dim">${t('works.here')}</small><p>${progress(p)}</p>${p.was && p.op === 'upgrade' ? `<p>${t('eco.was', { name: bld(p.was) })}</p>` : ''}${sitePanel({ cat, eco, site, off })}</div></li>`)}${all}`;
    const full = p.site == null && spaceShort(cat, eco, p.type);
    const tools = full ? `<p class="dim small">${t('works.raze.full')}</p>` : p.site != null ? button('cancel_build', 'eco.sites.cancel') : p.type === 'market' && centre ? '' : button('raze', raze ? 'eco.raze.sure' : 'eco.raze') + `<p class="dim small">${t('fell.raze.back')}</p>`;
    const work = p.site == null ? '' : `${p.was ? `<p>${t('eco.was', { name: bld(p.was) })}</p>` : ''}${p.ends ? siteClock(p.ends) : ''}<p class="dim">${t('eco.stay')}</p>`;
    return `<p><b>${buildingLink(p.type)}</b>${p.site == null ? '' : `: ${progress(p)}`}</p>${p.spec ? `<p>${t('spec.has', { name: buildingLink(p.spec) })}</p>` : ''}${work}${p.site == null ? carePanel({ cat, eco, x, y, off, face }) : ''}${list.length ? `<h3 class="act-h">${t('eco.next')}</h3>${rows(list, (b) => (b.code === 'market' ? 'eco.hex.rebuild' : isSpec(b.code) ? 'spec.do' : 'eco.hex.upgrade'))}` : ''}${tools}${sitesList()}${p.site == null ? more(p.type.replace(/\d+$/, '')) : ''}${all}`;
  }
  if (!list.length) return `${fell ? `${sitesList()}<h3 class="act-h">${t('works.can')}</h3><ul class="bld-list">${fell}</ul>` : `${t('eco.hex.none')}${sitesList()}`}${more(centre ? 'square' : null)}${all}`;
  const open = sitesList();
  return `${open}${open ? `<h3 class="act-h">${t('works.can')}</h3>` : ''}${rows(list, (b) => (b.code === 'market' ? 'eco.hex.rebuild' : 'eco.hex.build'), fell)}${more(centre ? 'square' : null)}${all}`;
}
