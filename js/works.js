// Стройка по работам, ремонт, склады и лорд как работник: расчёты для страницы и разметка. Правила и числа — на сервере
// (миграция construction_works, docs/building-works.md); здесь только прогноз по тем же правилам. Без DOM.
import { t } from './i18n.js';
import { esc, fmt } from './common.js';
import './worksstrings.js';
import './fellingstrings.js'; // вырубка: история и работник
import { coins, hasMarket, missing, supplyCost, buildBlock } from './economy.js';
import { goodsRow, usedRow } from './goods.js';
import { ALMANAC_JOBS } from './almanacbuildings.js';
import { qualityBar } from './quality.js';
import { duration, arrival } from './march.js';
import { fieldPath, formatCode } from './coords.js';
import { rushBlock } from './tokens.js'; // ускорение за жетоны: docs/tokens.md

const FULL = 120000, LOW = 24000, HIGH = 96000, TOOL = 300000; // силы и инструмент в секундах работы, как в economy.units
const GAP = 30; // навыка не хватает больше чем на столько — нужен специалист (economy.recipe)
const good = (code) => t(`eco.r.${code}`), low = (code) => good(code).toLowerCase(), milli = (q) => coins(q * 1000, 1);
const pc = (bp, digits = 1) => coins(bp * 1e4, digits); // 1/100 % → «99,8»
const m3 = (nano) => coins(nano / 1e3, 2);

/** Работы в том виде, в каком их хранит стройка: work — секунды работника с навыком 50, level — нужный навык. */
export const recipe = (jobs) => (jobs ?? []).map((j) => ({ job: j.job, need: j.need ?? {}, work: j.work ?? j.n * (j.job === 'earthworks' ? 330 : 600), level: j.level ?? Math.min(100, j.n), min: j.min ?? Math.max(0, Math.ceil(j.level ?? Math.min(100, j.n)) - GAP), tool: j.tool ?? j.job !== 'surveying' }));

/** Работы, для которых у лорда слишком мало навыка: [{ job, level, have }]. Их делает специалист. */
export const experts = (jobs, unit) => (unit ? recipe(jobs).map((j) => ({ job: j.job, level: j.level, min: j.min, have: unit.skills[j.job] ?? 0 })).filter((j) => j.have < j.min) : []);

/** Сколько времени займут работы у одного лорда: work — сама работа, total — с отдыхом, short — инструмента не хватит, секунды. */
export function forecast(jobs, unit) {
  const skills = unit?.skills ?? {};
  let energy = unit ? unit.energy * 12 : FULL, work = 0, total = 0, tool = 0;
  for (const j of recipe(jobs)) {
    let left = Math.ceil(j.work / (0.5 + (skills[j.job] ?? 50) / 100));
    work += left;
    if (j.tool) tool += left;
    while (left > 0) {
      if (energy <= LOW) { const rest = Math.ceil((HIGH - energy) / 4); total += rest; energy += rest * 4; }
      const step = Math.min(left, energy - LOW);
      left -= step; energy -= step; total += step;
    }
  }
  const have = (unit?.tools ?? []).reduce((n, v) => n + (v / 1e4) * TOOL, 0) || (unit ? TOOL : Infinity); // пустые руки: инструмент возьмут из запасов
  return { work, total, short: tool > have + 60 };
}

/** Среднее качество свободного товара, 1/100 %; партии без сведений — 50 %. */
function goodsQuality(eco, code) {
  let n = 0, sum = 0;
  for (const s of eco.storages ?? []) for (const [r, qty, held, q] of s.goods) if (r === code) { n += qty - held; sum += (qty - held) * q; }
  return n > 0 ? sum / n : 5000;
}
/** Ожидаемое качество работ, 1/100 %: 60 % материалы, 30 % навык против нужного, 10 % инструмент (пока всегда средний). */
export function workQuality(jobs, eco) {
  let sum = 0, all = 0;
  for (const j of recipe(jobs)) {
    if (j.job === 'felling') continue; // вырубка — не часть постройки (миграция felling)
    const codes = Object.keys(j.need), goods = codes.length ? codes.reduce((n, r) => n + goodsQuality(eco, r), 0) / codes.length : 5000;
    const skill = Math.min(10000, Math.max(0, 5000 + 100 * ((eco.unit?.skills?.[j.job] ?? 50) - j.level)));
    sum += j.work * Math.round(0.6 * goods + 0.3 * skill + 500); all += j.work;
  }
  return all ? sum / all : 5000;
}

