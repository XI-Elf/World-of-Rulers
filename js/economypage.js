// Разделы хозяйства на странице поселения (js/settlement.js): разметка и действия. Данные — economy_settlement,
// economy_catalog и market_view (миграции 0015 и 0016), решения принимает сервер; здесь только то, что он ответил.
import { $, esc, fmt } from './common.js';
import { t, plural } from './i18n.js';
import { account } from './account.js';
import { accountError } from './accountstrings.js';
import { routeTo, arrival } from './march.js';
import './pawnstrings.js'; // подписи времени
import './fellingstrings.js'; // вырубка в списке строек
import { logTime } from './cellactions.js';
import { fieldPath, formatCode } from './coords.js';
import { goodClick } from './goodswin.js';
import { swapOf } from './goods.js';
import { buildingLinks } from './buildingpics.js';
import { buildingGives, buildCard, siteClock, tickSites } from './cellbuild.js';
import { hasMarket, farMarkets, coins, amount, parsePrice, parseWhole, foodDays, buildBlock, shortages, moodParts, newcomers, merchantPays, command, loadEconomy, economyError, siteDone } from './economy.js';
import { nm } from './translit.js';
import { rushBlock, rushClick, wallet } from './tokens.js'; // ускорение за жетоны: docs/tokens.md
import { pauseText, storagesHtml, historyHtml, siteStatus, siteJobs } from './works.js';

const good = (code) => t(`eco.r.${code}`), bld = (code) => t(`eco.b.${code}`);
const pct = (ppm) => Math.round(ppm / 1e4);
const money = (micros, digits) => `${coins(micros, digits)} ${t('eco.coins')}`;
const money3 = (micros) => coins(micros, 3); // цены — до тысячной
const field = (id, label, input) => `<label for="${id}">${label}</label>${input}`;
const num = (id, name, value, max, extra = '') => `<input id="${id}" name="${name}" inputmode="numeric" maxlength="${String(max).length}" value="${value}" ${extra} required>`;
const days = (n) => (n >= 100 ? '100+' : String(Math.floor(n)));

/**
 * Хозяйство одной страницы. s — поселение, render — перерисовать страницу, first — запрос economy.get, посланный вместе с запросом поселения. Поля: state 'load' | 'offline' | 'ready', eco, cat.
 */
