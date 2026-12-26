// Постройки на странице гекса: что здесь стоит и вкладка «Строительство». Разметка; данные — economy_hex и economy_catalog
// (миграция 0016), поведение — js/cell.js. Строит и сносит только лорд поселения, стоя на гексе; решает сервер.
import { esc, fmt } from './common.js';
import { t, plural } from './i18n.js';
import { coins, buildBlock, freeLand, placeAt } from './economy.js';
import { buildingIcon } from './buildingart.js';
import { nm, nmPlace } from './translit.js';

const bld = (code) => t(`eco.b.${code}`), good = (code) => t(`eco.r.${code}`), milli = (q) => coins(q * 1000, 1);
const typeOf = (cat, code) => cat.buildings.find((b) => b.code === code);

/** Что даёт постройка. */
export const buildingGives = (b) => {
  if (b.code === 'market') return t('eco.market.gives');
  if (b.housing) return t('eco.lives', { n: b.housing });
  const ins = Object.entries(b.in).map(([r, q]) => `${good(r).toLowerCase()} ${milli(q)}`).join(' + ');
  return t('eco.makes', { n: b.workers, in: ins ? `${ins} → ` : '', out: `${good(b.out).toLowerCase()} ${milli(b.out_qty)}` });
};
/** Чего стоит постройка и сколько земли занимает. */
export const buildingCosts = (cat, eco, b) => t('eco.cost', { timber: milli(b.timber), stone: milli(b.stone), labour: milli(b.labour), days: plural(b.labour / 1000, 'pl.workday') })
  + (b.land ? `; ${t('eco.takes', { n: b.cells, land: t(`eco.land.${b.land}`), free: fmt(freeLand(cat, eco, b.land)) })}` : '');

const progress = (p) => (p.site == null ? '' : p.done == null ? t('eco.hex.site') : `${t('eco.hex.site')}, ${t('eco.sites.done', { n: Math.floor(100 * p.done) })}`);

/** Блок «что здесь построено» в сведениях о гексе; площадь в центре описывает сама страница. */
export function placeSection(cat, eco, x, y) {
  const p = placeAt(cat, eco, x, y), b = p && typeOf(cat, p.type);
  if (!b) return '';
  return `<section class="place"><h2>${bld(p.type)}${p.site == null ? '' : ` <small>(${progress(p)})</small>`}</h2><p class="desc">${buildingGives(b)}.</p></section>`;
}

/**
 * Вкладка «Строительство» на гексе, где стоит выбранный персонаж. hex — { state: 'load' | 'offline' | 'ready', cat, eco },
 * dom — домен, lord — id выбранного персонажа, raze — игрок уже нажал «Снести» один раз, busy — ждём ответа.
 */
export function buildPanel({ hex, dom, x, y, lord, raze = false, busy = false }) {
  if (!dom.mine || dom.lord_id !== lord) return t('eco.hex.foreign', { name: `<a href="/settlement/${dom.id}">${esc(nmPlace(dom.name))}</a>` });
  if (hex.state === 'load') return t('eco.loading');
  if (hex.state === 'offline' || !hex.eco?.mine || hex.eco.ground === false) return `${t('eco.offline')} <button type="button" class="btn pawn-go" data-bld="retry">${t('eco.retry')}</button>`;
  const { cat, eco } = hex, p = placeAt(cat, eco, x, y), off = busy ? ' disabled' : '';
  const all = `<p class="small"><a href="/settlement/${dom.id}/buildings">${t('eco.hex.all')}</a></p>`;
  if (p) {
    const button = (kind, text) => `<button type="button" class="btn pawn-go" data-bld="${kind}"${p.site == null ? '' : ` data-n="${p.site}"`}${off}>${t(text)}</button>`;
    const tools = p.site != null ? button('cancel_build', 'eco.sites.cancel') : p.type === 'market' ? '' : button('raze', raze ? 'eco.raze.sure' : 'eco.raze');
    return `<p><b>${bld(p.type)}</b>${p.site == null ? '' : `: ${progress(p)}`}</p>${tools}${all}`;
  }
  const list = cat.buildings.filter((b) => eco.fits.includes(b.code));
  if (!list.length) return `${t('eco.hex.none')}${all}`;
  return `<ul class="bld-list">${list.map((b) => {
    const block = buildBlock(cat, eco, b);
    return `<li>${buildingIcon(b.code)}<div><b>${bld(b.code)}</b><p>${buildingGives(b)}</p><p class="dim">${buildingCosts(cat, eco, b)}</p>
      <button type="button" class="btn pawn-go" data-bld="build" data-type="${b.code}"${block || busy ? ' disabled' : ''}>${t(b.code === 'market' ? 'eco.hex.rebuild' : 'eco.hex.build')}</button>${block ? ` <span class="neg small">${t(`eco.err.${block}`)}</span>` : ''}</div></li>`;
  }).join('')}</ul>${all}`;
}