/** Строка «сколько это займёт и что получится» для постройки или ремонта; '' — о лорде ничего не известно (старый ответ). */
export function effort(jobs, eco, quality = true) {
  if (!eco.unit) return '';
  const f = forecast(jobs, eco.unit);
  return `${t('works.time', { time: duration(f.work) })}${f.total > f.work ? t('works.time.rest', { time: duration(f.total) }) : ''}${quality ? ` ${qualityBar(workQuality(jobs, eco), { expect: true })}` : ''}${f.short ? `. <span class="neg">${t('works.tool.no')}</span>` : ''}`;
}
/** Навык: нужный и у лорда. */
export const skillNote = (j, eco) => {
  if (!eco.unit) return '';
  const r = recipe([j])[0], have = eco.unit.skills[r.job] ?? 0;
  return `<small class="bld-skill ${have < r.level ? 'neg' : 'dim'}">${t('works.need', { n: fmt(r.level), have })}</small>`;
};

/** Кнопки «инструмент из запасов» и «у купца»; attr(kind, more) — чем страница помечает кнопку. */
function toolButtons(cat, eco, off) {
  if ((eco.unit?.tools.length ?? 0) >= 2) return '';
  const cost = Math.floor((cat.resources.find((r) => r.code === 'tools').price * cat.supply_bp) / 1e4), out = [];
  if (eco.stocks.tools >= 1000) out.push(`<button type="button" class="btn pawn-go" data-bld="equip"${off}>${t('works.tool.take')}</button>`);
  if (hasMarket(eco) && eco.cash >= cost) out.push(`<button type="button" class="btn pawn-go" data-bld="tool" data-to="${cost}"${off}>${t('works.tool.buy', { cost: `${coins(cost)} ${t('eco.coins')}` })}</button>`);
  return out.join(' ');
}

/** Что сейчас со стройкой: 'work' | 'rest' | 'short' (инструмент кончится раньше) | 'notool' | 'paused' | 'stuck'. */
export function siteState(s) {
  const c = s.crew?.[0];
  if (!c) return 'paused';
  if (s.ends_at == null) return c.tools ? 'short' : s.jobs.some((j) => j.tool && j.share < 1) ? 'notool' : 'stuck';
  return c.resting ? 'rest' : 'work';
}
const clock = (ends) => `<p>${t('eco.left', { left: `<b data-ends="${Math.round(ends)}">${duration((ends - Date.now()) / 1000)}</b>`, at: arrival((ends - Date.now()) / 1000) })}</p>`;
/** Состояние стройки словами и таймер; here — лорд стоит на этом гексе, звать его не нужно. */
export function siteStatus(s, eco, here = false) {
  const state = siteState(s);
  if (state === 'paused') return `${here ? '' : `<p>${t('works.paused')}</p>`}<p class="dim">${t('works.remain', { time: duration(s.left) })}</p>`;
  const text = { rest: t('works.rest', { n: pc(eco.unit?.energy ?? 0, 0) }), notool: t('works.notool'), short: t('works.toolshort'), stuck: t('works.stuck') }[state];
  return `${s.ends ? clock(s.ends) : ''}${text ? `<p${state === 'rest' ? '' : ' class="neg"'}>${text}</p>` : ''}${s.ends ? '' : `<p class="dim">${t('works.remain', { time: duration(s.left) })}</p>`}`;
}
/** Работы стройки по порядку: доля готового, израсходованные материалы, навык. */
export function siteJobs(s, eco) {
  return `<ol class="bld-works">${s.jobs.map((j) => `<li><div><b>${t(`eco.job.${j.job}`)}</b><span>${Math.floor(100 * j.share)} %</span></div><progress max="1" value="${Number(j.share).toFixed(3)}"></progress>
    ${Object.keys(j.need).length ? usedRow(j.need) : ''}${skillNote(j, eco)}</li>`).join('')}</ol>`;
}
/** Подпись кнопки, которая откладывает работу. */
export const pauseText = (s) => (s.op === 'repair' ? 'works.pause.repair' : 'works.pause');
/** Стройка на гексе, где стоит лорд: таймер, работы, пауза, продолжение, инструмент, отмена. */
export function sitePanel({ cat, eco, site, off = '' }) {
  const state = siteState(site), button = (kind, text, more = '') => `<button type="button" class="btn pawn-go" data-bld="${kind}" data-n="${site.id}"${more}${off}>${t(text)}</button>`;
  const away = eco.unit?.site && eco.unit.site.id !== site.id;
  return `${siteStatus(site, eco, true)}${site.ends ? rushBlock('site', site.id, (site.ends - Date.now()) / 1000, { off }) : ''}${(state === 'paused' && !eco.unit?.tools.length) || state === 'notool' || state === 'short' ? `<p class="bld-acts">${toolButtons(cat, eco, off)}</p>` : state === 'paused' ? '' : `<p class="dim small">${t('works.stay')}</p>`}
    ${siteJobs(site, eco)}<p class="bld-acts">${state === 'paused' ? (away ? `<span class="neg small">${t('eco.err.busy')}</span>` : button('resume', 'works.resume')) : button('pause', pauseText(site))} ${button('cancel_build', 'works.cancel')}</p>`;
}

