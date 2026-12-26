// Страница «Что нового» (/news, открывает section.html) и короткий список последних изменений на начальной странице.
// Данные и тексты — js/news.js.
import { NEWS, entryText, loadSeen, saveSeen, unseen } from './news.js';
import { t, getLang, locale } from './i18n.js';
import { esc } from './common.js';

/** «24 декабря 2026» на языке интерфейса. */
export const newsDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(getLang() === 'en' ? 'en-GB' : locale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Одна запись целиком: дата, заголовок, абзацы, «Почему так» и «Что вам сделать». */
export function entryHtml(n, { fresh = false, tag = 'article', heading = 'h2' } = {}) {
  const x = entryText(n, getLang());
  return `<${tag} class="nw-item${fresh ? ' nw-fresh' : ''}" id="${esc(n.id)}">
    <p class="nw-meta"><time datetime="${esc(n.date)}">${esc(newsDate(n.date))}</time>${fresh ? ` <span class="nw-badge">${esc(t('news.new'))}</span>` : ''}</p>
    <${heading} class="nw-title">${esc(x.title)}</${heading}>
    ${x.text.map((p) => `<p>${esc(p)}</p>`).join('')}
    ${x.why ? `<p class="nw-why"><b>${esc(t('news.why'))}</b> ${esc(x.why)}</p>` : ''}
    ${x.todo ? `<p class="nw-todo"><b>${esc(t('news.todo'))}</b> ${esc(x.todo)}</p>` : ''}
  </${tag}>`;
}

let freshIds = null; // что было новым, когда игрок открыл страницу: отметка «Новое» не пропадает при смене языка
/** Страница /news: все записи, новые сверху; открытие страницы отмечает их прочитанными. */
export function renderNews(root) {
  if (!freshIds) freshIds = new Set(unseen(loadSeen()).map((n) => n.id));
  document.title = `${t('news.h')} — World of Rulers`;
  root.innerHTML = `<h1 class="enc-h">${esc(t('news.h'))}</h1>${NEWS.length
    ? `<div class="nw-list">${NEWS.map((n) => entryHtml(n, { fresh: freshIds.has(n.id) })).join('')}</div>`
    : `<p class="enc-empty">${esc(t('news.empty'))}</p>`}`;
  saveSeen(NEWS.map((n) => n.id));
  const id = decodeURIComponent(location.hash.slice(1));
  if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
}
/** Вызывать, когда игрок уходит со страницы: в следующий заход «Новое» считается заново. */
export const resetNewsPage = () => { freshIds = null; };

/** Последние записи на начальной странице: дата и заголовок-ссылка, затем «Все изменения». */
export function newsBlockHtml(max = 3) {
  const fresh = new Set(unseen(loadSeen()).map((n) => n.id));
  return `${NEWS.slice(0, max).map((n) => `<article class="st-topic nw-short">
      <a class="st-topic-t" href="/news#${esc(n.id)}">${esc(entryText(n, getLang()).title)}</a>
      <span><time datetime="${esc(n.date)}">${esc(newsDate(n.date))}</time>${fresh.has(n.id) ? ` <span class="nw-badge">${esc(t('news.new'))}</span>` : ''}</span>
    </article>`).join('')}<a class="nw-all" href="/news">${esc(t('news.all'))}</a>`;
}
