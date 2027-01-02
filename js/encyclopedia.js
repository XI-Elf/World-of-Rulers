// Энциклопедия: /encyclopedia — список разделов; /encyclopedia/<раздел> — вступление и подразделы;
// /encyclopedia/<раздел>/<подраздел> — список (картинка, название, коротко);
// /encyclopedia/<раздел>/<подраздел>/<предмет> — страница предмета (картинка и полный текст).
// Переходы внутри страницы без перезагрузки (history), кнопка «назад» браузера работает.
import { ALMANAC, SECTIONS } from './encsections.js';
import { TREE, parsePath, firstSentence } from './enctree.js';
import { esc } from './common.js';
import { t, initPage, onLangChange, DICT, getLang, locale } from './i18n.js';
import { dataItems, article, extraFor, loadMeta, writtenPics } from './encdata.js';
import { fitBlock } from './encfit.js';
import { loadRules, isToday, dateText } from './holidays.js';

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
// signal отменяется, когда игрок уходит из раздела: им снимаются подписки на window/document и язык.
// Тело функции нарочно без лишнего отступа — так правки других задач в этом файле не конфликтуют.
export default async function mount({ signal } = {}) {

initPage();

const root = document.getElementById('enc');
const link = (href, cls, html) => `<a class="${cls}" href="${href}" data-nav>${html}</a>`;
const back = (href, label) => link(href, 'enc-back', `← ${esc(label)}`);
const pic = (item, big) => {
  const src = big ? item.img : item.thumb;
  return src
    ? `<img class="${big ? 'enc-pic' : 'enc-thumb'}${item.contain ? ' enc-contain' : ''}" src="${src}" alt="" loading="lazy">`
    : `<div class="${big ? 'enc-pic' : 'enc-thumb'} enc-none" style="background:${item.swatch}">${big ? `<span>${t('enc.noPicture')}</span>` : ''}</div>`;
};

// вверху раздела на ПК картинки крупные, поэтому там берётся полная, а не значок 96×96 (автор, 01.01.2027)
const shot = (i) => (i.img ? `<picture><source media="(min-width:761px)" srcset="${i.img}">${pic(i)}</picture>` : pic(i));

function sectionPage(sec) {
  const node = TREE[sec];
  if (!node) return `<p class="enc-empty">${t('enc.empty')}</p>`;
  const shots = node.subs.map((s) => s.items.find((i) => i.thumb)).filter(Boolean).slice(0, 3); // по одной из подразделов
  const intro = DICT[getLang()][node.intro] ?? DICT.en[node.intro];
  return `${shots.length ? `<div class="enc-strip">${shots.map(shot).join('')}</div>` : ''}
    ${intro ? `<p class="enc-intro">${intro}</p>` : ''}
    ${node.subs.map((s) => link(`/encyclopedia/${sec}/${s.key}`, 'enc-btn', t(`enc.sub.${s.key}`))).join('')}`;
}

// строки списка: написанные статьи (ключи словаря) и статьи справочника (готовый текст, js/encdata.js)
const row = (sec, sub, i) => link(`/encyclopedia/${sec}/${sub.key}/${i.key}`, 'enc-row', i.data
  ? `${pic(i)}<span class="enc-row-t"><b>${esc(i.title)}</b>${i.rule ? holRow(i.rule) : ''}<span>${esc(i.short || '')}</span></span>`
  : `${pic(i)}<span class="enc-row-t"><b>${t(i.title)}</b><span>${firstSentence(t(i.text), t(i.title))}</span></span>`);
// праздник альманаха: дата по обычному календарю и «сегодня» (js/holidays.js)
const holRow = (rule) => `<span class="enc-hol">${esc(dateText(rule, t, locale()))}${isToday(rule) ? ` <em class="enc-hol-now">${t('hol.today')}</em>` : ''}</span>`;
const holLine = (rule) => (rule ? `<p class="enc-text enc-hol-line"><b>${t('hol.date')}:</b> ${holRow(rule)}</p>` : '');
// у написанной статьи без своей картинки в списке — значок автора из справочника (enc/written.json)
let pics = {};
const withPic = (sec, sub, i) => (i.thumb || i.data || !pics[`${sec}/${sub.key}/${i.key}`]?.thumb ? i : { ...i, thumb: pics[`${sec}/${sub.key}/${i.key}`].thumb });
const subPage = (sec, sub, extra) => {
  const all = [...sub.items.map((i) => withPic(sec, sub, i)), ...extra];
  return all.length ? `<div class="enc-list">${all.map((i) => row(sec, sub, i)).join('')}</div>` : `<p class="enc-empty">${t('enc.empty')}</p>`;
};

const refBlock = (h) => (h ? `<div class="enc-text e50"><h2 class="e50-h2">${t('enc.ref')}</h2>${h}</div>` : '');
// картинка статьи справочника: полное фото, а пока его нет — значок автора (96×96) по центру
const art = (a) => (a?.img ? `<img class="enc-photo" src="${a.img}" alt="" loading="lazy">`
  : a?.icon ? `<img class="enc-icon" src="${a.icon}" alt="" width="96" height="96">` : '');
// у написанной статьи своя картинка; если её нет — картинка автора из справочника
const itemPage = (item, ref) => `${item.img || !(ref?.img || ref?.icon) ? pic(item, true) : art(ref)}<p class="enc-text">${t(item.text)}</p>${refBlock(ref?.html)}`;
const dataPage = (a, rule) => `${art(a)}${holLine(rule)}<div class="enc-text e50">${a.html}</div>`;

let seq = 0;
async function render() {
  const n = ++seq;
  let p = parsePath(location.pathname);
  // статья справочника: адрес /encyclopedia/<раздел>/<подраздел>/<адрес статьи>
  const lang = getLang();
  const [extra, data, , wp, hol] = await Promise.all([
    p.sub?.data ? dataItems(p.section, p.sub.key, lang) : [],
    p.slug ? article(p.slug, lang) : null,
    p.section === 'skills' && !p.sub ? loadMeta(lang) : null,
    p.sub ? writtenPics() : null,
    p.section === ALMANAC ? loadRules() : {},
  ]);
  pics = wp || {};
  const ref = p.item ? await extraFor(p.section, p.sub.key, p.item.key, lang) : null;
  if (n !== seq) return; // пока грузилось, игрок ушёл на другую страницу
  if (p.slug && (!data || !extra.some((i) => i.key === p.slug))) p = { ...p, slug: null, path: p.path.replace(/\/[^/]+$/, '') };
  if (p.path !== location.pathname) history.replaceState(null, '', p.path);
  const { section: sec, sub, item, slug } = p;
  const title = item ? t(item.title) : slug ? data.title : sub ? t(`enc.sub.${sub.key}`) : sec ? t(`enc.${sec}`) : null;
  document.title = title ? `${title} — ${t('enc.pageTitle')}` : t('enc.pageTitle');
  if (!sec) {
    root.innerHTML = `<h1 class="enc-h">${t('enc.title')}</h1>
      ${link(`/encyclopedia/${ALMANAC}`, 'enc-btn', t(`enc.${ALMANAC}`))}
      <div class="enc-sub">${t('enc.sections')}</div>
      ${SECTIONS.map((k) => link(`/encyclopedia/${k}`, 'enc-btn', t(`enc.${k}`))).join('')}`;
    return;
  }
  const up = item || slug ? back(`/encyclopedia/${sec}/${sub.key}`, t(`enc.sub.${sub.key}`))
    : sub ? back(`/encyclopedia/${sec}`, t(`enc.${sec}`))
      : link('/encyclopedia', 'enc-back', t('enc.back'));
  root.innerHTML = `${up}<h1 class="enc-h">${slug ? esc(title) : title}</h1>${item ? itemPage(item, ref) : slug ? dataPage(data, hol?.[slug]) : sub ? subPage(sec, sub, extra) : sectionPage(sec)}`;
  // постройка: можно ли строить там, где стоит пешка игрока (js/encfit.js)
  if (sec === 'buildings' && (item || slug)) fitBlock(p.path).then((h) => { if (h && n === seq) root.insertAdjacentHTML('beforeend', h); }).catch(() => { /* без таблички */ });
}

root.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  // ссылки внутри статей справочника ведут и в другие разделы — это тоже переход внутри страницы
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  history.pushState(null, '', a.getAttribute('href'));
  render();
  scrollTo(0, 0);
});
addEventListener('popstate', render, { signal });
onLangChange(render, signal);
render();
}
