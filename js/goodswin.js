// Окно материала: что это, какого качества и сколько в запасах, чем заменить и сколько докупить (образец автора, 01.01.2027).
// Расчёты — js/goods.js; покупает сервер (действие buy, предложения — economy_offers). Одно окно на страницу.
import { t } from './i18n.js';
import { esc, fmt } from './common.js';
import { nm } from './translit.js';
import { coins, amount, parseWhole, command, economyError } from './economy.js';
import { accountError } from './accountstrings.js';
import { duration, routeTo } from './march.js';
import { qualityBar } from './quality.js';
import { buildingGives } from './cellbuild.js';
import { effort } from './works.js';
import { goodFace, buildingFace, buildingLink, hexTile, choices, stockQuality, swapOf, pick, withSwap, offers, bestOffer, offerCost, offerMost, lackOf, roomFor, RANKS } from './goods.js';

const RANK_KEY = 'wor-offer-rank', good = (code) => t(`eco.r.${code}`);
const money = (v) => `${coins(v)} ${t('eco.coins')}`;
let dlg = null;

/** Закрыть окно, например при уходе со страницы. */
export const closeGood = () => dlg?.close();

/**
 * ctx: { api (account.economy), home { id, x, y }, cat, eco() — нынешнее хозяйство, type — код постройки или '' (ремонт),
 * got(eco) — ответ сервера после покупки, changed() — выбрана замена, signal }. job и code — нажатый гекс; extra — «необязательный».
 */
