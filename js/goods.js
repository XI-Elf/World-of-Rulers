// Материалы работ гексами с текстурой (образец автора, 01.01.2027): строитель, материалы по порядку работ, что получится.
// Нажатие на гекс открывает окно материала (js/goodswin.js). Замены и числа — из economy_catalog; docs/materials.md. Без DOM.
import { t } from './i18n.js';
import { esc } from './common.js';
import './goodsstrings.js';
import { coins, needs, missing, hasMarket } from './economy.js';
import { qualityTip } from './quality.js';
import { STREET_ICONS, STREET_ARTICLES, STREET_GOODS } from './streets.js';
import { ALMANAC_ICONS, ALMANAC_ARTICLES, ALMANAC_GOODS, SPEC_ICONS, SPEC_ARTICLES } from './almanacbuildings.js';
import { STILT_ICONS, STILT_ARTICLES, STILT_FACES } from './stilts.js';
import { STONES, STONE_ICONS } from './stones.js';

const DRAWN = ['timber', 'nails', 'tools']; // textures/goods, tools/build_goods.py
const ORDER = [...DRAWN, ...STONES]; // порядок товаров работы: дерево, гвозди, инструмент, камень в порядке альманаха
const good = (code) => t(`eco.r.${code}`), num = (q) => coins(q * 1000, Math.abs(q) < 1000 ? 3 : 1);
/** Товары работы по порядку альманаха: сначала главный — дерево; сервер хранит их без порядка. */
const inOrder = (need) => Object.entries(need ?? {}).sort(([a], [b]) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99);
// Товары без своей текстуры, у которых есть значок автора в энциклопедии (enc-img/icon): древесина берёзы и сосны (миграция felling).
const ICONS = { birch_timber: 'r37', pine_timber: 'r60', ...STREET_GOODS, ...ALMANAC_GOODS, ...STONE_ICONS };
/** Текстура товара; значок энциклопедии; у товара без рисунка — первые буквы названия. */
export const goodFace = (code) => (DRAWN.includes(code) ? `<img src="/textures/goods/${code}.webp" alt="" width="160" height="160" loading="lazy">`
  : ICONS[code] ? `<img src="/enc-img/icon/${ICONS[code]}.webp" alt="" width="96" height="96" loading="lazy">` : `<b>${esc(good(code).slice(0, 3))}</b>`);

// ---------- деревья на гексе (автор, 01.01.2027: «деревья тут также объекты на терейне как и здания»; docs/felling.md) ----------
/** Работа вырубки деревьев гекса, как её добавит сервер (economy.felling): work — секунды по породе и стадии, нужный навык 10; null — рубить нечего. */
export const fellingJob = (trees) => (trees?.work > 0 ? { job: 'felling', n: Math.round(trees.work / 60) / 10, work: trees.work, level: 10, need: {} } : null);
/** Постройка с вырубкой деревьев гекса первой работой; trees — ответ economy_hex (null или {} — деревьев нет). */
export const withFelling = (b, trees) => { const f = fellingJob(trees); return f ? { ...b, jobs: [f, ...(b.jobs ?? [])] } : b; };

// Картинки построек — значки автора из энциклопедии (enc-img/icon, код статьи справочника).
const BUILDINGS = { hut: 'r757', yard: 'r545', barn: 'r243', market: 'r628', square: 'r580', ...STREET_ICONS, ...ALMANAC_ICONS, ...SPEC_ICONS, ...STILT_ICONS };
// Статьи энциклопедии о постройках (enc/*/buildings.json, тот же код статьи).
const ARTICLES = { hut: 'farms/residential-area-2', yard: 'storage/open-storage', barn: 'storage/barn', market: 'public/market', square: 'public/square', ...STREET_ARTICLES, ...ALMANAC_ARTICLES, ...SPEC_ARTICLES, ...STILT_ARTICLES };
/** Адрес статьи о постройке (hut3 → хижины); нет такой — ''. */
export const buildingArticle = (code) => { const a = ARTICLES[code.replace(/\d+$/, '')]; return a ? `/encyclopedia/buildings/${a}` : ''; };
/** Название постройки ссылкой на её статью в энциклопедии. */
export const buildingLink = (code) => { const u = buildingArticle(code), name = esc(t(`eco.b.${code}`)); return u ? `<a href="${u}">${name}</a>` : name; };
/** Картинка постройки по коду (hut3 → хижины); нет такой — ''. */
export const buildingFace = (code) => { const k = code.replace(/\d+$/, ''), f = STILT_FACES[k], c = BUILDINGS[k];
  return f || c ? `<img src="${f || `/enc-img/icon/${c}.webp`}" alt="" width="96" height="96" loading="lazy">` : ''; };

