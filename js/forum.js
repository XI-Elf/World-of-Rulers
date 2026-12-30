// Форум (forum.html): /forum — два раздела, /forum/world и /forum/game — темы раздела, /forum/new/<раздел> — новая тема,
// /forum/t/<номер> — тема с ответами. Читают все, пишут вошедшие игроки; записи подписаны лордом.
// Переходы внутри форума без перезагрузки (history). Данные — функции forum_* сервера (js/account.js, миграция 0004).
import { SECTIONS, PAGE_SIZE, TITLE_MAX, BODY_MAX, FORUM_STRINGS, parseForum, topicPath, pagesOf, bodyParts } from './forumstrings.js';
import './encsections.js'; // подпись «Карта» для кнопки «←» на телефоне
import { account } from './account.js';
import { accountError } from './accountstrings.js';
import { lordMiniature } from './lordart.js';
import { t, plural, LANGS, getLang, locale, initPage, onLangChange } from './i18n.js';
import { nm } from './translit.js';

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
// signal отменяется, когда игрок уходит из раздела: им снимаются подписки на window/document и язык.
// Тело функции нарочно без лишнего отступа — так правки других задач в этом файле не конфликтуют.
export default async function mount({ signal } = {}) {

initPage();

const root = document.getElementById('page');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const link = (href, cls, html) => `<a class="${cls}" href="${href}" data-nav>${html}</a>`;
const when = (iso) => `<time datetime="${esc(iso)}">${esc(new Date(iso).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }))}</time>`;
const langName = (code) => LANGS.find((l) => l.code === code)?.name ?? code;
const failText = (e) => { const k = `forum.err.${e?.code}`; return FORUM_STRINGS.en[k] ? t(k) : accountError(e?.code); };

// Фильтр по языку тем помнится между заходами; '' — все языки.
const LANG_KEY = 'wor-forum-lang';
let topicLang = '';
try { const v = localStorage.getItem(LANG_KEY); if (LANGS.some((l) => l.code === v)) topicLang = v; } catch { /* приватный режим */ }

// Неотправленный текст не пропадает при переходе на вход или случайном уходе со страницы.
const draft = {
  get: (k) => { try { return JSON.parse(sessionStorage.getItem(`wor-draft:${k}`) || 'null') ?? {}; } catch { return {}; } },
  set: (k, v) => { try { sessionStorage.setItem(`wor-draft:${k}`, JSON.stringify(v)); } catch { /* без черновика */ } },
  drop: (k) => { try { sessionStorage.removeItem(`wor-draft:${k}`); } catch { /* нечего удалять */ } },
};

let me = { moderator: false, has_lord: false };
let view = null;   // открытая страница: parseForum + загруженные данные
let shown = '';    // адрес открытой страницы, без #
let ticket = 0;    // ответ для уже покинутой страницы не показывается

const face = (x) => (x.author && x.look && lordMiniature(x.look, x.sex)) || '<span class="fo-noface"></span>';
const who = (x) => (x.author ? `<b>${esc(nm(x.author))}</b> <span class="fo-house">${esc(t('forum.house', { house: nm(x.house) }))}</span>` : `<b>${t('forum.nobody')}</b>`);
const signIn = () => `<a class="fo-btn" href="/?next=${encodeURIComponent(location.pathname + location.search)}">${t('forum.signin')}</a>`;

const topicRow = (x) => `<li class="fo-row">
  <span class="fo-face">${face(x)}</span>
  <div class="fo-row-t">${link(topicPath(x.id), 'fo-title', esc(x.title))}
    <span class="fo-meta">${x.pinned ? `<i class="fo-tag">${t('forum.pinned')}</i>` : ''}${x.closed ? `<i class="fo-tag">${t('forum.closed')}</i>` : ''}${who(x)} · <span title="${esc(langName(x.lang))}">${x.lang.toUpperCase()}</span></span></div>
  <div class="fo-row-n"><span>${x.replies} ${plural(x.replies, 'pl.reply')}</span>${x.replies ? `<span>${t('forum.last', { when: when(x.last_post_at) })}</span>` : when(x.created_at)}</div>
</li>`;
const topicList = (rows) => (rows.length ? `<ul class="fo-list">${rows.map(topicRow).join('')}</ul>` : `<p class="enc-empty">${t('forum.none')}</p>`);

function pager(base, page, pages) {
  if (pages < 2) return '';
  const show = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages);
  let prev = 0;
  return `<nav class="fo-pages" aria-label="${t('forum.pages')}">${show.map((n) => {
    const gap = n - prev > 1 ? '<span>…</span>' : '';
    prev = n;
    return gap + (n === page ? `<b aria-current="page">${n}</b>` : link(n > 1 ? `${base}?p=${n}` : base, '', n));
  }).join('')}</nav>`;
}