/**
 * Низ карточки работы (образец автора): ▶ начинает, вместо неё — цена всего недостающего; полосой — длительность и когда закончится.
 * attrs и supply — чем страница помечает кнопки (attrs '' — начать отсюда нельзя), verb — подпись ▶ для чтения с экрана, block — почему начать нельзя.
 */
export function startRow({ cat, eco, b, block = buildBlock(cat, eco, b), attrs, supply, verb = 'goods.start', off = '' }) {
  if (experts(b.jobs, eco.unit).length) return `<div class="bld-foot"><span class="neg">${t('goods.expert.no')}</span></div>`;
  const sec = eco.unit ? forecast(b.jobs, eco.unit).total : (b.labour ?? 0) * 60, short = block === 'no_goods', cost = short ? supplyCost(cat, eco, b) : 0;
  const buy = short && hasMarket(eco) && cost <= eco.cash, all = t('goods.buyall', { cost: `${coins(cost)} ${t('eco.coins')}` });
  const why = !block ? '' : short ? (buy ? t('goods.short') : t(hasMarket(eco) ? 'eco.err.no_money' : 'eco.supply.market')) : t(`eco.err.${block}`);
  return `<div class="bld-go">${buy ? `<button type="button" class="gold-go" ${supply} data-to="${cost}" title="${all}" aria-label="${all}"${off}><i aria-hidden="true"></i>${coins(cost, cost < 1e7 ? 2 : 0)}</button>` : !attrs ? '' : `<button type="button" class="move-go" ${attrs} title="${t(verb)}" aria-label="${t(verb)}"${block ? ' disabled' : off}>▶</button>`}</div>
    <div class="bld-foot"><span title="${t('pawn.move.time')}">${duration(sec)}</span>${block ? `<span class="neg">${why}</span>` : `<span title="${t('pawn.move.arrival')}" data-from-now="${Math.round(sec)}">${arrival(sec)}</span>`}</div>`;
}

/** Состояние и качество готовой постройки на гексе: { id, quality, condition } или null. */
export const careAt = (eco, x, y) => { const c = eco?.care?.find((v) => v[0] === x && v[1] === y); return c ? { id: c[2], quality: c[3], condition: c[4] } : null; };
export const careLine = (c) => (c ? `${t('works.condition', { n: pc(c.condition) })} ${qualityBar(c.quality)}` : '');
/** Состояние, ремонт с материалами и кнопкой. */
export function carePanel({ cat, eco, x, y, off = '', face = '' }) {
  const c = careAt(eco, x, y), r = eco.repair, type = eco.places?.find((q) => q[0] === x && q[1] === y)?.[2] ?? '';
  if (!c) return '';
  let fix = '';
  if (r) {
    const b = { jobs: r.jobs }, block = eco.unit?.site ? 'busy' : missing(eco, b).length ? 'no_goods' : null;
    fix = `<h3 class="act-h">${t('works.repair.h', { n: pc(10000 - c.condition) })}</h3><div class="bld-card">${goodsRow({ eco, b, type: '', to: type, face, need: experts(b.jobs, eco.unit) })}${startRow({ cat, eco, b, block, attrs: 'data-bld="repair"', supply: 'data-bld="supply"', verb: 'works.repair', off })}</div>`;
  }
  return `<p>${careLine(c)}</p>${cat.buildings.find((b) => b.code === type)?.wears ? `<p class="dim small">${t('works.wear')}</p>` : ''}${fix}`;
}
/** Не поместятся ли товары поселения, если снести готовую постройку этого типа. */
export function spaceShort(cat, eco, type) {
  const s = eco.storages?.[0], store = cat.buildings.find((b) => b.code === type)?.store;
  return Boolean(s && store && s.full > s.cap - store * 1e9);
}

