// Форум (forum.html): /forum — два раздела, /forum/world и /forum/game — темы раздела, /forum/new/<раздел> — новая тема,
// /forum/t/<номер> — тема с ответами. Читают все, пишут вошедшие игроки; записи подписаны лордом.
// Переходы внутри форума без перезагрузки (history). Данные — функции forum_* сервера (js/account.js, миграция 0004).
import { SECTIONS, PAGE_SIZE, TITLE_MAX, BODY_MAX, FORUM_STRINGS, parseForum, topicPath, pagesOf } from './forumstrings.js';
import './encsections.js'; // подпись «Карта» для кнопки «←» на телефоне
import { account } from './account.js';
import { accountError } from './accountstrings.js';
import { lordMiniature } from './lordart.js';
import { t, plural, LANGS, getLang, locale, initPage, onLangChange } from './i18n.js';
import { nm } from './translit.js';
import { badLinks, hideBadLinks } from './forumlinks.js';
import './legalstrings.js';
import { RULES_VERSION } from './legaltext.js';
import { OWN_HOSTS, inlineParts, textBlocks, withoutQuotes, quoteOf, detectLang, relWhen, emphasis, applyFormat } from './forumtext.js';

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
// signal отменяется, когда игрок уходит из раздела: им снимаются подписки на window/document и язык.
// Тело функции нарочно без лишнего отступа — так правки других задач в этом файле не конфликтуют.
export default async function mount({ signal } = {}) {

initPage();

const root = document.getElementById('page');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const link = (href, cls, html) => `<a class="${cls}" href="${href}" data-nav>${html}</a>`;
const fullDate = (iso) => new Date(iso).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
// «3 мин. назад», «вчера в 14:17», потом полная дата; полная дата — всегда в подсказке. Обновляется само (tick ниже).
function relText(iso) {
  const r = relWhen(iso);
  if (r.kind === 'now') return t('forum.justNow');
  if (r.kind === 'min') return new Intl.RelativeTimeFormat(locale(), { style: 'short' }).format(-Math.max(1, r.minutes), 'minute');
  if (r.kind === 'today' || r.kind === 'yesterday') return t(`forum.${r.kind}`, { time: r.time });
  return fullDate(iso);
}
const when = (iso) => `<time datetime="${esc(iso)}" title="${esc(fullDate(iso))}" data-rel>${esc(relText(iso))}</time>`;
const tick = () => { for (const el of root.querySelectorAll('time[data-rel]')) { const s = relText(el.getAttribute('datetime')); if (el.textContent !== s) el.textContent = s; } };
const timer = setInterval(tick, 30e3);
signal?.addEventListener('abort', () => clearInterval(timer));
/** Хлебные крошки: [[адрес, подпись], …]; последняя — без адреса (открытая страница). */
const crumbs = (items) => `<nav class="fo-crumbs" aria-label="${esc(t('forum.crumbs'))}">${items.map(([href, label], i) => (i ? '<span aria-hidden="true">›</span>' : '')
  + (href ? link(href, '', esc(label)) : `<b aria-current="page">${esc(label)}</b>`)).join('')}</nav>`;
const toForum = () => ['/forum', t('forum.toForum')];
const toSection = (s) => [`/forum/${s}`, t(`forum.${s}`)];
const HOSTS = [...new Set([...OWN_HOSTS, location.hostname])]; // ссылки на тестовую версию сайта тоже живые
const langName = (code) => LANGS.find((l) => l.code === code)?.name ?? code;
const failText = (e) => { const k = `forum.err.${e?.code}`; return FORUM_STRINGS.en[k] ? t(k, { min: me.edit_minutes ?? 10 }) : accountError(e?.code); };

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

let me = { moderator: false, has_lord: false }; // + rules_version, rules_ok, edit_minutes (миграция forum_history)
let view = null;   // открытая страница: parseForum + загруженные данные
let shown = '';    // адрес открытой страницы, без #
let ticket = 0;    // ответ для уже покинутой страницы не показывается

// Портрет и имя автора записи ведут на страницу лорда (x.lord есть у записей, у строк списка тем — нет).
const toLord = (x, html) => (x.lord ? `<a class="fo-lord" href="/lord/${Number(x.lord)}" title="${esc(t('forum.lordPage'))}">${html}</a>` : html);
const face = (x) => toLord(x, (x.author && x.look && lordMiniature(x.look, x.sex)) || '<span class="fo-noface"></span>');
const who = (x) => (x.author ? `${toLord(x, `<b>${esc(nm(x.author))}</b>`)} <span class="fo-house">${esc(t('forum.house', { house: nm(x.house) }))}</span>` : `<b>${t('forum.nobody')}</b>`);
const signIn = () => `<a class="fo-btn" href="/?next=${encodeURIComponent(location.pathname + location.search)}">${t('forum.signin')}</a>`;

const topicRow = (x) => `<li class="fo-row">
  <span class="fo-face">${face(x)}</span>
  <div class="fo-row-t">${link(topicPath(x.id), 'fo-title', esc(clean(x.title)))}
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
  return `${crumbs([toForum(), [null, t(`forum.${v.section}`)]])}<h1 class="enc-h">${t(`forum.${v.section}`)}</h1><p class="fo-about">${t(`forum.${v.section}.p`)}</p>
    <div class="fo-bar"><select id="fo-lang" aria-label="${t('forum.lang')}"><option value="">${t('forum.anyLang')}</option>${LANGS.map((l) => `<option value="${l.code}"${l.code === topicLang ? ' selected' : ''}>${l.name}</option>`).join('')}</select>
    ${link(`/forum/new/${v.section}`, 'fo-btn', t('forum.new'))}</div>
    ${topicList(v.rows)}${pager(`/forum/${v.section}`, v.page, pagesOf(v.rows[0]?.total ?? 0))}`;
}

// Поле текста с панелью: жирный, курсив, цитата, ссылка на сайт игры, предпросмотр (docs/forumtext.md).
const fmtBtn = (kind, label, tip) => `<button type="button" data-fmt="${kind}" title="${esc(t(tip))}" aria-label="${esc(t(tip))}">${label}</button>`;
const bodyField = (value, name = t('forum.text')) => `<div class="fo-editor"><div class="fo-fmt" role="toolbar" aria-label="${esc(t('forum.fmt'))}">${fmtBtn('b', '<b>B</b>', 'forum.fmt.bold')}${fmtBtn('i', '<i>I</i>', 'forum.fmt.italic')}${fmtBtn('q', '❝', 'forum.fmt.quote')}${fmtBtn('link', esc(t('forum.fmt.linkShort')), 'forum.fmt.link')}<button type="button" data-fmt="preview" class="fo-fmt-pv">${t('forum.fmt.preview')}</button></div>
  <textarea name="body" required maxlength="${BODY_MAX}" rows="7" aria-label="${esc(name)}">${esc(value)}</textarea><div class="fo-text fo-preview" hidden></div></div>`;
const message = '<p class="fo-msg" role="alert" hidden></p>';

function newHtml(v) {
  const head = `${crumbs([toForum(), toSection(v.section), [null, t('forum.new')]])}<h1 class="enc-h">${esc(t('forum.newIn', { section: t(`forum.${v.section}`) }))}</h1>`;
  if (!account.session) return `${head}<p class="fo-center">${signIn()}</p>`;
  if (!me.has_lord) return `${head}<p class="enc-empty">${t('forum.err.no_lord')}</p>`;
  const d = draft.get(`new:${v.section}`), lang = d.lang ?? getLang();
  return `${head}<form class="fo-form" data-form="new" data-draft="new:${v.section}"><input type="hidden" name="langSet" value="${d.langSet ? 1 : ''}">
    <label><span>${t('forum.title')}</span><input name="title" required minlength="3" maxlength="${TITLE_MAX}" autocomplete="off" value="${esc(d.title ?? '')}"></label>
    <label><span>${t('forum.lang')}</span><select name="lang">${LANGS.map((l) => `<option value="${l.code}"${l.code === lang ? ' selected' : ''}>${l.name}</option>`).join('')}</select></label>
    <div class="fo-field"><span>${t('forum.text')}</span>${bodyField(d.body ?? '', t('forum.text'))}</div><p class="fo-hint">${t('forum.text.hint')}</p>
    ${message}<button class="fo-btn" type="submit">${t('forum.publish')}</button></form>`;
}

// Текст записи: цитаты («> …») — блоками, ссылки на наш сайт и коды клеток — живые, ссылки на энциклопедию — названием статьи (encTitles).
// Ссылки на сайты для взрослых, казино и ставки — без адреса (forumlinks.js).
const clean = (text) => hideBadLinks(text, t('forum.linkHidden'));
const inline = (text) => inlineParts(clean(text), HOSTS).map((p) => (!p.href ? emphasis(esc(p.text))
  : p.enc ? `<a href="${esc(p.href)}" data-enc="${esc(p.enc)}">${esc(p.text)}</a>` : `<a href="${esc(p.href)}">${esc(p.text)}</a>`)).join('');
const textHtml = (body) => textBlocks(body).map((b) => (b.quote
  ? `<blockquote class="fo-quote">${b.cite ? `<cite>${esc(t('forum.wrote', { name: b.cite.name }))}</cite>` : ''}${inline(b.text)}</blockquote>`
  : inline(b.text))).join('').replace(/\n?(<blockquote)/g, '$1').replace(/(<\/blockquote>)\n/g, '$1');
const canReply = (topic) => !!account.session && me.has_lord && !topic.closed;

const removedText = (p) => (p.removed_by === 'author' ? t('forum.removed.author')
  : p.removed_by === 'mod' ? (p.removed_reason ? t('forum.removed.why', { reason: p.removed_reason }) : t('forum.removed.mod')) : t('forum.removed'));

function postHtml(p, topic) {
  const write = p.can_edit ?? (p.mine && !p.removed && !topic.closed); // can_edit — с окном правки (сервер)
  const tools = p.removed ? '' : `${canReply(topic) ? `<button type="button" data-act="quote" title="${esc(t('forum.quote.tip'))}">${t('forum.quote')}</button>` : ''}${write ? `<button type="button" data-act="edit">${t('forum.edit')}</button>` : ''}${p.mine || me.moderator ? `<button type="button" data-act="remove">${t('forum.remove')}</button>` : ''}`;
  return `<article class="fo-post" id="p${p.id}" data-post="${p.id}"><span class="fo-face">${face(p)}</span><div class="fo-post-b">
    <header>${who(p)}${p.staff ? `<i class="fo-tag fo-staff">${t('forum.staff')}</i>` : ''}<span class="fo-when">${when(p.created_at)}${p.edited_at && !p.removed ? ` · ${p.edits ? `<button type="button" class="fo-link" data-act="history" title="${esc(t('forum.history'))}">${t('forum.edited')}</button>` : t('forum.edited')}` : ''}</span></header>
    ${p.removed ? `<p class="fo-removed">${esc(removedText(p))}</p>` : `<div class="fo-text">${textHtml(p.body)}</div>`}
    ${tools ? `<div class="fo-tools">${tools}</div>` : ''}${message}</div></article>`;
}

function topicHtml(v) {
  const x = v.topic, pages = pagesOf(x.posts);
  // автор темы закрывает её сам и открывает снова, если закрыл он, а не модератор (миграция forum_close_own)
  const own = !me.moderator && x.mine && x.can_close ? `<div class="fo-tools fo-mod" data-mod><button type="button" data-act="${x.closed ? 'reopen' : 'shut'}">${t(x.closed ? 'forum.open' : 'forum.close')}</button>${message}</div>` : '';
  const mod = !me.moderator ? own : `<div class="fo-tools fo-mod" data-mod><button type="button" data-act="${x.pinned ? 'unpin' : 'pin'}">${t(x.pinned ? 'forum.unpin' : 'forum.pin')}</button><button type="button" data-act="${x.closed ? 'open' : 'close'}">${t(x.closed ? 'forum.open' : 'forum.close')}</button><button type="button" data-act="hide">${t('forum.hide')}</button>${message}</div>`;
  const reply = x.closed ? `<p class="enc-empty">${t('forum.closed.p')}</p>`
    : !account.session ? `<p class="fo-center">${signIn()}</p>`
      : !me.has_lord ? `<p class="enc-empty">${t('forum.err.no_lord')}</p>`
        : `<form class="fo-form" data-form="reply" data-draft="reply:${x.id}"><div class="fo-field"><span>${t('forum.reply')}</span>${bodyField(draft.get(`reply:${x.id}`).body ?? '', t('forum.reply'))}</div>${message}<button class="fo-btn" type="submit">${t('forum.send')}</button></form>`;
  return `${crumbs([toForum(), toSection(x.section), [null, clean(x.title)]])}<h1 class="enc-h fo-h" lang="${x.lang}">${esc(clean(x.title))}</h1>
    ${x.pinned || x.closed ? `<p class="fo-center">${x.pinned ? `<i class="fo-tag">${t('forum.pinned')}</i>` : ''}${x.closed ? `<i class="fo-tag">${t(x.closed_by === 'author' ? 'forum.closed.author' : 'forum.closed')}</i>` : ''}</p>` : ''}${mod}
    <div class="fo-posts" lang="${x.lang}">${v.posts.map((p) => postHtml(p, x)).join('')}</div>${pager(topicPath(x.id), v.page, pages)}${reply}`;
}

// Перед первым открытием форума — уведомление о Правилах гри та форуму (docs/legal.md). Гость принимает их в этом браузере,
// вошедший игрок — на сервере (forum_accept_rules), если там включены правила (rules_version).
const RULES_KEY = 'wor.forumRules';
function rulesSeen() {
  if (account.session && me.rules_version) return !!me.rules_ok;
  try { return Number(localStorage.getItem(RULES_KEY)) >= RULES_VERSION; } catch { return false; }
}
const rulesGate = () => `<section class="lg-gate"><h1 class="enc-h">${t('legal.forum.h')}</h1><p>${t('legal.forum.p')}</p>
  <div class="fo-tools" data-rules><a class="fo-btn" href="/rules" target="_blank" rel="noopener">${t('legal.forum.read')}</a><button class="fo-btn" type="button" data-act="rules-ok">${t('legal.forum.ok')}</button>${message}</div></section>`;
async function acceptRules(btn) {
  await run(btn.closest('[data-rules]'), async () => {
    if (account.session && me.rules_version && !me.rules_ok) { await account.forum.acceptRules(me.rules_version); me.rules_ok = true; }
    try { localStorage.setItem(RULES_KEY, String(RULES_VERSION)); } catch { /* приватный режим: спросим снова в следующий раз */ }
  });
  if (rulesSeen() || !account.session) draw();
}

const HTML = { home: homeHtml, section: sectionHtml, new: newHtml, topic: topicHtml };
const TITLE = { home: () => t('nav.forum'), section: (v) => t(`forum.${v.section}`), new: () => t('forum.new'), topic: (v) => clean(v.topic.title) };

function draw() {
  if (!view) return;
  if (view.error || view.view === 'none') {
    const text = view.error ? failText(view.error) : t(view.missing ? 'forum.notFound' : 'forum.noPage');
    root.innerHTML = `${crumbs([toForum()])}<p class="enc-empty">${esc(text)}</p>${view.error ? `<p class="fo-center"><button class="fo-btn" type="button" id="fo-retry">${t('forum.retry')}</button></p>` : ''}`;
    document.title = `${t('nav.forum')} — World of Rulers`;
    return;
  }
  if (!rulesSeen()) { root.innerHTML = rulesGate(); document.title = `${t('nav.forum')} — World of Rulers`; return; }
  root.innerHTML = HTML[view.view](view);
  document.title = `${TITLE[view.view](view)} — World of Rulers`;
  encTitles();
}

/** Ссылки на энциклопедию показываются названием статьи (справочник грузится, только если такие ссылки есть). */
async function encTitles() {
  const links = [...root.querySelectorAll('a[data-enc]')];
  if (!links.length) return;
  try {
    const [{ listOf }, { parsePath }] = await Promise.all([import('./encdata.js'), import('./enctree.js')]);
    for (const a of links) {
      const r = parsePath(a.dataset.enc);
      let title = r.item ? t(r.item.title) : null;
      if (!title && r.slug) title = (await listOf(r.section)).find((x) => x.key === r.slug)?.title ?? null;
      if (!title && r.sub) title = t(`enc.sub.${r.sub.key}`);
      if (!title && r.section) title = t(`enc.${r.section}`);
      if (title && a.isConnected) { a.textContent = `${t('enc.title')}: ${title}`; a.title = a.dataset.enc; a.classList.add('fo-enc'); }
    }
  } catch { /* остаётся адрес */ }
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
root.addEventListener('input', (e) => {
  const f = e.target.closest('form[data-draft]');
  if (!f) return;
  // язык новой темы подбирается по заголовку и тексту, пока игрок не выбрал его сам
  if (f.dataset.form === 'new' && e.target.name !== 'lang' && !f.elements.langSet.value) {
    const l = detectLang(`${f.elements.title.value} ${f.elements.body.value}`);
    if (l && f.elements.lang.value !== l) f.elements.lang.value = l;
  }
  saveDraft(f);
});
root.addEventListener('change', (e) => {
  if (e.target.name === 'lang' && e.target.form?.dataset.form === 'new') { e.target.form.elements.langSet.value = '1'; saveDraft(e.target.form); return; }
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
    if (badLinks(`${d.title ?? ''}\n${d.body ?? ''}`).length) throw Object.assign(new Error('link'), { code: 'link' }); // сервер тоже не примет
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
function askRemove(tools, job, withReason = false) {
  const kept = tools.innerHTML;
  const reason = withReason ? `<input class="fo-reason" name="reason" maxlength="300" autocomplete="off" placeholder="${esc(t('forum.reason'))}" aria-label="${esc(t('forum.reason'))}">` : '';
  tools.innerHTML = `${reason}<span>${t('forum.sure')}</span><button type="button" class="fo-danger" data-yes>${t('forum.yes')}</button><button type="button" data-no>${t('forum.no')}</button>${message}`;
  tools.querySelector('[data-no]').onclick = (e) => { e.stopPropagation(); tools.innerHTML = kept; };
  tools.querySelector('[data-yes]').onclick = (e) => { e.stopPropagation(); run(tools, () => job(tools.querySelector('.fo-reason')?.value.trim() || null)); };
  tools.querySelector('[data-no]').focus();
}

function act(btn) {
  const name = btn.dataset.act, tools = btn.closest('.fo-tools'), v = view, f = account.forum;
  if (btn.closest('[data-mod]')) {
    if (name === 'hide') askRemove(tools, async () => { await f.moderate(v.id, 'hide'); await go(`/forum/${v.topic.section}`); });
    else if (name === 'shut' || name === 'reopen') run(tools, async () => { await f.close(v.id, name === 'shut'); await load({ quiet: true }); });
    else run(tools, async () => { await f.moderate(v.id, name); await load({ quiet: true }); });
    return;
  }
  const el = btn.closest('[data-post]'), id = Number(el.dataset.post);
  if (name === 'quote') { quote(id); return; }
  if (name === 'history') { showHistory(el, id); return; }
  if (name === 'remove') {
    const post = v.posts.find((p) => p.id === id);
    // модератор удаляет чужую запись — с причиной, её увидят все
    askRemove(tools, async (reason) => { if (await f.remove(id, post?.mine ? null : reason)) await go(`/forum/${v.topic.section}`); else await load({ quiet: true }); }, !post?.mine);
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

// Выделенный в записи текст помнится: на телефоне нажатие кнопки снимает выделение раньше, чем приходит click.
let picked = null; // { post, text }
document.addEventListener('selectionchange', () => {
  const sel = getSelection(), s = sel?.toString().trim();
  if (!s) return;
  const box = (n) => (n?.nodeType === 1 ? n : n?.parentElement)?.closest('[data-post] .fo-text');
  const a = box(sel.anchorNode), b = box(sel.focusNode);
  picked = a && a === b ? { post: Number(a.closest('[data-post]').dataset.post), text: s } : null;
}, { signal });

/** История правок под текстом записи: прежние версии с датами, последняя — нынешний текст. Повторное нажатие прячет. */
async function showHistory(el, id) {
  const open = el.querySelector('.fo-history');
  if (open) { open.remove(); return; }
  const box = document.createElement('div');
  box.className = 'fo-history';
  box.innerHTML = `<p class="fo-when">${t('forum.loading')}</p>`;
  el.querySelector('.fo-text')?.after(box);
  try {
    const rows = await account.forum.history(id);
    box.innerHTML = `<b>${t('forum.history')}</b>${rows.map((r) => `<section><span class="fo-when">${esc(t(r.is_current ? 'forum.history.now' : 'forum.history.ver', { date: fullDate(r.written_at) }))}</span>
      <div class="fo-text">${textHtml(r.body)}</div></section>`).join('')}<button type="button" class="fo-link" data-act="history">${t('forum.history.hide')}</button>`;
  } catch (error) { box.innerHTML = `<p class="fo-msg">${esc(failText(error))}</p>`; }
}

/** Цитата в форму ответа: выделенный кусок записи или вся запись (без её цитат). */
function quote(id) {
  const p = view.posts.find((x) => x.id === id), form = root.querySelector('form[data-form="reply"]');
  if (!p || !form) return;
  const text = picked?.post === id ? picked.text : withoutQuotes(p.body);
  picked = null;
  if (!text) return;
  const box = form.elements.body, add = `${quoteOf(p.author ? nm(p.author) : t('forum.nobody'), id, text)}\n\n`;
  box.value = box.value.trim() ? `${box.value.replace(/\s+$/, '')}\n\n${add}` : add;
  saveDraft(form);
  box.focus();
  box.setSelectionRange(box.value.length, box.value.length);
  form.scrollIntoView({ block: 'center' });
}

/** Кнопка панели над полем текста. Предпросмотр показывает запись так, как её увидят все. */
function format(btn) {
  const ed = btn.closest('.fo-editor'), box = ed.querySelector('textarea'), pv = ed.querySelector('.fo-preview'), kind = btn.dataset.fmt;
  if (kind === 'preview') {
    const show = pv.hidden;
    pv.innerHTML = show ? textHtml(box.value) || `<span class="fo-when">${esc(t('forum.fmt.empty'))}</span>` : '';
    pv.hidden = !show; box.hidden = show;
    btn.textContent = t(show ? 'forum.fmt.write' : 'forum.fmt.preview');
    for (const b of ed.querySelectorAll('[data-fmt]:not([data-fmt="preview"])')) b.disabled = show;
    if (show) encTitles(); else box.focus();
    return;
  }
  const r = applyFormat(kind, box.value, box.selectionStart, box.selectionEnd);
  box.value = r.value.slice(0, BODY_MAX);
  box.focus();
  box.setSelectionRange(r.start, r.end);
  box.dispatchEvent(new Event('input', { bubbles: true })); // черновик
}

root.addEventListener('click', (e) => {
  if (e.target.id === 'fo-retry') { load(); return; }
  const fmt = e.target.closest('button[data-fmt]');
  if (fmt) { format(fmt); return; }
  const btn = e.target.closest('button[data-act]');
  if (btn?.dataset.act === 'rules-ok') { acceptRules(btn); return; }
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