function homeHtml(v) {
  return `<h1 class="enc-h">${t('nav.forum')}</h1>${SECTIONS.map((s, i) => `<section class="fo-sec">
    <h2>${link(`/forum/${s}`, '', t(`forum.${s}`))}</h2><p class="fo-about">${t(`forum.${s}.p`)}</p>
    ${topicList(v.lists[i])}${v.lists[i].length ? link(`/forum/${s}`, 'fo-more', `${t('forum.all')} →`) : link(`/forum/new/${s}`, 'fo-more', `${t('forum.new')} →`)}</section>`).join('')}`;
}

function sectionHtml(v) {
  return `${link('/forum', 'enc-back', `← ${t('forum.toForum')}`)}<h1 class="enc-h">${t(`forum.${v.section}`)}</h1><p class="fo-about">${t(`forum.${v.section}.p`)}</p>
    <div class="fo-bar"><select id="fo-lang" aria-label="${t('forum.lang')}"><option value="">${t('forum.anyLang')}</option>${LANGS.map((l) => `<option value="${l.code}"${l.code === topicLang ? ' selected' : ''}>${l.name}</option>`).join('')}</select>
    ${link(`/forum/new/${v.section}`, 'fo-btn', t('forum.new'))}</div>
    ${topicList(v.rows)}${pager(`/forum/${v.section}`, v.page, pagesOf(v.rows[0]?.total ?? 0))}`;
}

const bodyField = (value) => `<textarea name="body" required maxlength="${BODY_MAX}" rows="7">${esc(value)}</textarea>`;
const message = '<p class="fo-msg" role="alert" hidden></p>';

function newHtml(v) {
  const head = `${link(`/forum/${v.section}`, 'enc-back', `← ${t(`forum.${v.section}`)}`)}<h1 class="enc-h">${t('forum.new')}</h1>`;
  if (!account.session) return `${head}<p class="fo-center">${signIn()}</p>`;
  if (!me.has_lord) return `${head}<p class="enc-empty">${t('forum.err.no_lord')}</p>`;
  const d = draft.get(`new:${v.section}`), lang = d.lang ?? getLang();
  return `${head}<form class="fo-form" data-form="new" data-draft="new:${v.section}">
    <label><span>${t('forum.title')}</span><input name="title" required minlength="3" maxlength="${TITLE_MAX}" autocomplete="off" value="${esc(d.title ?? '')}"></label>
    <label><span>${t('forum.lang')}</span><select name="lang">${LANGS.map((l) => `<option value="${l.code}"${l.code === lang ? ' selected' : ''}>${l.name}</option>`).join('')}</select></label>
    <label><span>${t('forum.text')}</span>${bodyField(d.body ?? '')}</label><p class="fo-hint">${t('forum.text.hint')}</p>
    ${message}<button class="fo-btn" type="submit">${t('forum.publish')}</button></form>`;
}

const textHtml = (body) => bodyParts(body).map((p) => (p.href ? `<a href="${p.href}">${esc(p.text)}</a>` : esc(p.text))).join('');

function postHtml(p, topic) {
  const write = p.mine && !p.removed && !topic.closed;
  const tools = p.removed ? '' : `${write ? `<button type="button" data-act="edit">${t('forum.edit')}</button>` : ''}${p.mine || me.moderator ? `<button type="button" data-act="remove">${t('forum.remove')}</button>` : ''}`;
  return `<article class="fo-post" id="p${p.id}" data-post="${p.id}"><span class="fo-face">${face(p)}</span><div class="fo-post-b">
    <header>${who(p)}${p.staff ? `<i class="fo-tag fo-staff">${t('forum.staff')}</i>` : ''}<span class="fo-when">${when(p.created_at)}${p.edited_at && !p.removed ? ` · ${t('forum.edited')}` : ''}</span></header>
    ${p.removed ? `<p class="fo-removed">${t('forum.removed')}</p>` : `<div class="fo-text">${textHtml(p.body)}</div>`}
    ${tools ? `<div class="fo-tools">${tools}</div>` : ''}${message}</div></article>`;
}