// ---------- выбранные замены ----------
const picked = new Map(); // «поселение постройка» → { работа: { что: чем } }; до перезагрузки страницы
export const swapOf = (id, type) => picked.get(`${id} ${type}`) ?? null;
/** Выбрать для работы job вместо материала from материал to; to === from — вернуть как было. */
export function pick(id, type, job, from, to) {
  const all = structuredClone(swapOf(id, type) ?? {});
  all[job] = { ...all[job], [from]: to };
  if (to === from) delete all[job][from];
  if (!Object.keys(all[job]).length) delete all[job];
  if (Object.keys(all).length) picked.set(`${id} ${type}`, all); else picked.delete(`${id} ${type}`);
}
/** Постройка с выбранными материалами: дальше её считают все прежние функции. was — чем материал был в альманахе. */
export function withSwap(b, swap) {
  if (!swap) return b;
  return { ...b, jobs: b.jobs.map((j) => {
    const s = swap[j.job];
    return s ? { ...j, was: Object.fromEntries(Object.entries(s).map(([a, v]) => [v, a])), need: Object.fromEntries(Object.entries(j.need).map(([r, q]) => [s[r] ?? r, q])) } : j;
  }) };
}
/** Из чего выбирать: [как в рецепте, замены…]; один — выбора нет. */
export const choices = (j, code) => { const first = j.was?.[code] ?? code; return [first, ...(j.alt?.[first] ?? [])]; };

/** Среднее качество свободного товара, 1/100 %; null — его нет. */
export function stockQuality(eco, code) {
  let n = 0, sum = 0;
  for (const s of eco.storages ?? []) for (const [r, qty, held, q] of s.goods) if (r === code) { n += qty - held; sum += (qty - held) * q; }
  return n > 0 ? sum / n : null;
}

// ---------- гексы ----------
const NOBODY = '<svg class="gx-nobody" viewBox="0 0 64 56"><circle cx="32" cy="22" r="10"/><path d="M12 56c0-16 8-22 20-22s20 6 20 22z"/></svg>';
/** Один гекс. n — подпись, bar — полоса 0–1, tone — её вид, lack — не хватает, attrs — у нажимаемого. */
export function hexTile({ face, n = '', bar = null, tone = '', lack = false, label = '', attrs = '', more = false }) {
  const inner = `<span class="gx-in">${face}${bar == null ? '' : `<i class="gx-bar ${tone}"><u style="width:${Math.round(100 * Math.min(1, Math.max(0, bar)))}%"></u></i>`}</span>${n === '' ? '' : `<span class="gx-n">${n}</span>`}${lack ? '<span class="gx-lack" aria-hidden="true">!</span>' : ''}${more ? '<span class="gx-more" aria-hidden="true">⇄</span>' : ''}`;
  return attrs ? `<button type="button" class="gx" ${attrs} title="${esc(label)}" aria-label="${esc(label)}">${inner}</button>` : `<span class="gx" role="img" title="${esc(label)}" aria-label="${esc(label)}">${inner}</span>`;
}
/**
 * Ряд гексов постройки или ремонта. type — код постройки ('' — ремонт), face — картинка лорда, quality — ожидаемое качество, 1/100 %.
 * to — что получится: в конце ряда картинка постройки.
 * need — работы, которым нужен специалист (experts из js/works.js): у каждой пустой гекс строителя с «!».
 * Повторы одного материала в разных работах не складываются: у каждой работы он свой, как в образце.
 */
