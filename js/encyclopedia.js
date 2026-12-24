// Энциклопедия: /encyclopedia — список разделов; /encyclopedia/<раздел> — вступление и подразделы;
// /encyclopedia/<раздел>/<подраздел> — список (картинка, название, коротко);
// /encyclopedia/<раздел>/<подраздел>/<предмет> — страница предмета (картинка и полный текст).
// Переходы внутри страницы без перезагрузки (history), кнопка «назад» браузера работает.
import { ALMANAC, SECTIONS } from './encsections.js';
import { TREE, parsePath, firstSentence } from './enctree.js';
import { esc } from './common.js';
import { t, initPage, onLangChange } from './i18n.js';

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

function sectionPage(sec) {
  const node = TREE[sec];
  if (!node) return `<p class="enc-empty">${t('enc.empty')}</p>`;
  const shots = node.subs.map((s) => s.items.find((i) => i.thumb)).filter(Boolean).slice(0, 3); // по одной из подразделов
  return `${shots.length ? `<div class="enc-strip">${shots.map((i) => pic(i)).join('')}</div>` : ''}
    <p class="enc-intro">${t(node.intro)}</p>
    ${node.subs.map((s) => link(`/encyclopedia/${sec}/${s.key}`, 'enc-btn', t(`enc.sub.${s.key}`))).join('')}`;
}

const subPage = (sec, sub) => `<div class="enc-list">${sub.items.map((i) => link(`/encyclopedia/${sec}/${sub.key}/${i.key}`, 'enc-row',
  `${pic(i)}<span class="enc-row-t"><b>${t(i.title)}</b><span>${firstSentence(t(i.text), t(i.title))}</span></span>`)).join('')}</div>`;

const itemPage = (item) => `${pic(item, true)}<p class="enc-text">${t(item.text)}</p>`;

function render() {
  const p = parsePath(location.pathname);
  if (p.path !== location.pathname) history.replaceState(null, '', p.path);
  const { section: sec, sub, item } = p;
  const title = item ? t(item.title) : sub ? t(`enc.sub.${sub.key}`) : sec ? t(`enc.${sec}`) : null;
  document.title = title ? `${title} — ${t('enc.pageTitle')}` : t('enc.pageTitle');
  if (!sec) {
    root.innerHTML = `<h1 class="enc-h">${t('enc.title')}</h1>
      ${link(`/encyclopedia/${ALMANAC}`, 'enc-btn', t(`enc.${ALMANAC}`))}
      <div class="enc-sub">${t('enc.sections')}</div>
      ${SECTIONS.map((k) => link(`/encyclopedia/${k}`, 'enc-btn', t(`enc.${k}`))).join('')}`;
    return;
  }
  const up = item ? back(`/encyclopedia/${sec}/${sub.key}`, t(`enc.sub.${sub.key}`))
    : sub ? back(`/encyclopedia/${sec}`, t(`enc.${sec}`))
      : link('/encyclopedia', 'enc-back', t('enc.back'));
  root.innerHTML = `${up}<h1 class="enc-h">${title}</h1>${item ? itemPage(item) : sub ? subPage(sec, sub) : sectionPage(sec)}`;
}

root.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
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
