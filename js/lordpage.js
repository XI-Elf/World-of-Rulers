// Страницы лорда: /lord — свой, /lord/<номер> — любой (открыта всем, без нынешнего места): портрет, дом, поселения, летопись. /lord/unit — управление
// юнитом: экипировка, навыки, автоматические действия, счастье, груз. Открытая вкладка — в адресе (#skills).
import { fieldPath, formatCode, hexCenter } from './coords.js';
import { loadWorld, esc, fmt } from './common.js';
import { terrainOf, weather } from './cellinfo.js';
import { account } from './account.js';
import { whereIs, selectPawn } from './pawns.js';
import './pawnstrings.js'; // подписи времени
import { duration } from './march.js';
import { STEP_SEC } from '../supabase/functions/_shared/march.js';
import { portraitOf } from './lordface.js';
import { SLOTS, SKILLS, UNIT_TABS, unitTab } from './unitstrings.js';
import './encsections.js'; // подпись «Карта» для кнопки «←» на телефоне
import './settlestrings.js';
import './mailstrings.js';
import './economystrings.js'; // названия построек
import { workerRows } from './works.js';
import { t, locale, plural, initPage, onLangChange } from './i18n.js';
import { nm } from './translit.js';

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
// signal отменяется, когда игрок уходит из раздела: им снимаются подписки, таймер и язык.
export default async function mount({ signal } = {}) {

initPage();

const root = document.getElementById('page');
const path = location.pathname.replace(/\/+$/, '');
const manage = path === '/lord/unit';
const other = /^\/lord\/(\d{1,15})$/.exec(path)?.[1]; // номер в адресе; свой лорд по номеру — та же своя страница
if (other) document.body.dataset.open = ''; // конец сессии не уводит гостя (js/presence.js)
const BASE_HAPPINESS = 50;
let lord = null, got = 0, status = 'unit.loading', world = null, portraits = [], pNote = '', worker = null; // worker — силы, инструмент и навыки стройки (lord_work)

const date = (d) => new Date(d).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
const link = (c, text = formatCode(c.x, c.y)) => `<a href="${fieldPath(c.x, c.y)}">${esc(text)}</a>`;
const place = (at) => (!at ? t('unit.off') : at.walking ? t('unit.goes', { to: link(at.to), time: duration(at.left) }) : t('unit.at', { at: link(at) }));
const mapHref = (at) => (at ? `/map?at=${formatCode(at.x, at.y)}` : '/map');
const find = (at) => `<a href="${mapHref(at)}" data-find>${t('unit.find')}</a>`;
const head = () => `<h1 class="ld-name">${esc(nm(lord.name))}</h1><p class="ld-house">${esc(t('unit.house', { house: nm(lord.house) }))}</p>`;

function infoPage(at) {
  const own = !other || lord.mine, held = lord.settlements ?? [];
  const lands = held.map((s) => `<li>${s.id ? `<a href="/settlement/${Number(s.id)}">${esc(nm(s.name))}</a> <span class="dim">${link(s)}</span>` : link(s, nm(s.name))} <span class="dim">${t(`settle.level.${s.level}`).toLowerCase()}, ${fmt(s.land)} ${plural(s.land, 'pl.cell')}</span></li>`).join('');
  const log = [[lord.created_at, t(`unit.log.born.${lord.sex}`, { name: esc(nm(lord.name)) })],
    ...held.filter((s) => s.founder).map((s) => [s.founded_at, t(`unit.log.found.${lord.sex}`, { name: esc(nm(lord.name)), place: link(s, nm(s.name)) })])].reverse();
  return `<div class="ld-info"><div class="ld-frame">${portraitOf(lord, t('unit.find1', { name: nm(lord.name) }))}</div>
    <section class="ld-card ld-main">${head()}<p>${t(`unit.born.${lord.sex}`, { date: date(lord.created_at) })}</p>${own ? `<p id="place">${place(at)}</p>
      <nav class="ld-links">${find(at)}<a href="/lord/unit">${t('unit.manage')}</a></nav>` : account.session ? `<nav class="ld-links"><a href="/mail#new=${lord.id}">${t('mail.write.to')}</a></nav>` : ''}</section></div>
    ${own && portraits.length > 1 ? portraitsHtml() : ''}
    ${lord.settlements ? `<section class="ld-card"><h2>${t('unit.lands')}</h2>${lands ? `<ul class="ld-list">${lands}</ul>` : `<p class="dim">${t(own ? 'unit.noLands' : 'unit.noLands.other')}</p>`}</section>` : ''}
    <section class="ld-card"><h2>${t('unit.log')}</h2>${log.map(([d, s]) => `<p><time class="dim" datetime="${esc(d)}">${date(d)}</time><br>${s}</p>`).join('')}</section>`;
}

/** Выбор портрета (если у лорда их несколько, миграция 0018): нажатие показывает этот портрет везде. */
function portraitsHtml() {
  return `<section class="ld-card ld-portraits" id="portraits"><h2>${t('portrait.change')}</h2><div class="ld-pick">${portraits.map((p) => `<button type="button" data-look="${esc(p.look)}"
    ${p.current ? 'aria-pressed="true"' : 'aria-pressed="false"'} title="${esc(p.current ? t('portrait.current') : t('portrait.pick'))}">${portraitOf({ look: p.look, sex: lord.sex })}${p.current ? `<span>${t('portrait.current')}</span>` : ''}</button>`).join('')}</div>
    <p role="status" class="neg">${esc(pNote)}</p></section>`;
}

/** Погода на клетке лорда или null, пока карта не загружена или лорда нет на карте. */
function weatherAt(at) {
  if (!at || !world) return null;
  const c = hexCenter(at.x, at.y), a = world.surface.at(c.X, c.Y);
  return weather(at.x, at.y, new Date(), a, terrainOf(a));
}
const signed = (v) => `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${v}</span>`;
const temp = (w) => (w.temp > 0 ? `+${w.temp}` : w.temp);
const row = (name, value, cls = '') => `<li class="${cls}"><span>${name}</span><span>${value}</span></li>`;

const PANELS = {
  equipment: () => `${workerRows(worker, 'equipment')}<p class="dim">${t('unit.equipment.note')}</p><ul class="ld-rows">${SLOTS.map((k) => row(`<i class="ld-slot"></i>${t(`slot.${k}`)}`, `<span class="dim">${t('unit.empty')}</span>`)).join('')}</ul>`,
  skills: () => `${workerRows(worker, 'skills')}<p class="dim">${t('unit.skills.note')}</p><ul class="ld-rows">${SKILLS.map((k) => row(t(`skill.${k}`), 0)).join('')}</ul>`,
  auto: () => `<ul class="ld-rows">${row(`<span><b>${t('unit.auto.retreat')}</b><br><span class="dim">${t('unit.auto.retreat.d')}</span></span>`, `<span class="dim">${t('unit.auto.off')}</span>`)}</ul><p class="dim">${t('unit.auto.note')}</p>`,
  happiness: (at, w) => {
    if (at && !w) return `<p class="dim">${t(world === false ? 'unit.offline' : 'unit.loading')}</p>`;
    return `<ul class="ld-rows">${row(t('unit.happy.base'), `${BASE_HAPPINESS}%`)}${w ? row(t('unit.happy.weather', { name: w.name, temp: temp(w) }), signed(w.comfort)) : ''}
      ${row(t('unit.happy.sum'), `${BASE_HAPPINESS + (w?.comfort ?? 0)}%`, 'sum')}</ul><p class="dim">${t(w ? 'unit.happy.note' : 'unit.happy.noPlace')}</p>`;
  },
  cargo: () => `<p class="dim">${t('unit.cargo.none')}</p>`,
};

function unitPage(at) {
  const open = unitTab(location.hash), w = weatherAt(at);
  const happy = BASE_HAPPINESS + (w?.comfort ?? 0);
  return `<nav class="ld-crumbs"><a href="/lord">${esc(nm(lord.name))}</a> → ${t('unit.manage')}</nav>
    <div class="ld-unit"><div class="ld-side">
      <section class="ld-card ld-where"><b>${at ? link(at) : t('unit.where')}</b>${w ? `<span>${w.icon} ${temp(w)} °C</span>` : ''}<p id="place">${place(at)}</p></section>
      <section><h2>${t(lord.sex === 'f' ? 'unit.lady' : 'unit.lord')}</h2><p>${t('unit.about')}</p><p class="dim">${t('unit.speed', { s: STEP_SEC })}</p></section></div>
    <div class="ld-center"><div class="ld-portrait">${portraitOf(lord, t('unit.find1', { name: nm(lord.name) }))}</div>
      ${!at || w ? `<div class="ld-mood" role="img" aria-label="${t('unit.happy.sum')}: ${happy}%" title="${t('unit.happy.sum')}: ${happy}%"><span style="width:${happy}%"></span><b>${happy}%</b></div>` : ''}
      ${head()}<nav class="ld-links">${find(at)}</nav>
      <nav class="ld-tabs" aria-label="${t('unit.tabs')}">${UNIT_TABS.map(([k, icon]) => `<a href="#${k}" title="${t(`unit.t.${k}`)}" aria-label="${t(`unit.t.${k}`)}"${k === open ? ' aria-current="true"' : ''}>${icon}</a>`).join('')}</nav>
      <section class="ld-card ld-panel"><h2>${t(`unit.t.${open}`)}</h2>${PANELS[open](at, w)}</section></div></div>`;
}

let shown = '';
function render() {
  document.title = `${lord ? nm(lord.name) : t(manage ? 'unit.manage' : 'um.title')} — World of Rulers`;
  if (!lord) { root.innerHTML = `<p class="enc-empty">${t(status)}</p>`; return; }
  const at = whereIs(lord, got);
  shown = at ? `${at.x},${at.y},${at.walking}` : '';
  root.innerHTML = manage ? unitPage(at) : infoPage(at);
}

root.addEventListener('click', async (e) => {
  if (e.target.closest('[data-find]')) selectPawn(lord.id); // дальше открывается карта у лорда
  const pick = e.target.closest('[data-look]');
  if (pick && pick.getAttribute('aria-pressed') !== 'true') {
    for (const b of root.querySelectorAll('[data-look]')) b.disabled = true;
    pNote = '';
    try {
      await account.portraits.set(pick.dataset.look);
      lord = { ...lord, look: pick.dataset.look };
      portraits = portraits.map((p) => ({ ...p, current: p.look === pick.dataset.look }));
      dispatchEvent(new Event('wor:lord')); // миниатюра в верхней полосе
    } catch { pNote = t('portrait.err'); }
    render();
  }
});
addEventListener('hashchange', () => { render(); if (location.hash === '#portraits') document.getElementById('portraits')?.scrollIntoView({ block: 'start' }); }, { signal });
onLangChange(render, signal);
render();
/** Лорд этой страницы: свой — с местом на карте, чужой — как его видят все. */
async function load() {
  const own = () => Promise.all([account.lord.me(), account.portraits.list().catch(() => [])]);
  let l, list = portraits;
  if (other) { l = await account.lord.page(Number(other)); if (l?.mine) { [l, list] = await own(); l = { ...l, mine: true }; } } else [l, list] = await own();
  got = performance.now();
  lord = l; portraits = list;
}
const refresh = () => load().then(() => { status = other ? 'unit.gone' : 'unit.none'; }, () => { status = 'unit.error'; }).then(() => {
  if (signal?.aborted) return;
  render();
  if (location.hash === '#portraits') document.getElementById('portraits')?.scrollIntoView({ block: 'start' });
});
refresh();
if (manage) account.economy.worker().then((w) => { worker = w; if (!signal?.aborted) render(); }, () => { /* без сведений о работе страница прежняя */ });
if (manage) loadWorld().then((w) => { world = w; }, () => { world = false; }).then(() => { if (!signal?.aborted) render(); });
const timer = setInterval(() => { // лорд идёт: обновить место, а на новой клетке — и погоду
  if (!lord?.walk) return;
  const at = whereIs(lord, got);
  if (!at.left) { lord = { ...lord, walk: null }; render(); refresh(); return; }
  if (`${at.x},${at.y},${at.walking}` !== shown) render(); else document.getElementById('place').innerHTML = place(at);
}, 1000);
signal?.addEventListener('abort', () => clearInterval(timer), { once: true });
}