export function goodsRow({ eco, b, type = b.code ?? '', face = '', quality = null, need = [], to = type, wood = null }) { // wood — деревья гекса: что даст их вырубка
  const lack = new Set(missing(eco, b).map(([r]) => r)), row = [];
  if (face) row.push(hexTile({ face, bar: eco.unit ? eco.unit.energy / 10000 : null, tone: 'life', label: t('goods.builder') }));
  for (const e of need) row.push(hexTile({ face: NOBODY, lack: true, label: `${t(`eco.job.${e.job}`)}: ${t('goods.expert')}`, attrs: `data-expert="${e.level} ${e.have}" data-job="${e.job}" data-type="${type}"` }));
  for (const j of b.jobs ?? []) {
    for (const [code, q] of inOrder(j.need)) {
      const have = stockQuality(eco, code), no = lack.has(code);
      row.push(hexTile({ face: goodFace(code), n: num(q), bar: (have ?? 5000) / 10000, lack: no, more: choices(j, code).length > 1,
        label: `${t(`eco.job.${j.job}`)}: ${good(code).toLowerCase()} ${num(q)}. ${qualityTip(have ?? 5000)}${no ? `. ${t('goods.lack')}` : ''}`, attrs: `data-good="${code}" data-job="${j.job}" data-type="${type}"` }));
    }
    if (j.extra) row.push(hexTile({ face: '<em></em>', label: `${t(`eco.job.${j.job}`)}: ${t('goods.extra')}`, attrs: `data-extra="${j.extra.join(' ')}" data-job="${j.job}" data-type="${type}"` }));
  }
  const pic = buildingFace(to);
  // Что получится: нажатие открывает окно постройки, как у материала (автор, 01.01.2027).
  if (pic || quality != null) row.push(`<span class="gx-end"><span class="gx-to" aria-hidden="true">▶</span>${hexTile({ face: pic || '<em></em>', bar: quality == null ? null : quality / 10000,
    label: [t(`eco.b.${to}`), quality != null && qualityTip(quality, true)].filter(Boolean).join('. '), attrs: `data-building="${to}" data-type="${type}"${quality == null ? '' : ` data-quality="${Math.round(quality)}"`}` })}</span>`);
  // и древесина вырубленных деревьев того же типа, что они (автор, 01.01.2027)
  if (wood?.good) row.push(`<span class="gx-end"><span class="gx-to" aria-hidden="true">+</span>${hexTile({ face: goodFace(wood.good), n: num(wood.wood), bar: wood.q / 10000,
    label: `${t('eco.job.felling')}: ${good(wood.good).toLowerCase()} ${num(wood.wood)}. ${qualityTip(wood.q)}` })}</span>`);
  return `<div class="gx-row">${row.join('')}</div>`;
}
/** Материалы идущей работы: израсходовано / нужно. */
export const usedRow = (need) => `<div class="gx-row small">${inOrder(need).map(([code, [all, used]]) => { const n = `${num(used)} / ${num(all)}`; return hexTile({ face: goodFace(code), n, label: `${good(code)} ${n}` }); }).join('')}</div>`;

// ---------- покупка ----------
/** Сколько ещё единиц товара влезет в поселение: место одно на все товары. Infinity — сервер его не прислал. */
export function roomFor(cat, eco, code) {
  const r = cat.resources.find((v) => v.code === code);
  const s = eco.storages?.[0];
  return s && r?.vol ? Math.floor(Math.max(0, s.cap - s.full) / r.vol / 1000) : Infinity;
}
/** Все предложения товара: купец (только если в поселении есть рыночная площадь) и другие лорды; unit — цена единицы с доставкой. */
export function offers(cat, eco, code, others = []) {
  const r = cat.resources.find((v) => v.code === code);
  return [...(hasMarket(eco) ? [{ id: null, unit: (r.price * cat.supply_bp) / 1e4, price: (r.price * cat.supply_bp) / 1e4, freight: 0, quality: 5000, units: 1e6, sec: 0 }] : []),
    ...others.filter((o) => o.road != null).map((o) => { const freight = o.road * cat.freight * r.bulk; return { ...o, freight, unit: o.price + freight, sec: 3 * (o.road + (o.way ?? 0)) }; })];
}
export const RANKS = ['value', 'price', 'quality', 'route'];
/** Лучшее предложение по правилу: соотношение цены и качества, цена, качество, путь. При равных — купец, он ближе. */
export function bestOffer(list, rank) {
  const key = { value: (o) => [o.unit / Math.max(1, o.quality)], price: (o) => [o.unit, -o.quality], quality: (o) => [-o.quality, o.unit], route: (o) => [o.sec, o.unit] }[rank];
  const less = (a, b) => { const A = key(a), B = key(b); for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return A[i] < B[i]; return false; };
  return list.reduce((best, o) => (!best || less(o, best) ? o : best), null);
}
/** Цена n единиц — как на сервере, микромонеты: у купца доля отбрасывается у всей суммы. */
export const offerCost = (o, n) => Math.floor(o.unit * n);
/** Сколько можно взять: предложение, деньги, место. */
export const offerMost = (cat, eco, code, o) => Math.max(0, Math.min(o.units, Math.floor(eco.cash / o.unit), roomFor(cat, eco, code)));
/** Сколько этого товара не хватает всей постройке, единиц; и сколько всего нужно, тысячные. */
export const lackOf = (eco, b, code) => ({ lack: missing(eco, b).find(([r]) => r === code)?.[1] ?? 0, need: needs(b)[code] ?? 0 });
