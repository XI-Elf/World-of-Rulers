// Гербовник (/armorial): база фамилий — все дома игроков плиткой по три в ряд, у каждого герб и фамилия;
// нажатие ведёт на страницу дома /armorial/<фамилия>: герб, члены дома (ссылки на страницы лордов) и домены дома
// (ссылки на страницы доменов). Гербов у домов пока нет — показывается пустой щит, ничего не выдумывается
// (просьба автора, 26.12.2026). Страница дома — по образцу автора: дата основания, персонажи с титулами (глава
// каждого своего поселения — из данных, ничего не выдумывается), ряд портретов, ряд доменов со щитами. Данные — миграции 20261226113426_armorial и 20261226114142_house_titles (houses_list, house_page); домены видит только вошедший игрок.
import { account } from './account.js';
import { esc, fmt } from './common.js';
import { portraitOf } from './lordface.js';
import { t, locale } from './i18n.js';
import { nm } from './translit.js';
import './settlestrings.js'; // settle.level.*
import './settlementstrings.js'; // stl.house
import { DICT } from './i18n.js';

/** Адрес страницы дома. */
export const housePath = (house) => `/armorial/${encodeURIComponent(String(house ?? '').trim())}`;
/** Фамилия из адреса /armorial/<фамилия> или null (список домов). */
export function houseFromPath(pathname) {
  const m = /^\/armorial\/([^/]+)\/?$/.exec(pathname);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

const STRINGS = {
  en: {
    'arm.founded': 'Founded on {date}', 'arm.chars': 'Characters:', 'arm.head': 'head of {place}',
    'arm.count': 'Houses: {n}', 'arm.loading': 'Loading the houses…', 'arm.error': 'Could not load the Armorial. Please try again later.',
    'arm.noArms': 'The house has no coat of arms yet', 'arm.yours': 'your house', 'arm.back': '← Armorial',
    'arm.members': 'Members of the house', 'arm.domains': 'Domains of the house', 'arm.noDomains': 'The house has no domains yet.',
    'arm.guest': 'Domains are visible after you sign in to the game.', 'arm.notFound': 'There is no such house.',
    'arm.lord': 'Lord {name}',
  },
  uk: {
    'arm.founded': 'Засновано {date}', 'arm.chars': 'Персонажі:', 'arm.head': 'голова поселення {place}',
    'arm.count': 'Домів: {n}', 'arm.loading': 'Завантажуємо доми…', 'arm.error': 'Не вдалося завантажити Гербовник. Спробуйте пізніше.',
    'arm.noArms': 'Герба в дому поки немає', 'arm.yours': 'ваш дім', 'arm.back': '← Гербовник',
    'arm.members': 'Члени дому', 'arm.domains': 'Домени дому', 'arm.noDomains': 'У дому поки немає доменів.',
    'arm.guest': 'Домени видно після входу в гру.', 'arm.notFound': 'Такого дому немає.',
    'arm.lord': 'Лорд {name}',
  },
  ru: {
    'arm.founded': 'Основан {date}', 'arm.chars': 'Персонажи:', 'arm.head': 'глава поселения {place}',
    'arm.count': 'Домов: {n}', 'arm.loading': 'Загружаем дома…', 'arm.error': 'Не удалось загрузить Гербовник. Попробуйте позже.',
    'arm.noArms': 'Герба у дома пока нет', 'arm.yours': 'ваш дом', 'arm.back': '← Гербовник',
    'arm.members': 'Члены дома', 'arm.domains': 'Домены дома', 'arm.noDomains': 'У дома пока нет доменов.',
    'arm.guest': 'Домены видны после входа в игру.', 'arm.notFound': 'Такого дома нет.',
    'arm.lord': 'Лорд {name}',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

/** Пустой щит: место для герба дома. */
const shield = (cls = 'arm-shield') => `<svg class="${cls}" viewBox="0 0 100 120" role="img" aria-label="${esc(t('arm.noArms'))}"><title>${esc(t('arm.noArms'))}</title>
  <path class="rim" d="M6 6h88v46c0 34-20 54-44 62C26 106 6 86 6 52z"/></svg>`;

let list = null, listFailed = false; // список домов: один раз за заход в раздел
const pages = new Map(); // фамилия (в нижнем регистре) -> страница дома, или 'error'
let root = null, gen = 0;

const note = (key) => `<p class="enc-empty">${esc(t(key))}</p>`;

function listHtml() {
  const head = `<h1 class="enc-h">${esc(t('nav.armorial'))}</h1>`;
  if (listFailed) return head + note('arm.error');
  if (!list) return head + note('arm.loading');
  if (!list.length) return head + note('page.empty');
  return `${head}<div class="enc-sub">${esc(t('arm.count', { n: fmt(list.length) }))}</div>
    <div class="arm-grid">${list.map((h) => `<a class="arm-tile${h.mine ? ' mine' : ''}" href="${housePath(h.house)}">${shield()}
      <b>${esc(nm(h.house))}</b>${h.mine ? `<small>${esc(t('arm.yours'))}</small>` : ''}</a>`).join('')}</div>`;
}

const date = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
const lordLink = (m) => `<a href="/lord/${Number(m.id)}">${esc(nm(m.name))}</a>`;
const domainLink = (d) => `<a href="/settlement/${Number(d.id)}">${esc(nm(d.name))}</a>`;

function houseHtml(name) {
  const back = `<a class="enc-back" href="/armorial">${esc(t('arm.back'))}</a>`;
  const p = pages.get(name.toLowerCase());
  if (p === undefined) return back + note('arm.loading');
  if (p === 'error') return back + note('arm.error');
  if (!p) return back + note('arm.notFound');
  const doms = p.domains ?? [];
  // «Хельга, глава поселения Bauglirstead; Hrolf.» — титулы только из поселений, которые лорд держит
  const chars = p.members.map((m) => [lordLink(m), ...doms.filter((d) => d.lord_id === m.id).map((d) => t('arm.head', { place: domainLink(d) }))].join(', ')).join('; ');
  const faces = p.members.map((m) => `<a class="arm-face" href="/lord/${Number(m.id)}">${portraitOf(m)}<b>${esc(nm(m.name))}</b></a>`).join('');
  const domains = p.domains == null ? note('arm.guest') : !doms.length ? note('arm.noDomains')
    : `<div class="arm-row">${doms.map((d) => `<a class="arm-dom" href="/settlement/${Number(d.id)}">${shield()}<b>${esc(nm(d.name))}</b>
        <small>${esc(t(`settle.level.${d.level || 1}`))}</small></a>`).join('')}</div>`;
  return `${back}<section class="arm-card arm-head">${shield('arm-shield big')}<h1 class="enc-h">${esc(t('stl.house', { name: nm(p.house) }))}</h1>
    ${p.founded ? `<p class="arm-founded">${esc(t('arm.founded', { date: date(p.founded) }))}</p>` : ''}
    <p class="arm-chars"><b>${esc(t('arm.chars'))}</b> ${chars}.</p>${p.mine ? `<p class="enc-sub">${esc(t('arm.yours'))}</p>` : ''}</section>
    <section class="arm-card"><h2 class="arm-h">${esc(t('arm.members'))}</h2><div class="arm-row">${faces}</div></section>
    <section class="arm-card"><h2 class="arm-h">${esc(t('arm.domains'))}</h2>${domains}</section>`;
}

function draw() {
  if (!root) return;
  const name = houseFromPath(location.pathname);
  if (name) document.title = `${t('stl.house', { name: nm(name) })} — ${t('nav.armorial')} — World of Rulers`;
  root.innerHTML = name ? houseHtml(name) : listHtml();
}

/** Рисует Гербовник или страницу дома в el (по адресу); повторный вызов — перерисовка (смена языка). */
export function renderArmorial(el, signal) {
  const fresh = root !== el;
  root = el;
  if (fresh) { list = null; listFailed = false; pages.clear(); signal?.addEventListener('abort', () => { root = null; gen++; }, { once: true }); }
  draw();
  const my = gen, name = houseFromPath(location.pathname);
  if (name && !pages.has(name.toLowerCase())) {
    account.houses.page(name).then((p) => { pages.set(name.toLowerCase(), p ?? null); }, () => { pages.set(name.toLowerCase(), 'error'); })
      .then(() => { if (my === gen) draw(); });
  } else if (!name && !list && !listFailed) {
    account.houses.list().then((l) => { list = l; }, () => { listFailed = true; }).then(() => { if (my === gen) draw(); });
  }
}