/** Место для товаров, одно на всё поселение: сколько занято, из чего складывается, что лежит; разрешение на чужие повозки. */
export function storagesHtml(cat, eco, name) {
  const s = eco.storages?.[0];
  if (!s) return '';
  const line = (label, n) => `<li><span>${label}</span><b>${n}</b></li>`, vol = (n) => t('works.store.m3', { n: fmt(n) });
  const adds = cat.buildings.filter((b) => b.store && eco.works[b.code]?.[0]).map((b) => [b, eco.works[b.code][0]]);
  const base = s.cap / 1e9 - adds.reduce((n, [b, count]) => n + b.store * count, 0);
  const goods = s.goods.map(([r, qty, held, q]) => line(`${good(r)} ${qualityBar(q)}${held ? ` <small class="dim">${t('works.store.held', { n: milli(held) })}</small>` : ''}`, milli(qty))).join('');
  return `<section class="eco-store"><p>${t('works.store.v', { full: m3(s.full), cap: m3(s.cap) })}</p><progress max="1" value="${Math.min(1, s.full / s.cap).toFixed(3)}"></progress>
      ${s.coming ? `<p class="dim small">${t('works.store.coming', { n: m3(s.coming) })}</p>` : ''}${s.extra > 0 ? `<p class="dim small">${t('works.store.extra', { n: m3(s.extra) })}</p>` : ''}
      <ul class="eco-lines">${line(t('works.store.base'), vol(base))}${adds.map(([b, count]) => line(`${name(b.code)} <small>× ${count}</small>`, `+${vol(b.store * count)}`)).join('')}</ul></section>
    <section class="eco-store"><h3>${t('works.store.goods')}</h3>${goods ? `<ul class="eco-lines">${goods}</ul>` : `<p class="dim small">${t('works.store.empty')}</p>`}</section>
    <section class="eco-store"><h3>${t('works.gifts')}</h3><p>${t(eco.gifts ? 'works.gifts.on' : 'works.gifts.off')}</p><button type="button" class="eco-btn quiet" data-eco="gifts" data-n="${eco.gifts ? 0 : 1}">${t(eco.gifts ? 'works.gifts.deny' : 'works.gifts.allow')}</button></section>`;
}
/** Последние законченные и отменённые работы. */
export function historyHtml(eco, name, when) {
  if (!eco.history?.length) return '';
  return `<ul class="eco-lines">${eco.history.map((h) => {
    const spent = Object.entries(h.spent).map(([r, n]) => `${low(r)} ${milli(n)}`).join(', ');
    return `<li><span>${t(`works.op.${h.op}`)}${h.type ? `: ${name(h.type).toLowerCase()}` : ''}${h.done ? '' : ` (${t('works.op.cancelled')})`}${h.x == null ? '' : ` <a href="${fieldPath(h.x, h.y)}">${formatCode(h.x, h.y)}</a>`}<br><small class="dim"><time datetime="${esc(h.at)}">${when(h.at)}</time>${h.quality == null ? '' : ` ${qualityBar(h.quality)}`}${spent ? `, ${t('works.spent', { list: spent })}` : ''}</small></span></li>`;
  }).join('')}</ul>`;
}

/** Лорд как работник на странице юнита: w — ответ lord_work; part — 'equipment' | 'skills'. */
export function workerRows(w, part) {
  if (!w) return '';
  const row = (k, v) => `<li><span>${k}</span><span>${v}</span></li>`;
  if (part === 'skills') return `<h3>${t('works.unit.skills')}</h3><p class="dim">${t('works.unit.skills.d')}</p><ul class="ld-rows">${['surveying', 'earthworks', 'carpentry', 'cladding', 'joinery', 'masonry', 'roofing', 'parquet', 'glazing', 'furnishing', ...ALMANAC_JOBS, 'felling'].map((k) => row(t(`works.trade.${k}`), fmt(w.skills[k] ?? 0))).join('')}</ul>`;
  const at = w.site;
  return `<ul class="ld-rows">${row(t('works.unit.energy'), `${pc(w.energy, 0)} %`)}${row(t('works.unit.health'), `${pc(w.health, 0)} %`)}${[0, 1].map((i) => row(t('works.unit.tool'), w.tools[i] == null ? `<span class="dim">${t('unit.empty')}</span>` : t('works.unit.tool.v', { n: pc(w.tools[i], 0) }))).join('')}</ul>
    ${at ? `<p>${t('works.unit.busy', { name: at.type ? t(`eco.b.${at.type}`) : t('fell.site'), at: `<a href="${fieldPath(at.x, at.y)}">${formatCode(at.x, at.y)}</a>` })}</p>` : ''}<p class="dim">${t('works.unit.rest')}</p><p class="dim">${t('works.unit.tool.d')}</p>`;
}