export function openGood(ctx, { job, code, extra = null, expert = null, building = null, quality = null }) {
  closeGood();
  const { api, home, cat, type } = ctx, box = dlg = document.createElement('dialog');
  box.className = 'gw'; box.setAttribute('aria-labelledby', 'gw-h');
  let rank = 'value', others = [], state = 'load', n = null, busy = false, note = null, ask = 0;
  try { const k = sessionStorage.getItem(RANK_KEY); if (RANKS.includes(k)) rank = k; } catch { /* без хранилища */ }
  const base = () => (type ? cat.buildings.find((v) => v.code === type) : { jobs: ctx.eco().repair?.jobs ?? [] });
  const now = () => (type ? withSwap(base(), swapOf(home.id, type)) : base());
  const work = () => now().jobs.find((j) => j.job === job);
  const head = (h) => `<button type="button" class="gw-x" data-gw="close" aria-label="${t('goods.close')}">×</button><p class="gw-job">${t(`eco.job.${job}`)}</p><h2 id="gw-h">${esc(h)}</h2>`;
  const offer = () => bestOffer(offers(cat, ctx.eco(), code, others), rank);

  function sums(o) { // строки, которые меняются вместе с количеством
    const v = n ?? 0, cost = offerCost(o, v);
    return `<div><dt>${t('goods.sum')}</dt><dd>${money(cost - v * o.freight)}</dd></div><div><dt>${t('goods.freight')}</dt><dd>${money(v * o.freight)}</dd></div><div class="all"><dt>${t('goods.total')}</dt><dd>${money(cost)}</dd></div>`;
  }
  const most = (o) => offerMost(cat, ctx.eco(), code, o);
  const reach = (o, lack) => Math.max(1, Math.min(most(o), Math.max(20, 4 * lack))); // правый край ползунка; руками можно и больше
  function shop(lack) {
    const eco = ctx.eco(), o = offer(), warn = state === 'offline' ? `<p class="dim small">${t('goods.offline')}</p>` : '';
    if (!o) return state === 'load' ? `<p class="dim">${t('goods.load')}</p>` : `<p class="dim">${t('goods.nooffers')}</p>${warn}`;
    const max = most(o);
    n ??= Math.min(Math.max(1, lack), max);
    const seller = o.id == null ? t('goods.merchant') : esc(nm(o.seller));
    return `<label class="gw-by"><span>${t('goods.by')}</span><select data-gw="rank">${RANKS.map((r) => `<option value="${r}"${r === rank ? ' selected' : ''}>${t(`goods.by.${r}`)}</option>`).join('')}</select></label>
      <dl><div><dt>${t('goods.seller')}</dt><dd>${seller}</dd></div><div><dt>${t('goods.quality')}</dt><dd class="q">${qualityBar(o.quality)}</dd></div><div><dt>${t('goods.each')}</dt><dd>${coins(o.price, 4)} ${t('eco.coins')}</dd></div>
      ${o.id == null ? '' : `<div><dt>${t('goods.left')}</dt><dd>${fmt(o.units)}</dd></div>`}<div><dt>${t('goods.time')}</dt><dd>${o.sec ? duration(o.sec) : t('goods.now')}</dd></div></dl>${state === 'load' ? `<p class="dim small">${t('goods.load')}</p>` : warn}
      ${max < 1 ? `<p class="neg">${t(roomFor(cat, eco, code) < 1 ? 'goods.noroom' : 'goods.nomoney')}</p>` : `<form class="gw-buy"><label>${t('goods.n')} <input type="text" name="n" inputmode="numeric" autocomplete="off" value="${n}"></label>
        <input type="range" name="r" min="1" max="${reach(o, lack)}" value="${Math.min(n, reach(o, lack))}" aria-label="${t('goods.n')}"><dl class="gw-sum">${sums(o)}</dl>
        <button type="submit" class="btn gw-ok"${busy || n < 1 || n > max ? ' disabled' : ''}>${t('goods.buy')}</button></form>`}`;
  }
  function draw() {
    if (expert) { // [нужный навык, навык лорда]
      box.innerHTML = `<button type="button" class="gw-x" data-gw="close" aria-label="${t('goods.close')}">×</button><h2 id="gw-h">${t(`eco.job.${job}`)}</h2><p>${t('goods.expert.d', { n: expert[0], have: expert[1] })}</p><p class="dim">${t('goods.expert.none')}</p>
        <p class="gw-foot"><a href="/lord/unit">${t('goods.expert.unit')}</a></p>`; return;
    }
    if (building) { // что получится в конце ряда: название — ссылка на статью энциклопедии
      const b = ctx.cat.buildings.find((v) => v.code === building);
      box.innerHTML = `<button type="button" class="gw-x" data-gw="close" aria-label="${t('goods.close')}">×</button><h2 id="gw-h">${buildingLink(building)}</h2>
        <div class="gw-face">${hexTile({ face: buildingFace(building) || '<em></em>', label: t(`eco.b.${building}`) })}</div>${quality == null ? '' : `<p class="gw-q">${qualityBar(quality, { size: 'big', expect: true })}</p>`}
        ${b ? `<p>${buildingGives(b)}.</p>${b.jobs?.length ? `<p class="dim">${effort(b.jobs, ctx.eco(), false)}</p>` : ''}` : ''}`;
      return;
    }
    if (extra) { box.innerHTML = `${head(t('goods.extra.h'))}<div class="gw-face">${hexTile({ face: '<em></em>' })}</div><p>${t('goods.extra.d', { list: extra.map((k) => t(`goods.${k}`)).join(', ') })}</p>`; return; }
    const eco = ctx.eco(), j = work();
    if (!j || !(code in (j.need ?? {}))) { box.close(); return; }
    const list = choices(j, code), q = stockQuality(eco, code), { lack, need } = lackOf(eco, now(), code), many = list.length > 1, coming = (eco.carts ?? []).filter((c) => !c.out && c.resource === code).reduce((a, c) => a + c.qty, 0);
    const arrow = (k, sign) => (many ? `<button type="button" class="gw-arrow" data-gw="${k}" aria-label="${t(`goods.${k}`)}">${sign}</button>` : '');
    box.innerHTML = `${head(good(code))}<div class="gw-face">${arrow('prev', '◀')}${hexTile({ face: goodFace(code), label: good(code) })}${arrow('next', '▶')}</div>
      ${q == null ? '' : `<p class="gw-q">${qualityBar(q, { size: 'big' })}</p>`}
      ${many ? `<p class="gw-alt">${t('goods.choose')}</p><div class="gx-row mid">${list.map((c) => hexTile({ face: goodFace(c), n: amount(eco.stocks[c] ?? 0), label: `${good(c)}. ${t('goods.have')}: ${amount(eco.stocks[c] ?? 0)}`, attrs: `data-gw="take" data-code="${c}" aria-pressed="${c === code}"` })).join('')}</div>` : ''}
      <dl><div><dt>${t('goods.have')}</dt><dd>${amount(eco.stocks[code] ?? 0)}</dd></div><div><dt>${t(type ? 'goods.need' : 'goods.need.repair')}</dt><dd>${coins(need * 1000, need < 1000 ? 3 : 1)}</dd></div>
      ${coming ? `<div><dt>${t('goods.coming')}</dt><dd>${amount(coming)}</dd></div>` : ''}${lack ? `<div class="neg"><dt>${t('goods.miss')}</dt><dd>${fmt(lack)}</dd></div>` : ''}</dl>
      <section>${shop(lack)}${note ? `<p class="${note.bad ? 'neg' : 'pos'}" role="status">${note.text}</p>` : ''}</section><p class="gw-foot"><a href="/settlement/${home.id}/resources">${t('goods.stock')}</a></p>`;
  }
  /** Предложения других лордов; дорогу до нового рынка ищет браузер, один раз на пару поселений. */
  async function load() {
    const mine = ++ask, of = code, live = () => dlg === box && mine === ask;
    others = []; state = 'load';
    try {
      let list = await api.offers(home.id, of);
      const far = [...new Map(list.filter((o) => o.road == null).map((o) => [o.market.id, o.market])).values()];
      if (far.length && live()) {
        for (const m of far) { const r = await routeTo(home, m); if (!live()) return; if (r.dirs) await api.road(home.id, m.id, r.dirs).catch(() => { /* без этого рынка */ }); }
        list = await api.offers(home.id, of);
      }
      if (!live()) return;
      others = list; state = 'ready';
    } catch { if (!live()) return; state = 'offline'; }
    if (!box.contains(document.activeElement) || !document.activeElement.matches('input, select')) draw(); else if (state === 'ready' && others.length) draw();
  }
  function take(to) {
    const j = work(), list = choices(j, code);
    if (to === code) return;
    pick(home.id, type, job, list[0], to);
    code = to; n = null; note = null;
    ctx.changed(); load(); draw();
    box.querySelector(`[data-code="${to}"]`)?.focus();
  }
  async function buy() {
    const o = offer(), v = n;
    if (busy || !o || !v || v > most(o)) return;
    busy = true; note = null; draw();
    try {
      ctx.got(await command(api, home.id, 'buy', { resource: code, n: v, to: offerCost(o, v), ...(o.id == null ? {} : { offer: o.id }) }));
      note = { text: t(o.sec ? 'goods.sent' : 'goods.bought', { n: fmt(v) }) }; n = null;
    } catch (e) { note = { bad: true, text: economyError(e.code) || accountError(e.code) }; }
    busy = false;
    if (dlg !== box) return;
    if (o.id != null) load();
    draw();
  }
  box.addEventListener('click', (e) => {
    if (e.target === box) { box.close(); return; } // мимо окна
    const b = e.target.closest('[data-gw]'), k = b?.dataset.gw;
    if (k === 'close' || e.target.closest('a')) box.close();
    else if (k === 'take') take(b.dataset.code);
    else if (k === 'prev' || k === 'next') { const list = choices(work(), code); take(list[(list.indexOf(code) + (k === 'next' ? 1 : -1) + list.length) % list.length]); box.querySelector(`[data-gw="${k}"]`)?.focus(); }
  });
  box.addEventListener('input', (e) => {
    const f = e.target.form, o = f && offer();
    if (!o) return;
    n = e.target.name === 'r' ? Number(e.target.value) : parseWhole(e.target.value, 0, 1e6) ?? 0;
    if (e.target.name === 'r') f.elements.n.value = n; else f.elements.r.value = n;
    f.querySelector('.gw-sum').innerHTML = sums(o);
    f.querySelector('.gw-ok').disabled = busy || n < 1 || n > most(o);
  });
  box.addEventListener('change', (e) => { if (e.target.dataset.gw === 'rank') { rank = e.target.value; n = null; try { sessionStorage.setItem(RANK_KEY, rank); } catch { /* без хранилища */ } draw(); box.querySelector('select')?.focus(); } });
  box.addEventListener('submit', (e) => { e.preventDefault(); buy(); });
  box.addEventListener('close', () => { box.remove(); if (dlg === box) dlg = null; });
  ctx.signal?.addEventListener('abort', () => box.close(), { once: true });
  document.body.append(box);
  if (!extra && !expert && !building) load();
  draw();
  if (dlg === box) box.showModal();
}
/** Открыть окно по нажатию на гекс e.target; true — это был он. ctx — без type. */
export function goodClick(e, ctx) {
  const b = e.target.closest('[data-good], [data-extra], [data-expert], [data-building]');
  if (!b) return false;
  openGood({ ...ctx, type: b.dataset.type }, { job: b.dataset.job, code: b.dataset.good, extra: b.dataset.extra?.split(' ') ?? null, expert: b.dataset.expert?.split(' ') ?? null,
    building: b.dataset.building ?? null, quality: b.dataset.quality == null ? null : Number(b.dataset.quality) });
  return true;
}
