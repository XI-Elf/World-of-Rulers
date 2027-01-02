// Табличка в статье энциклопедии о постройке (автор, 01.01.2027): можно ли строить её на гексе, где стоит пешка игрока,
// и если нельзя — почему. Условия те же, что на вкладке «Строительство» гекса (js/almanac.js, сервер economy_hex):
// местность, основание, дорога на одном из шести соседних гексов, расстояние до таких же построек, свой домен.
// Гостю и игроку без пешки на карте таблички нет. docs/encfit.md
import { t, getLang } from './i18n.js';
import { esc } from './common.js';
import { formatCode, fieldPath, stepDistance } from './coords.js';
import { account } from './account.js';
import { signedIn } from './auth.js';
import { ownerOf } from './settlements.js';
import { nm } from './translit.js';
import './economystrings.js'; // названия построек игры
import './encfitstrings.js';

// Постройки игры: их проверяет сервер (economy.why), код по адресу статьи (как ARTICLES в js/goods.js)
export const GAME = { '/encyclopedia/buildings/storage/barn': 'barn', '/encyclopedia/buildings/storage/open-storage': 'yard',
  '/encyclopedia/buildings/public/square': 'square', '/encyclopedia/buildings/public/market': 'market', '/encyclopedia/buildings/farms/residential-area-2': 'hut1' };
const ROADS = ['square', 'market'];
const SEL_KEY = 'wor-pawn'; // выбранная пешка, как в js/pawns.js

/** Ближайшая дорога (площадь или рыночная площадь, в том числе центр поселения) — в шагах по гексам; null — дорог нет. */
export function nearestRoad(eco, centre, x, y) {
  const at = [...(eco?.places ?? []).filter((q) => q[3] == null && ROADS.includes(q[2])).map((q) => ({ x: q[0], y: q[1] })), ...(centre ? [centre] : [])]
    .filter((p) => !(p.x === x && p.y === y));
  return at.length ? Math.min(...at.map((p) => stepDistance(p, { x, y }))) : null;
}

/**
 * Строки таблички: [{ ok, text, note }]. site — постройка из enc/sites (land, base, road, apart…), code — код постройки игры или null,
 * eco — ответ economy_hex (null — гекс ничей), dom — поселение, чей это домен, land — названия местности по ключу.
 */
export function fitRows({ site, code, eco, dom, land, x, y }) {
  const rows = [], why = code ? eco?.why?.[code] ?? null : null;
  const kinds = eco?.terrain ?? [], here = kinds.map((k) => land[k]).filter(Boolean).join(', ').toLowerCase();
  const landOk = code ? why !== 'terrain' : kinds.some((k) => site.land.includes(k));
  rows.push({ ok: !!eco && landOk, text: t('fit.land'), note: !eco ? '' : landOk ? t('fit.land.here', { list: here }) : here ? t('fit.land.no', { list: here }) : t('fit.land.unknown') });
  const place = eco?.places?.find((q) => q[0] === x && q[1] === y) ?? null, on = place ? place[2].replace(/\d+$/, '') : null;
  const centre = dom && dom.x === x && dom.y === y;
  if (site.base) {
    const ok = code ? !!eco && why !== 'base' && why !== 'taken' : on === site.base || (site.base === 'square' && centre && !place);
    rows.push({ ok, text: t('fit.base', { what: esc(site.baseName ?? site.base) }), note: ok ? '' : place ? t('fit.base.on', { what: esc(t(`eco.b.${place[2]}`)) }) : t('fit.base.none') });
  } else {
    const ok = !!eco && !place && !centre && (!code || why !== 'taken');
    rows.push({ ok, text: t('fit.free'), note: ok || !eco ? '' : centre ? t('fit.free.centre') : place ? t('fit.base.on', { what: esc(t(`eco.b.${place[2]}`)) }) : '' });
  }
  if (site.road) {
    const d = eco ? nearestRoad(eco, dom ? { x: dom.x, y: dom.y } : null, x, y) : null, ok = code ? !!eco && why !== 'road' : d === 1;
    rows.push({ ok, text: t('fit.road'), note: ok || !eco ? '' : d == null ? t('fit.road.none') : t('fit.road.far', { n: d }) });
  }
  if (site.apart) rows.push({ ok: !!eco && why !== 'near', text: t('fit.apart', { n: site.apart }), note: why === 'near' ? t('fit.apart.no') : '' });
  rows.push({ ok: !!eco?.mine, text: t('fit.mine'), note: eco?.mine ? '' : eco ? t('fit.mine.other') : t('fit.mine.none') });
  if (!code) rows.push({ ok: false, text: t('fit.game'), note: site.lacks?.length ? t('fit.game.lacks', { list: esc(site.lacks.join(', ').toLowerCase()) }) : '' });
  return rows;
}

/** Разметка таблички. */
export function fitHtml({ rows, x, y, dom, walking }) {
  const mark = (ok) => `<span class="fit-mark ${ok ? 'fit-yes' : 'fit-no'}" aria-label="${t(ok ? 'fit.yes' : 'fit.no')}">${ok ? '✓' : '✗'}</span>`;
  const head = `<a href="${fieldPath(x, y)}">${formatCode(x, y)}</a>${walking ? ` <span class="dim">${t('fit.walking')}</span>` : ''}`;
  const where = dom ? t('fit.domain', { name: esc(nm(dom.name)) }) : t('fit.wild');
  return `<section class="enc-fit"><h2 class="e50-h2">${t('fit.h')}</h2><p class="fit-where">${head}<br>${where}</p><ul class="fit-list">${rows.map((r) =>
    `<li>${mark(r.ok)}<span>${r.text}${r.note ? `<br><i class="dim">${r.note}</i>` : ''}</span></li>`).join('')}</ul></section>`;
}

// условия справочника, как у вкладки «Строительство» (js/almanac.js), своим запросом: тот отвечает только первому, кто спросил
const sites = new Map();
const almanacReady = (lang = getLang()) => {
  if (!sites.has(lang)) sites.set(lang, fetch(`/enc/sites/${lang}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((v) => { if (!v) sites.delete(lang); return v; }));
  return sites.get(lang);
};

/** Табличка для статьи по адресу path; '' — не постройка, гость или пешки на карте нет. */
export async function fitBlock(path) {
  if (!signedIn()) return '';
  const data = await almanacReady();
  const site = data?.list.find((b) => b.u === path);
  if (!site) return '';
  const mine = await account.pawns.mine().catch(() => []);
  let sel = null; try { sel = Number(sessionStorage.getItem(SEL_KEY)) || null; } catch { /* без хранилища */ }
  const p = mine.find((q) => q.id === sel && q.x != null) ?? mine.find((q) => q.x != null);
  if (!p) return '';
  const { x, y } = p;
  const [eco, map] = await Promise.all([account.economy.hex(x, y).catch(() => null), account.settlements.map({ x, y, r: 12 }).catch(() => null)]);
  const dom = map ? ownerOf(map.settlements ?? [], x, y) : null;
  const code = GAME[path] ?? null, baseName = site.base === 'square' ? t('eco.b.square') : site.base === 'hut' ? t('eco.b.hut1') : site.base;
  const rows = fitRows({ site: { ...site, baseName }, code, eco, dom, land: data.land, x, y });
  return fitHtml({ rows, x, y, dom, walking: !!p.walk });
}
