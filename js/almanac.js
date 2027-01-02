// Условия строительства по альманаху на вкладке «Строительство» (docs/almanac-places.md). Что можно построить и почему нельзя,
// решает сервер (economy_hex: fits, why, terrain); здесь — его причины словами и здания альманаха, которых в игре ещё нет.
import { t, getLang } from './i18n.js';
import { esc } from './common.js';
import { neighbors } from './coords.js';
import './almanacstrings.js';
import { STREET_URLS, isStreet } from './streets.js';
import { ALMANAC_URLS, ALMANAC_ROADS, SPEC_URLS } from './almanacbuildings.js';

const IN_GAME = new Set(['/encyclopedia/buildings/storage/barn', '/encyclopedia/buildings/storage/open-storage', '/encyclopedia/buildings/public/square', '/encyclopedia/buildings/public/market', ...STREET_URLS, ...ALMANAC_URLS, ...SPEC_URLS]);
const ROADS = ['square', 'market'];
const cache = new Map();
let shown = false; // список раскрыт: вкладка перерисовывается и не должна его закрывать

/** Здания альманаха на текущем языке: { land: { ключ: название }, list } или null, пока не загружены; ready — загрузились. */
export function almanac(ready) {
  const lang = getLang();
  if (!cache.has(lang)) {
    cache.set(lang, null);
    fetch(`/enc/sites/${lang}.json`).then((r) => { if (!r.ok) throw new Error('almanac'); return r.json(); }).then((v) => { cache.set(lang, v); ready?.(); }).catch(() => cache.delete(lang));
  }
  return cache.get(lang) ?? null;
}
export const keepOpen = (open) => { shown = open; };

/** Какие здания альманаха подошли бы гексу: местность и основание. kinds — местность гекса, on — что на нём стоит (null — ничего, 'square'…). */
export const almanacFits = (data, kinds, on) => data.list.filter((b) => !IN_GAME.has(b.u) && (b.base ?? null) === on && b.land.some((k) => kinds.includes(k)));
/** Есть ли рядом дорога: площадь, рыночная площадь, улица, развилка, ворота…, в том числе центр поселения. */
export const besideRoad = (eco, centre, x, y) => neighbors(x, y).some((n) => (centre && n.x === centre.x && n.y === centre.y) || (eco.places ?? []).some((q) => q[0] === n.x && q[1] === n.y && q[3] == null && (ROADS.includes(q[2]) || isStreet(q[2]) || ALMANAC_ROADS.has(q[2]))));

/** «Нельзя на этом гексе»: постройки игры и причина каждой; name — название по коду. Следующие стадии и занятый гекс не перечисляются. */
export function whyHtml(cat, eco, data, name) {
  const land = (eco.terrain ?? []).map((k) => data?.land[k]?.toLowerCase()).filter(Boolean).join(', ');
  const rows = cat.buildings.filter((b) => !b.base || b.code === 'market').map((b) => {
    const no = eco.why?.[b.code];
    if (!no || no === 'taken') return '';
    return `<li><b>${name(b.code)}</b>: ${no === 'terrain' ? (land ? t('alm.terrain', { list: esc(land) }) : t('alm.terrain.none')) : t(`alm.${no}`, { n: b.apart })}</li>`;
  }).join('');
  return rows && `<h3 class="act-h">${t('alm.no')}</h3><ul class="alm-list">${rows}</ul>`;
}
/** Раскрывающийся список остальных зданий альманаха для этого гекса; '' — местность неизвестна или гекс занят другим. */
export function moreHtml(eco, data, { on, centre, x, y }) {
  if (!data || !eco.terrain?.length) return '';
  const list = almanacFits(data, eco.terrain, on).sort((a, b) => a.t.localeCompare(b.t, getLang())), road = list.some((b) => b.road) && besideRoad(eco, centre, x, y), low = (v) => esc(v.join(', ').toLowerCase());
  if (!list.length) return '';
  return `<details class="alm-more"${shown ? ' open' : ''}><summary>${t('alm.more', { n: list.length })}</summary><p class="dim small">${t('alm.more.d')}</p><ul class="alm-list">${list.map((b) => {
    const why = [b.road && !road && t('alm.road'), b.asks && t('alm.asks', { list: esc(b.asks.join(' / ').toLowerCase()) }), b.bare ? t('alm.bare') : b.lacks ? t('alm.lacks', { list: low(b.lacks) }) : t('alm.soon')].filter(Boolean);
    return `<li><a href="${esc(b.u)}">${esc(b.t)}</a>: ${why.join('; ')}</li>`;
  }).join('')}</ul></details>`;
}
