// Постройки на странице гекса: что здесь стоит и вкладка «Строительство». Разметка; данные — economy_hex и economy_catalog
// (миграции 0016 и construction; правила — docs/construction.md), поведение — js/cell.js. Строит и сносит только лорд поселения, стоя на гексе; решает сервер.
import { esc, fmt } from './common.js';
import { t } from './i18n.js';
import { coins, buildBlock, freeLand, placeAt, missing, needs, supplyCost, hasMarket } from './economy.js';
import { duration, arrival } from './march.js';
import './pawnstrings.js'; // подписи времени
import { buildingIcon } from './buildingart.js';
import { nm } from './translit.js';
import { optionRow, projectPanel, buildingState } from './construction.js';

const bld = (code) => t(`eco.b.${code}`), good = (code) => t(`eco.r.${code}`), milli = (q) => coins(q * 1000, 1);
const typeOf = (cat, code) => cat.buildings.find((b) => b.code === code);

/** Что даёт постройка. */
export const buildingGives = (b) => {
  if (b.code === 'market') return t('eco.market.gives');
  const store = b.store ? t('eco.store', { n: fmt(b.store) }) : '';
  if (b.housing) return t('eco.lives', { n: b.housing }) + (store ? `, ${store.toLowerCase()}` : '');
  if (!b.out) return store;
  const ins = Object.entries(b.in).map(([r, q]) => `${good(r).toLowerCase()} ${milli(q)}`).join(' + ');
  return t('eco.makes', { n: b.workers, in: ins ? `${ins} → ` : '', out: `${good(b.out).toLowerCase()} ${milli(b.out_qty)}` });
};
const list = (q) => Object.entries(q).map(([r, n]) => `${good(r).toLowerCase()} ${milli(n)}`).join(', ');
/** Работы постройки с материалами каждой, время и сколько чего нужно всего. */
export const buildingCosts = (cat, eco, b) => `<ul class="bld-jobs">${(b.jobs ?? []).map((j) => `<li>${t(`eco.job.${j.job}`)} ×${j.n}<span>${list(j.need ?? {}) || t('eco.job.free')}</span></li>`).join('')}</ul>
  <p class="dim">${t('eco.time', { time: duration(b.labour * 60) })}${Object.keys(needs(b)).length ? `. ${t('eco.total', { list: list(needs(b)) })}` : ''}${b.land ? `; ${t('eco.takes', { n: b.cells, land: t(`eco.land.${b.land}`), free: fmt(freeLand(cat, eco, b.land)) })}` : ''}</p>`;
/** Чего не хватает и кнопка «докупить»: купец продаёт только там, где есть рыночная площадь. attrs — чем страница помечает кнопку. */
export function supplyRow(cat, eco, b, attrs, cls = 'btn pawn-go') {
  const need = missing(eco, b);
  if (!need.length) return '';
  const cost = supplyCost(cat, eco, b), can = hasMarket(eco) && cost <= eco.cash;
  return `<p class="neg small">${t('eco.miss', { list: need.map(([r, n]) => `${good(r).toLowerCase()} ${fmt(n)}`).join(', ') })}</p>${can ? `<button type="button" class="${cls}" ${attrs}>${t('eco.supply', { cost: `${coins(cost)} ${t('eco.coins')}` })}</button>`
    : `<p class="dim small">${t(hasMarket(eco) ? 'eco.err.no_money' : 'eco.supply.market')}</p>`}`;
}

const percent = (p) => t('eco.sites.done', { n: Math.floor(100 * p.done) });
const progress = (p) => (p.site == null ? '' : p.done == null ? t('eco.hex.site') : `${t('eco.hex.site')}, ${percent(p)}`);
/** Таймер стройки: страница раз в секунду меняет текст [data-ends] (tickSites). */
export const siteClock = (ends) => `<p>${t('eco.left', { left: `<b data-ends="${Math.round(ends)}">${duration((ends - Date.now()) / 1000)}</b>`, at: arrival((ends - Date.now()) / 1000) })}</p>`;
/** Обновить таймеры внутри root; true — какая-то стройка закончилась. */
export function tickSites(root, now = Date.now()) {
  let over = false;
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
  const state = p.building && !(p.project?.kind === 'new') ? `<p class="desc">${buildingState(p.building)}</p>` : '';
  return `<section class="place"><h2>${bld(p.type)}${p.site == null ? '' : ` <small>(${progress(p)})</small>`}</h2><p class="desc">${buildingGives(b)}.</p>${p.was ? `<p class="desc">${t('eco.was', { name: bld(p.was) })}</p>` : ''}${state}</section>`;
}

