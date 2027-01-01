// Вырубка деревьев как одно из действий на гексе (автор, 01.01.2027: «Вырубка это как одно из вариантов действий… в самом низу списка возможных
// действий в разделе строительства»; статья «Разрушение/Вырубка деревьев» энциклопедии). Разметка; решает сервер (economy_do 'fell',
// миграция felling_action), поведение — js/cell.js. Правила — docs/felling.md.
import { t } from './i18n.js';
import { goodsRow, goodFace, fellingJob } from './goods.js';
import { experts, startRow, sitePanel } from './works.js';
import { fieldPath, formatCode } from './coords.js';
import { siteDone } from './economy.js';
import './fellingstrings.js';

/** Вырубка как работа: одна работа «Вырубка деревьев», без материалов; trees — деревья гекса из economy_hex. */
export const fellWork = (trees) => { const j = fellingJob(trees); return j ? { code: 'fell', jobs: [j], labour: Math.ceil(j.work / 60) } : null; };
/** Идущая вырубка на гексе: стройка без постройки (op 'fell') или undefined. */
export const fellSiteAt = (eco, x, y) => (eco?.sites ?? []).find((s) => s.op === 'fell' && s.x === x && s.y === y);
const icon = (trees) => `<span class="bld-ico" aria-hidden="true">${goodFace(trees.good)}</span>`;

/** Последний вариант в списке действий вкладки «Строительство»: вырубка деревьев гекса; '' — рубить нечего или здесь уже идёт работа. */
export function fellCard({ cat, eco, x, y, off = '' }) {
  const trees = eco.trees, b = fellWork(trees);
  if (!b || fellSiteAt(eco, x, y)) return '';
  return `<li class="bld-card">${icon(trees)}<div><b>${t('fell.title')}</b><p>${t('fell.gives')}</p>${goodsRow({ eco, b, type: 'fell', to: 'fell', wood: trees, need: experts(b.jobs, eco.unit) })}${startRow({ cat, eco, b, attrs: 'data-bld="fell"', verb: 'fell.start', off })}</div></li>`;
}
/** Идущая вырубка этого гекса первой строкой списка строек, с кнопками. */
export const fellHere = ({ cat, eco, site, off = '' }) => `<li>${icon(site.wood ?? eco.trees ?? {})}<div><b>${t('fell.here')}</b> <small class="dim">${t('works.here')}</small><p>${t('eco.sites.done', { n: Math.floor(100 * (siteDone(site) ?? 0)) })}</p>${sitePanel({ cat, eco, site, off })}</div></li>`;
/** Вырубки на других гексах строками списка строек поселения. */
export const fellOthers = (eco, x, y) => (eco.sites ?? []).filter((s) => s.op === 'fell' && !(s.x === x && s.y === y)).map((s) => {
  const done = siteDone(s) ?? 0;
  return `<li><div><b>${t('fell.site')}</b> <a href="${fieldPath(s.x, s.y)}">${formatCode(s.x, s.y)}</a><p>${t('eco.sites.done', { n: Math.floor(100 * done) })}</p><progress max="1" value="${done.toFixed(3)}"></progress></div></li>`;
}).join('');