export function economyPage({ s, root, render, signal, first }) {
  let state = 'load', eco = null, cat = null, market = null, note = null, busy = false, timer = null;
  const draft = {}; // что игрок ввёл в формах: перерисовка этого не стирает

  // ---------- загрузка ----------
  const fresh = async (asked) => { eco = await loadEconomy(account.economy, s.id, asked); clock(); if (eco?.mine) wallet.load(account.tokens, () => { if (!signal?.aborted) render(); }); };
  async function load(asked) {
    state = 'load';
    try { [cat] = await Promise.all([account.economy.catalog(), fresh(asked)]); state = 'ready'; } catch { state = 'offline'; }
    if (!signal?.aborted) render();
  }
  async function loadMarket() {
    try {
      const get = () => account.economy.market(s.id);
      market = await get();
      const shut = market.own.filter((o) => !o.open); // своё поселение, страницу которого лорд ещё не открывал
      if (shut.length) { for (const o of shut) await account.economy.open(o.id); market = await get(); }
    } catch { market = { failed: true }; }
    if (!signal?.aborted) render();
  }
  // новый игровой день или прибытие повозки — свежие числа; пока игрок печатает, страница ждёт
  function clock() {
    clearTimeout(timer);
    if (!eco?.mine) return;
    const cart = eco.carts.length ? (new Date(eco.carts[0].arrives_at) - Date.now()) / 1000 : Infinity;
    const site = Math.min(Infinity, ...eco.sites.map((x) => (x.ends ? (x.ends - Date.now()) / 1000 : Infinity)));
    timer = setTimeout(tick, Math.min(Math.max(Math.min(eco.next, cart, site), 0) + 2, 86400) * 1000);
  }
  async function tick() {
    if (signal?.aborted) return;
    if (busy || root.contains(document.activeElement) && document.activeElement.matches('input, select')) { timer = setTimeout(tick, 15000); return; }
    try { await fresh(); market = null; render(); } catch { timer = setTimeout(tick, 60000); }
  }
  const ticking = setInterval(() => { if (document.visibilityState !== 'hidden') tickSites(root); }, 1000);
  signal?.addEventListener('abort', () => { clearTimeout(timer); clearInterval(ticking); });

  // ---------- разметка ----------
  const wait = () => (state === 'offline' ? `<p class="stl-empty">${t('eco.offline')} <button type="button" class="eco-btn" data-eco="retry">${t('eco.retry')}</button></p>` : `<p class="stl-note">${t('eco.loading')}</p>`);
  const says = () => `<p class="eco-says${note?.bad ? ' bad' : ''}" role="status">${note ? esc(note.text) : ''}</p>`;
  const card = (title, body) => `<section class="stl-card eco-card">${title ? `<h2>${title}</h2>` : ''}${body}</section>`;
  const facts = (rows) => `<dl class="eco-facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const foreign = () => `<p class="stl-empty">${t('eco.foreign')}</p>`;
  const dayLine = () => `<p class="eco-day">${t('eco.day', { n: eco.day + 1, at: arrival(Math.max(eco.next, 0)) })}</p>`;
  const setter = (action, label, value, max, sign, noteText) => `<form class="eco-row" data-form="${action}" autocomplete="off">${field(`eco-${action}`, label, `<span class="eco-with">${num(`eco-${action}`, 'n', draft[action]?.n ?? value, max)}${sign}</span>`)}<button class="eco-btn">${t('eco.save')}</button></form>${noteText ? `<p class="dim small">${noteText}</p>` : ''}`;

  function residents() {
    const rows = [[t('eco.people'), amount(eco.persons)], [t('eco.housing'), fmt(eco.housing)], [t('eco.mood'), `${pct(eco.mood)} %`]];
    if (!eco.mine) return card('', facts(rows));
    const l = eco.last;
    rows.push([t('eco.food'), t('eco.food.v', { n: days(foodDays(cat, eco)) })]);
    if (l) rows.push([t('eco.labour'), t('eco.labour.v', { busy: amount(l.busy), all: amount(l.labour) })], [t('eco.fed'), `${l.need ? Math.round((100 * l.eaten) / l.need) : 100} %`],
      [t('eco.growth'), `${l.people > 0 ? '+' : ''}${coins(l.people * 1000)}`]);
    return says() + card('', facts(rows)) + moodCard() + comeCard() + card(t('eco.ration'), setter('ration', t('eco.ration'), eco.ration_bp / 100, 125, ' %', t('eco.ration.note'))) + dayLine();
  }

  const tenth = (n) => coins(n * 1e6, 1); // «57,5»
  /** Из чего складывается благополучие и куда оно идёт. */
  function moodCard() {
    const m = moodParts(eco);
    if (!m) return card(t('eco.why'), `<p class="dim small">${t('eco.why.wait')}</p>`);
    const part = (key, max) => [t(`eco.why.${key}`), t('eco.why.of', { n: tenth(m[key]), max })];
    const way = Math.abs(m.goal * 1e4 - eco.mood) < 5000 ? 'same' : m.goal * 1e4 > eco.mood ? 'up' : 'down';
    return card(t('eco.why'), facts([part('food', 50), part('house', 20), part('wage', 15), part('order', 15)])
      + `<p>${t(`eco.why.${way}`, { now: tenth(eco.mood / 1e4), goal: tenth(m.goal) })}</p><p class="dim small">${t('eco.why.note')}</p>`);
  }
  /** Придут ли поселенцы: три условия с отметками. */
  function comeCard() {
    const c = newcomers(cat, eco);
    const row = (ok, text, now) => `<li><span><span class="${ok ? 'pos' : 'neg'}" role="img" aria-label="${t(ok ? 'eco.come.yes' : 'eco.come.no')}">${ok ? '✓' : '✗'}</span> ${text}</span><b>${now}</b></li>`;
    return card(t('eco.come'), `<ul class="eco-lines">${row(c.mood, t('eco.come.mood'), `${tenth(eco.mood / 1e4)} %`)}${row(c.house, t('eco.come.house'), t('eco.come.free', { n: amount(c.free) }))}${row(c.food, t('eco.come.food'), t('eco.food.v', { n: days(c.days) }))}</ul>`
      + `<p>${c.come ? t('eco.come.rate', { n: coins(c.come * 1000) }) : t('eco.come.none')}</p>`);
  }

  const ICONS = { wheat: '🌾', flour: '🥣', bread: '🍞', meat: '🍖', fish: '🐟', timber: '🪵', stone: '🪨', granite: '🪨', ore: '⛏', tools: '🔨', nails: '📌', food: '🍽' };
  const icon = (code) => `<span class="stl-thumb eco-ico" aria-hidden="true">${ICONS[code] || ''}</span>`;
  const hexLink = (x, y) => `<a href="${fieldPath(x, y)}">${formatCode(x, y)}</a>`;
  /** Готовые постройки: строки списка после площади (рыночная площадь — она сама, перестроенная). Сносит лорд на месте: js/cell.js. */
  function works() {
    return cat.buildings.filter((b) => eco.works[b.code] && (b.code !== 'market' || farMarkets(eco, s).length)).map((b) => {
      const [all, crew] = eco.works[b.code], count = b.code === 'market' ? farMarkets(eco, s).length : all, max = count * b.workers, made = eco.last?.made?.[b.code]?.[1];
      const about = b.housing || b.store ? buildingGives({ ...b, housing: count * b.housing, store: count * b.store }) : made ? t('eco.made', { n: `${good(b.out).toLowerCase()} ${coins(made * 1000, 1)}` }) : eco.mine && eco.last ? t('eco.made.none') : '';
      const at = b.code === 'market' ? farMarkets(eco, s) : (eco.places ?? []).filter(([, , type, site]) => type === b.code && site == null);
      const tools = `${eco.mine && b.workers ? `<p class="eco-tools">${t('eco.crew')}: <button type="button" class="eco-btn" data-eco="crew" data-type="${b.code}" data-n="${crew - 1}" aria-label="${t('eco.less')}" ${crew ? '' : 'disabled'}>−</button>
        <b>${t('eco.crew.v', { n: crew, max })}</b> <button type="button" class="eco-btn" data-eco="crew" data-type="${b.code}" data-n="${crew + 1}" aria-label="${t('eco.more')}" ${crew < max ? '' : 'disabled'}>+</button></p>` : ''}`;
      return `<li class="stl-item">${buildingLinks(b.code, at, eco)}<div><b>${bld(b.code)}</b> <small>× ${count}</small>${about ? `<p>${about}</p>` : ''}${tools}</div></li>`;
    }).join('');
  }
  function sites() {
    if (!eco.mine) return '';
    const list = eco.sites.map((x) => {
      const done = siteDone(x) ?? 0, at = x.op === 'fell' ? [x.x, x.y] : (eco.places ?? []).find((p) => p[3] === x.id);
      return `<li class="stl-item">${x.type ? buildingLinks(x.type, at ? [at] : [], eco) : ''}<div><b>${x.type ? bld(x.type) : t('fell.site')}</b>${x.op === 'repair' ? ` <small>(${t('works.repairing')})</small>` : ''}<p>${t('eco.sites.done', { n: Math.floor(100 * done) })}${at ? `, ${hexLink(at[0], at[1])}` : ''}</p><progress max="1" value="${done.toFixed(3)}"></progress>${x.jobs?.length ? `${siteStatus(x, eco)}${x.ends ? rushBlock('site', x.id, (x.ends - Date.now()) / 1000) : ''}<details><summary>${t('works.list')}</summary>${siteJobs(x, eco)}</details>` : x.ends ? siteClock(x.ends) : ''}
        <p class="eco-tools"><button type="button" class="eco-btn quiet" data-eco="cancel_build" data-n="${x.id}">${t(x.jobs?.length ? 'works.cancel' : 'eco.sites.cancel')}</button>${x.crew?.length ? ` <button type="button" class="eco-btn quiet" data-eco="pause" data-n="${x.id}">${t(pauseText(x))}</button>` : ''}</p></div></li>`;
    }).join('');
    return `<h2 class="eco-h">${t('eco.sites')}</h2>${list ? `<ul class="stl-list">${list}</ul>` : `<p class="stl-note">${t('eco.sites.none')}</p>`}${eco.history?.length ? `<h2 class="eco-h">${t('works.history')}</h2>${card('', historyHtml(eco, bld, logTime))}` : ''}`;
  }
  /** Что можно построить и где: сама стройка — на гексе, где стоит лорд (js/cellbuild.js). */
  function build() {
    if (!eco.mine) return foreign();
    return `${says()}<p class="stl-note">${t('eco.new.how')}</p><ul class="stl-list">${cat.buildings.map((b) => {
      const block = buildBlock(cat, eco, b), spot = eco.spots?.[b.code], have = b.code === 'market' && !spot && (eco.places ?? []).some((p) => p[2] === 'market');
      return `<li class="stl-item">${buildingLinks(b.code)}<div><b>${bld(b.code)}</b>
        <p>${buildingGives(b)}${b.base ? `. ${t('eco.from', { name: bld(b.base) })}` : ''}</p>
        <p>${have ? t('eco.new.standing') : block === 'no_land' ? t('eco.err.no_land') : spot ? t('eco.new.spot', { code: hexLink(...spot) }) : t(b.base ? 'eco.new.nobase' : 'eco.new.nospot')}</p>${have ? '' : `<div class="bld-card">${buildCard(cat, eco, b, { id: s.id, supply: `data-eco="supply" data-type="${b.code}"` })}</div>`}</div></li>`;
    }).join('')}</ul>`;
  }

  const options = (list, cur) => list.map(([v, name]) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${esc(name)}</option>`).join('');
  function carts() {
    if (!eco.carts.length) return '';
    return card(t('eco.carts'), `<ul class="eco-lines">${eco.carts.map((c) => `<li>${t(c.out ? 'eco.carts.out' : 'eco.carts.in', { goods: good(c.resource), n: amount(c.qty), name: esc(nm(c.name ?? '—')) })}<time datetime="${esc(c.arrives_at)}">${logTime(c.arrives_at)}</time>${rushBlock('cart', c.id, (new Date(c.arrives_at) - Date.now()) / 1000)}</li>`).join('')}</ul>`);
  }
  function stock() {
    if (!eco.mine) return foreign();
    const have = cat.resources.filter((r) => eco.stocks[r.code] >= 1000), d = draft.merchant || {}, res = d.resource && have.some((r) => r.code === d.resource) ? d.resource : have[0]?.code;
    const list = have.map((r) => `<li class="stl-item eco-good">${icon(r.code)}<div><b>${good(r.code)}</b>${r.spoil ? ` <small>${t('eco.spoil', { n: coins(r.spoil * 100) })}</small>` : ''}${r.code === 'tools' ? `<p>${t('eco.tools.note')}</p>` : ''}${eco.held?.[r.code] ? `<p class="dim">${t('works.held', { n: coins(eco.held[r.code] * 1000, 1) })}</p>` : ''}</div><b class="eco-n">${amount(eco.stocks[r.code])}</b></li>`).join('');
    const sell = have.length ? card(t('eco.merchant'), `<form class="eco-row" data-form="merchant" autocomplete="off">${field('eco-m-r', t('eco.goods'), `<select id="eco-m-r" name="resource">${options(have.map((r) => [r.code, good(r.code)]), res)}</select>`)}
      ${field('eco-m-n', t('eco.units'), num('eco-m-n', 'n', d.n ?? 10, 1000000))}<button class="eco-btn">${t('eco.sell')}</button></form><p id="eco-pays" class="small">${pays(res, d.n ?? 10)}</p><p class="dim small">${t('eco.merchant.note', { n: coins(eco.purse) })}</p>`) : '';
    return `${says()}${list ? `<ul class="stl-list">${list}</ul>` : `<p class="stl-empty">${t('eco.stock.none')}</p>`}${eco.storages ? card(t('works.store.h'), storagesHtml(cat, eco, bld)) : ''}${carts()}${sell}${dayLine()}`;
  }
  function pays(code, n) {
    const units = parseWhole(n, 1, 1000000);
    if (!units || !code) return '';
    const v = merchantPays(cat, eco, code, units);
    return v == null ? t('eco.pays.poor') : t('eco.pays', { n: money(v) });
  }
  function short() {
    if (!eco.mine) return foreign();
    const list = shortages(cat, eco);
    return list.length ? `<ul class="stl-list">${list.map((x) => `<li class="stl-item">${icon(x.code)}<div><b>${good(x.code)}</b><p>${t('eco.short.days', { n: days(x.days) })}</p></div></li>`).join('')}</ul>` : `<p class="stl-empty">${t('eco.short.none')}</p>`;
  }
  function trade() {
    if (!market) { loadMarket(); return `<p class="stl-note">${t('eco.loading')}</p>`; }
    if (market.failed) { market = null; return `<p class="stl-empty">${t('eco.offline')} <button type="button" class="eco-btn" data-eco="again">${t('eco.retry')}</button></p>`; }
    const side = (rows) => rows.map(([p, n]) => `<li><b>${money3(p)}</b> × ${fmt(n)}</li>`).join('') || '<li class="dim">—</li>';
    const book = cat.resources.filter((r) => { const g = market.goods[r.code]; return g.sell.length || g.buy.length || g.last; }).map((r) => {
      const g = market.goods[r.code];
      return `<section class="eco-book"><h3>${good(r.code)}</h3><div><h4>${t('eco.asks')}</h4><ul>${side(g.sell)}</ul></div><div><h4>${t('eco.bids')}</h4><ul>${side(g.buy)}</ul></div>
        <p class="dim small">${g.last ? `${t('eco.last')}: ${money3(g.last)}` : ''}${g.avg ? ` · ${t('eco.avg')}: ${money3(g.avg)}` : ''}</p></section>`;
    }).join('');
    const d = draft.order || {}, own = market.own, names = cat.resources.map((r) => [r.code, good(r.code)]);
    const shut = !hasMarket(eco) && `<p class="stl-note">${t('eco.market.none')}${eco.mine ? ` ${t('eco.market.how', { code: hexLink(s.x, s.y) })}` : ''}</p>`;
    const form = shut || (own.length ? card(t('eco.order'), `<form class="eco-form" data-form="order" autocomplete="off">
      ${own.length > 1 || own[0].id !== s.id ? field('eco-o-as', t('eco.order.as'), `<select id="eco-o-as" name="as">${options(own.map((o) => [o.id, nm(o.name)]), d.as ?? s.id)}</select>`) : ''}
      <div class="eco-sides"><label><input type="radio" name="side" value="buy"${d.side === 'sell' ? '' : ' checked'}> ${t('eco.buy')}</label><label><input type="radio" name="side" value="sell"${d.side === 'sell' ? ' checked' : ''}> ${t('eco.sell')}</label></div>
      ${field('eco-o-r', t('eco.goods'), `<select id="eco-o-r" name="resource">${options(names, d.resource)}</select>`)}${field('eco-o-n', t('eco.units'), num('eco-o-n', 'n', d.n ?? 10, 1000000))}
      ${field('eco-o-p', t('eco.order.price'), `<input id="eco-o-p" name="price" inputmode="decimal" maxlength="8" value="${esc(d.price ?? '')}" required>`)}
      <button class="eco-btn">${t('eco.order.place')}</button><p class="dim small">${t('eco.order.note', { fee: cat.fee_bp / 100 })}</p></form>`) : `<p class="stl-note">${t('eco.order.none')}</p>`);
    const mine = eco.mine && eco.orders.length ? card(t('eco.mine'), `<ul class="eco-lines">${eco.orders.map((o) => `<li>${t('eco.mine.row', { side: t(`eco.${o.side}`), goods: good(o.resource), n: fmt(o.open), price: money3(o.price), name: esc(nm(o.name)) })}<button type="button" class="eco-btn quiet" data-eco="cancel_order" data-n="${o.id}">${t('eco.cancel')}</button></li>`).join('')}</ul>`) : '';
    const to = market.near.map((n) => [n.id, nm(n.name)]), sd = draft.ship || {}, have = cat.resources.filter((r) => eco.mine && eco.stocks[r.code] >= 1000);
    const ship = eco.mine && to.length && have.length ? card(t('eco.ship'), `<form class="eco-form" data-form="ship" autocomplete="off">${field('eco-s-to', t('eco.ship.to'), `<select id="eco-s-to" name="to">${options(to, sd.to)}</select>`)}
      ${field('eco-s-r', t('eco.goods'), `<select id="eco-s-r" name="resource">${options(have.map((r) => [r.code, good(r.code)]), sd.resource)}</select>`)}${field('eco-s-n', t('eco.units'), num('eco-s-n', 'n', sd.n ?? 10, 1000000))}<button class="eco-btn">${t('eco.ship.go')}</button></form>`) : '';
    const near = card(t('eco.near'), market.near.length ? `<ul class="eco-lines">${market.near.map((n) => `<li><a href="/settlement/${n.id}/resources/market">${esc(nm(n.name))}</a> <span class="dim">${t('eco.near.row', { n: fmt(n.yin), k: n.orders })}${n.market === false ? `, ${t('eco.near.nomarket')}` : ''}</span></li>`).join('')}</ul>` : `<p class="dim">${t('eco.near.none')}</p>`);
    return `${says()}${book || `<p class="stl-empty">${t('eco.book.none')}</p>`}${form}${mine}${eco.mine ? carts() : ''}${ship}${near}`;
  }

  function finances() {
    if (!eco.mine) return foreign();
    const l = eco.last, k = eco.books, sum = (keys) => keys.filter((r) => k[r]).map((r) => [t(`eco.m.${r}`), `${k[r] > 0 ? '+' : '−'}${coins(Math.abs(k[r]))}`]);
    const log = eco.ledger.map((e) => `<li><span>${t(e.reason === 'merchant' && e.delta < 0 ? 'eco.l.bought' : `eco.l.${e.reason}`)}${e.resource && e.reason !== 'grant' ? `: ${good(e.resource).toLowerCase()}${e.qty ? ` ${amount(e.qty)}` : ''}` : ''}<br><time class="dim" datetime="${esc(e.at)}">${logTime(e.at)}</time></span><b class="${e.delta > 0 ? 'pos' : ''}">${e.delta > 0 ? '+' : '−'}${coins(Math.abs(e.delta))}</b></li>`).join('');
    const poor = l && l.due > 0 && l.wages < l.due ? `<p class="eco-says bad">${t('eco.wages.short', { n: Math.floor((100 * l.wages) / l.due) })}</p>` : '';
    return `${says()}${poor}${card('', facts([[t('eco.cash'), money(eco.cash)], [t('eco.wealth'), money(eco.wealth)]]))}
      ${card(t('eco.month'), `<h3>${t('stl.fin.income')}</h3>${facts(sum(['food', 'tax']))}<h3>${t('stl.fin.spend')}</h3>${facts(sum(['wages', 'upkeep']))}`)}
      ${card(t('eco.tax'), setter('tax', t('eco.tax'), eco.tax_bp / 100, 50, ' %', ''))}${card(t('stl.fin.log'), `<ul class="eco-lines">${log}</ul>`)}${dayLine()}`;
  }

  // ---------- действия ----------
  async function act(action, args, { from = s.id, done = '' } = {}) {
    if (busy) return;
    busy = true;
    for (const b of root.querySelectorAll('.eco-btn')) b.disabled = true;
    try {
      const res = await command(account.economy, from, action, args);
      if (from === s.id && res) { eco = res; clock(); } else await fresh();
      note = done ? { text: done } : null;
      if (draft[action]) delete draft[action].n;
      market = null;
    } catch (e) {
      note = { bad: true, text: economyError(e.code) || accountError(e.code) };
      if (['eco_gone', 'eco_no_goods', 'eco_no_money', 'eco_no_land', 'eco_stale', 'eco_no_space'].includes(e.code)) await fresh().catch(() => {});
    }
    busy = false;
    if (!signal?.aborted) render();
  }
  /** Дорога между поселениями нужна один раз: браузер ищет, сервер проверяет и помнит. */
  async function road(a, b) {
    const r = await routeTo(a, b);
    if (r.code) throw Object.assign(new Error(r.code), { code: r.code === 'offline' ? 'offline' : `eco_${r.code}` });
    await account.economy.road(a.id, b.id, r.dirs);
  }
  async function withRoad(a, b, go) {
    note = { text: t('eco.order.road') }; render();
    try { await road(a, b); } catch (e) { note = { bad: true, text: economyError(e.code) || accountError(e.code) }; render(); return; }
    note = null; await go();
  }

  root.addEventListener('click', (e) => {
    if (state === 'ready' && !busy && rushClick(e, { api: account.tokens, busy: (on) => { busy = on; for (const b of root.querySelectorAll('.rush-go')) b.disabled = on; },
      failed: (text, code) => { note = { bad: true, text: text || accountError(code) }; fresh().catch(() => {}).then(() => { if (!signal?.aborted) render(); }); },
      done: ({ res }) => { note = res?.spent ? { text: t('tokens.done', { cost: `${res.spent} ${plural(res.spent, 'pl.token')}` }) } : null; fresh().catch(() => {}).then(() => { if (!signal?.aborted) render(); }); } })) return;
    if (state === 'ready' && !busy && goodClick(e, { api: account.economy, home: s, cat, eco: () => eco, signal, changed: render, got: (now) => { if (now) { eco = now; market = null; clock(); } render(); } })) return;
    const b = e.target.closest('[data-eco]');
    if (!b || b.disabled) return;
    const kind = b.dataset.eco, n = Number(b.dataset.n), type = b.dataset.type;
    if (kind === 'retry') { load(); render(); } else if (kind === 'again') render();
    else if (kind === 'crew') act('crew', { type, n }).then(() => root.querySelector(`[data-eco="crew"][data-type="${type}"]:not(:disabled)`)?.focus());
    else if (kind === 'supply') act('supply', { type, to: Number(b.dataset.to), ...(swapOf(s.id, type) ? { swap: swapOf(s.id, type) } : {}) });
    else act(kind, { n });
  }, { signal });
  root.addEventListener('input', (e) => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    draft[f.dataset.form] = Object.fromEntries(new FormData(f));
    if (f.dataset.form === 'merchant') $('eco-pays').textContent = pays(draft.merchant.resource, draft.merchant.n);
  }, { signal });
  root.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    if (busy) return;
    const kind = f.dataset.form, d = Object.fromEntries(new FormData(f)), n = parseWhole(d.n, 0, 1000000);
    const bad = (code) => { note = { bad: true, text: t(`eco.err.${code}`) }; draft[kind] = d; render(); };
    draft[kind] = d;
    if (kind === 'tax' || kind === 'ration') { if (n == null || n > (kind === 'tax' ? 50 : 125) || (kind === 'ration' && n < 50)) bad('bad_request'); else act(kind, { n: n * 100 }); return; }
    if (!n) { bad('bad_request'); return; }
    if (kind === 'merchant') { act('merchant', { resource: d.resource, n }); return; }
    if (kind === 'ship') {
      const to = Number(d.to), go = () => act('ship', { to, resource: d.resource, n });
      shipTo(to, go);
      return;
    }
    const price = parsePrice(d.price), from = market.own.find((o) => o.id === Number(d.as ?? s.id)) ?? market.own[0];
    if (!price) { bad('bad_order'); return; }
    const go = () => act('order', { to: s.id, resource: d.resource, side: d.side, price, n }, { from: from.id, done: t('eco.order.done') });
    if (from.road == null) withRoad(from, s, go); else go();
  }, { signal });
  async function shipTo(to, go) {
    // известна ли дорога, видно по рынку получателя: он знает дороги до поселений игрока
    try {
      const m = await account.economy.market(to), me = m?.own.find((o) => o.id === s.id);
      if (me && me.road != null) { await go(); return; }
      const goal = await account.settlements.get(to);
      await withRoad(s, goal, go);
    } catch (e) { note = { bad: true, text: economyError(e.code) || accountError(e.code) }; render(); }
  }

  load(first);
  const guard = (fn) => () => (state === 'ready' ? fn() : wait());
  return {
    get ready() { return state === 'ready'; }, get eco() { return eco; },
    people: () => (state === 'ready' ? amount(eco.persons) : null),
    /** Название площади в центре: простая или рыночная. */
    squareCode: () => (state === 'ready' && hasMarket(eco) ? 'market' : 'square'),
    square: () => t(state === 'ready' && hasMarket(eco) ? 'eco.b.market' : 'bld.square'),
    /** Постройки кроме площади. */
    count: () => (state === 'ready' ? Object.entries(eco.works).reduce((n, [code, [c]]) => n + (code === 'market' ? farMarkets(eco, s).length : c), 0) : 0),
    cash: () => (state === 'ready' && eco.mine ? coins(eco.cash, 0) : null),
    kinds: () => (state === 'ready' && eco.mine ? cat.resources.filter((r) => eco.stocks[r.code] >= 1000).length : null),
    says, residents: guard(residents), works: () => (state === 'ready' ? works() : ''), sites: guard(sites), build: guard(build), stock: guard(stock), short: guard(short), market: guard(trade), finances: guard(finances),
  };
}
