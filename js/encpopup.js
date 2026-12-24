// Всплывающее окно со статьёй энциклопедии: нажатие на «[…]» (a.more со ссылкой /encyclopedia/…)
// не уводит со страницы, а показывает название, картинку и полный текст; ссылка «Подробнее»
// открывает саму статью. Ссылка, для которой статьи нет, работает как обычно.
import { parsePath } from './enctree.js';
import { esc } from './common.js';
import { t } from './i18n.js';

let box = null;

function close() {
  if (!box) return;
  box.remove(); box = null;
  document.removeEventListener('keydown', onKey);
}
const onKey = (e) => { if (e.key === 'Escape') close(); };

function open(href, item) {
  close();
  const title = t(item.title);
  const pic = item.img ? `<img class="enc-pop-pic${item.contain ? ' contain' : ''}" src="${item.img}" alt="">` : '';
  box = document.createElement('div');
  box.className = 'enc-pop';
  box.innerHTML = `<div class="enc-pop-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <button type="button" class="enc-pop-x" aria-label="${esc(t('enc.close'))}">×</button>
    <h2>${title}</h2>${pic}<p>${t(item.text)}</p>
    <a class="enc-pop-more" href="${href}">${t('enc.more')} →</a></div>`;
  box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('.enc-pop-x')) close(); });
  document.body.append(box);
  document.addEventListener('keydown', onKey);
  box.querySelector('.enc-pop-x').focus({ preventScroll: true });
}

/** Перехватывать «[…]» внутри root (сам root остаётся, содержимое может меняться). */
export function mountEncPopup(root) {
  root.addEventListener('click', (e) => {
    const a = e.target.closest('a.more');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    const href = a.getAttribute('href') || '';
    const { item } = parsePath(new URL(href, location.href).pathname);
    if (!item) return;
    e.preventDefault();
    open(href, item);
  });
}
addEventListener('wor:navigate', close); // переход в другой раздел (js/router.js)