function topicHtml(v) {
  const x = v.topic, pages = pagesOf(x.posts);
  const mod = me.moderator ? `<div class="fo-tools fo-mod" data-mod><button type="button" data-act="${x.pinned ? 'unpin' : 'pin'}">${t(x.pinned ? 'forum.unpin' : 'forum.pin')}</button><button type="button" data-act="${x.closed ? 'open' : 'close'}">${t(x.closed ? 'forum.open' : 'forum.close')}</button><button type="button" data-act="hide">${t('forum.hide')}</button>${message}</div>` : '';
  const reply = x.closed ? `<p class="enc-empty">${t('forum.closed.p')}</p>`
    : !account.session ? `<p class="fo-center">${signIn()}</p>`
      : !me.has_lord ? `<p class="enc-empty">${t('forum.err.no_lord')}</p>`
        : `<form class="fo-form" data-form="reply" data-draft="reply:${x.id}"><label><span>${t('forum.reply')}</span>${bodyField(draft.get(`reply:${x.id}`).body ?? '')}</label>${message}<button class="fo-btn" type="submit">${t('forum.send')}</button></form>`;
  return `${link(`/forum/${x.section}`, 'enc-back', `← ${t(`forum.${x.section}`)}`)}<h1 class="enc-h fo-h" lang="${x.lang}">${esc(x.title)}</h1>
    ${x.pinned || x.closed ? `<p class="fo-center">${x.pinned ? `<i class="fo-tag">${t('forum.pinned')}</i>` : ''}${x.closed ? `<i class="fo-tag">${t('forum.closed')}</i>` : ''}</p>` : ''}${mod}
    <div class="fo-posts" lang="${x.lang}">${v.posts.map((p) => postHtml(p, x)).join('')}</div>${pager(topicPath(x.id), v.page, pages)}${reply}`;
}

const HTML = { home: homeHtml, section: sectionHtml, new: newHtml, topic: topicHtml };
const TITLE = { home: () => t('nav.forum'), section: (v) => t(`forum.${v.section}`), new: () => t('forum.new'), topic: (v) => v.topic.title };

function draw() {
  if (!view) return;
  if (view.error || view.view === 'none') {
    const text = view.error ? failText(view.error) : t(view.missing ? 'forum.notFound' : 'forum.noPage');
    root.innerHTML = `${link('/forum', 'enc-back', `← ${t('forum.toForum')}`)}<p class="enc-empty">${esc(text)}</p>${view.error ? `<p class="fo-center"><button class="fo-btn" type="button" id="fo-retry">${t('forum.retry')}</button></p>` : ''}`;
    document.title = `${t('nav.forum')} — World of Rulers`;
    return;
  }
  root.innerHTML = HTML[view.view](view);
  document.title = `${TITLE[view.view](view)} — World of Rulers`;
}

async function fetchView(v) {
  const f = account.forum;
  const asked = account.session ? f.me().catch(() => null) : null; // вместе со страницей, а не перед ней
  if (v.view === 'home') v.lists = await Promise.all(SECTIONS.map((s) => f.list(s, null, 1, 5)));
  if (v.view === 'section') v.rows = await f.list(v.section, topicLang || null, v.page, PAGE_SIZE);
  if (v.view === 'topic') {
    [v.topic, v.posts] = await Promise.all([f.topic(v.id), f.posts(v.id, v.page)]);
    if (!v.topic) return { view: 'none', missing: true };
  }
  me = (await asked) || { moderator: false, has_lord: false };
  return v;
}