/**
 * Вкладка «Строительство» на гексе, где стоит выбранный персонаж. hex — { state: 'load' | 'offline' | 'ready', cat, eco },
 * dom — домен, lord — id выбранного персонажа, raze — игрок уже нажал «Снести» один раз, busy — ждём ответа.
 */
export function buildPanel({ hex, dom, x, y, lord, raze = false, busy = false, lordHere = null }) {
  const raze_ = raze;
  if (!dom.mine || dom.lord_id !== lord) return t('eco.hex.foreign', { name: `<a href="/settlement/${dom.id}">${esc(nm(dom.name))}</a>` });
  if (hex.state === 'load') return t('eco.loading');
  if (hex.state === 'offline' || !hex.eco?.mine || hex.eco.ground === false) return `${t('eco.offline')} <button type="button" class="btn pawn-go" data-bld="retry">${t('eco.retry')}</button>`;
  const { cat, eco } = hex, p = placeAt(cat, eco, x, y), off = busy ? ' disabled' : '';
  const all = `<p class="small"><a href="/settlement/${dom.id}/buildings">${t('eco.hex.all')}</a></p>`;
  const rows = (codes, verb) => `<ul class="bld-list">${codes.map((b) => {
    const block = buildBlock(cat, eco, b);
    return `<li>${buildingIcon(b.code)}<div><b>${bld(b.code)}</b><p>${buildingGives(b)}</p>${buildingCosts(cat, eco, b)}
      <button type="button" class="btn pawn-go" data-bld="build" data-type="${b.code}"${block || busy ? ' disabled' : ''}>${t(verb(b))}</button>${block === 'no_goods' ? supplyRow(cat, eco, b, `data-bld="supply" data-type="${b.code}"${off}`) : block ? ` <span class="neg small">${t(`eco.err.${block}`)}</span>` : ''}</div></li>`;
  }).join('')}</ul>`;
  if (eco.options) { // сервер с проектами (construction_system): варианты и причины — его
    const here = lordHere ?? true, work = eco.project ? projectPanel(cat, eco, eco.project, { busy, here }) : '';
    const opts = eco.options.map((o) => optionRow(cat, eco, o, { busy, icon: buildingIcon, gives: buildingGives })).join('');
    const raze = p && p.site == null && !eco.project && p.type !== 'market' ? `<button type="button" class="btn pawn-go" data-bld="raze"${off}>${t(raze_ ? 'eco.raze.sure' : 'eco.raze')}</button>` : '';
    const head = p && !eco.project ? `<p><b>${bld(p.type)}</b>${p.building ? ` — ${buildingState(p.building)}` : ''}</p>` : '';
    if (!work && !opts) return `${head}${t('eco.hex.none')}${raze}${all}`;
    return `${head}${work}${opts ? `${p && !eco.project ? `<h3 class="act-h">${t('eco.next')}</h3>` : ''}<ul class="bld-list">${opts}</ul>` : ''}${raze}${all}`;
  }
  const list = cat.buildings.filter((b) => eco.fits.includes(b.code));
  if (p) {
    const button = (kind, text) => `<button type="button" class="btn pawn-go" data-bld="${kind}"${p.site == null ? '' : ` data-n="${p.site}"`}${off}>${t(text)}</button>`;
    const tools = p.site != null ? button('cancel_build', 'eco.sites.cancel') : p.type === 'market' ? '' : button('raze', raze ? 'eco.raze.sure' : 'eco.raze');
    const work = p.site == null ? '' : `${p.was ? `<p>${t('eco.was', { name: bld(p.was) })}</p>` : ''}${p.ends ? siteClock(p.ends) : ''}<p class="dim">${t('eco.stay')}</p>`;
    return `<p><b>${bld(p.type)}</b>${p.site == null ? '' : `: ${progress(p)}`}</p>${work}${list.length ? `<h3 class="act-h">${t('eco.next')}</h3>${rows(list, () => 'eco.hex.upgrade')}` : ''}${tools}${all}`;
  }
  if (!list.length) return `${t('eco.hex.none')}${all}`;
  return rows(list, (b) => (b.code === 'market' ? 'eco.hex.rebuild' : 'eco.hex.build')) + all;
}