/** Загрузить страницу по адресу. quiet — обновить на месте, без «Загрузка…». */
async function load({ quiet = false } = {}) {
  const mine = ++ticket;
  shown = location.pathname + location.search;
  const v = parseForum(location.pathname, location.search);
  if (!quiet) { view = null; root.innerHTML = `<p class="enc-empty">${t('forum.loading')}</p>`; }
  let done;
  try { done = await fetchView(v); } catch (error) { done = { ...v, error }; }
  if (mine !== ticket) return;
  view = done;
  draw();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
function go(href, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', href);
  scrollTo(0, 0);
  return load();
}

function say(box, error) {
  const p = box?.querySelector('.fo-msg');
  if (p) { p.hidden = !error; p.textContent = error ? failText(error) : ''; }
}
/** Запрос с кнопки: пока идёт, кнопки блока выключены; ошибка — рядом с ними. */
async function run(box, job) {
  const buttons = [...box.querySelectorAll('button')].filter((b) => !b.disabled);
  for (const b of buttons) b.disabled = true;
  say(box, null);
  try { await job(); } catch (error) { say(box, error); } finally { for (const b of buttons) b.disabled = false; }
}

const saveDraft = (form) => form.dataset.draft && draft.set(form.dataset.draft, Object.fromEntries(new FormData(form)));
root.addEventListener('input', (e) => { const f = e.target.closest('form[data-draft]'); if (f) saveDraft(f); });
root.addEventListener('change', (e) => {
  if (e.target.id !== 'fo-lang') return;
  topicLang = e.target.value;
  try { localStorage.setItem(LANG_KEY, topicLang); } catch { /* приватный режим */ }
  go(location.pathname, true);
});

root.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form)), v = view;
  run(form, async () => {
    if (form.dataset.form === 'new') {
      const id = await account.forum.start(v.section, d.lang, d.title, d.body);
      draft.drop(form.dataset.draft);
      await go(topicPath(id), true);
    } else if (form.dataset.form === 'reply') {
      const id = await account.forum.reply(v.id, d.body);
      draft.drop(form.dataset.draft);
      const fresh = await account.forum.topic(v.id); // ответ — на последней странице, пока писали, могли ответить другие
      history.pushState(null, '', `${topicPath(v.id, pagesOf(fresh?.posts ?? 1))}#p${id}`);
      await load({ quiet: true });
    } else {
      await account.forum.edit(Number(form.closest('[data-post]').dataset.post), d.body);
      await load({ quiet: true });
    }
  });
});

/** Вопрос «Удалить навсегда?» на месте кнопок: без окна браузера. */
function askRemove(tools, job) {
  const kept = tools.innerHTML;
  tools.innerHTML = `<span>${t('forum.sure')}</span><button type="button" class="fo-danger" data-yes>${t('forum.yes')}</button><button type="button" data-no>${t('forum.no')}</button>${message}`;
  tools.querySelector('[data-no]').onclick = (e) => { e.stopPropagation(); tools.innerHTML = kept; };
  tools.querySelector('[data-yes]').onclick = (e) => { e.stopPropagation(); run(tools, job); };
  tools.querySelector('[data-no]').focus();
}

function act(btn) {
  const name = btn.dataset.act, tools = btn.closest('.fo-tools'), v = view, f = account.forum;
  if (btn.closest('[data-mod]')) {
    if (name === 'hide') askRemove(tools, async () => { await f.moderate(v.id, 'hide'); await go(`/forum/${v.topic.section}`); });
    else run(tools, async () => { await f.moderate(v.id, name); await load({ quiet: true }); });
    return;
  }
  const el = btn.closest('[data-post]'), id = Number(el.dataset.post);
  if (name === 'remove') {
    askRemove(tools, async () => { if (await f.remove(id)) await go(`/forum/${v.topic.section}`); else await load({ quiet: true }); });
  } else if (name === 'edit') {
    const form = document.createElement('form');
    form.className = 'fo-form';
    form.dataset.form = 'edit';
    form.innerHTML = `${bodyField(v.posts.find((p) => p.id === id).body)}${message}<div class="fo-tools"><button class="fo-btn" type="submit">${t('forum.save')}</button><button type="button" data-cancel>${t('forum.cancel')}</button></div>`;
    form.querySelector('[data-cancel]').onclick = draw;
    el.querySelector('.fo-text').replaceWith(form);
    tools.remove();
    form.elements.body.focus();
  }
}

root.addEventListener('click', (e) => {
  if (e.target.id === 'fo-retry') { load(); return; }
  const btn = e.target.closest('button[data-act]');
  if (btn) { act(btn); return; }
  const a = e.target.closest('a[data-nav]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
addEventListener('popstate', () => { if (location.pathname + location.search !== shown) load(); }, { signal });
onLangChange(draw, signal);
signal?.addEventListener('abort', account.onChange((s) => { if (!s) draw(); })); // сессия кончилась: вместо формы — «Войдите, чтобы писать», черновик цел
load();
}
