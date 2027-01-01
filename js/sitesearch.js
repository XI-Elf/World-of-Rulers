// Поиск по игре (лупа слева от вкладок, js/searchbox.js): статьи энциклопедии — по названию на текущем языке,
// затем по краткому описанию; клетка по коду; темы и записи форума (сервер, public.forum_search). Описание — docs/search.md.
// Модуль без DOM (тесты в node).
import { TREE } from './enctree.js';
import { parseCode } from './coords.js';
import { t, locale } from './i18n.js';
import { signedInNow } from './navstrings.js';
import { loadedLists, loadAll } from './encdata.js';
import { hideBadLinks } from './forumlinks.js';
import { topicPath } from './forumstrings.js';
import './searchstrings.js';

/** Списки статей справочника грузятся при первом открытии поиска; cb — перерисовать результаты. */
export function onReady(cb) { loadAll().then(cb, () => {}); }

const norm = (s) => s.toLocaleLowerCase(locale()).replace(/ё/g, 'е');

/** Результаты поиска: [{ title, where, href }]; не больше limit. */
export function search(query, limit = 8, signedIn = signedInNow()) {
  const q = norm(query.trim());
  if (!q) return [];
  const out = [];
  // клетка открывается только игрокам, поэтому гостю код клетки не предлагается
  if (signedIn) try {
    const { canonical } = parseCode(query);
    out.push({ title: canonical, where: t('search.cell'), href: `/map/${canonical}` });
  } catch { /* не код клетки */ }
  const starts = [], inside = [];
  for (const [sec, node] of Object.entries(TREE)) {
    for (const sub of node.subs) {
      for (const item of sub.items) {
        const title = t(item.title), n = norm(title);
        const hit = { title, where: `${t('enc.title')} · ${t(`enc.sub.${sub.key}`)}`, href: `/encyclopedia/${sec}/${sub.key}/${item.key}` };
        if (n.startsWith(q) || n.split(/[\s-]+/).some((w) => w.startsWith(q))) starts.push(hit);
        else if (n.includes(q)) inside.push(hit);
      }
    }
  }
  const inText = [];
  for (const x of loadedLists()) {
    const n = norm(x.t);
    const hit = { title: x.t, where: `${t('enc.title')} · ${t(`enc.sub.${x.s}`)}`, href: `/encyclopedia/${x.sec}/${x.s}/${x.k}` };
    if (n.startsWith(q) || n.split(/[\s-]+/).some((w) => w.startsWith(q))) starts.push(hit);
    else if (n.includes(q)) inside.push(hit);
    else if (q.length >= 3 && x.d) {
      const at = norm(x.d).indexOf(q);
      if (at >= 0) inText.push({ ...hit, snip: around(x.d, at, q.length) });
    }
  }
  return out.concat(starts, inside, inText).slice(0, limit);
}

const WIDTH = 140; // знаков в куске текста под названием

/** Кусок текста вокруг совпадения (at, len), не длиннее WIDTH, без оборванных слов по краям; «…» там, где текст обрезан. */
export function around(text, at, len, width = WIDTH) {
  const s = String(text);
  if (s.length <= width) return s;
  let a = Math.max(0, Math.min(at - Math.floor((width - len) / 3), s.length - width)), b = a + width;
  if (a > 0) { const sp = s.indexOf(' ', a); a = sp >= 0 && sp < at ? sp + 1 : a; }
  if (b < s.length) { const sp = s.lastIndexOf(' ', b); b = sp > at + len ? sp : b; }
  return `${a > 0 ? '… ' : ''}${s.slice(a, b).trim()}${b < s.length ? ' …' : ''}`;
}

/**
 * Текст записи форума для строки результата: оборванные сервером слова по краям (cutStart / cutEnd) отброшены,
 * разметка (**, *, «> » цитат) снята, запретные ссылки заменены меткой (как в теме), пробелы схлопнуты, вокруг совпадения.
 */
export function forumSnippet(text, query, { cutStart = false, cutEnd = false } = {}, mark = t('forum.linkHidden')) {
  let s = String(text ?? '');
  if (cutStart) s = s.replace(/^\S*\s*/, '');
  if (cutEnd) s = s.replace(/\s*\S*$/, '');
  s = hideBadLinks(s, mark).replace(/^>\s?/gm, '').replace(/\*\*?/g, '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const q = norm(String(query).trim().replace(/\s+/g, ' '));
  const at = Math.max(0, norm(s).indexOf(q));
  const out = around(s, at, q.length);
  return `${cutStart && !out.startsWith('…') ? '… ' : ''}${out}${cutEnd && !out.endsWith('…') ? ' …' : ''}`;
}

/** Строки сервера (public.forum_search) -> результаты поиска: название темы, раздел форума, адрес записи и кусок текста. */
export function forumHits(rows, query) {
  return (rows ?? []).map((r) => {
    const post = r.post ? Number(r.post) : null, page = Number(r.page) || 1;
    return {
      title: hideBadLinks(r.title, t('forum.linkHidden')),
      where: `${t('nav.forum')} · ${t(`forum.${r.section}`)}`,
      href: `${topicPath(Number(r.topic), page)}${post ? `#p${post}` : ''}`,
      snip: post ? forumSnippet(r.snippet, query, { cutStart: r.cut_start, cutEnd: r.cut_end }) : '',
      lang: r.lang,
    };
  });
}

/** Темы и записи форума по запросу (не короче 2 знаков); ошибка сети — пустой список и error: true. */
export async function searchForum(query, limit = 6) {
  const q = String(query).trim();
  if (q.length < 2) return { hits: [] };
  try {
    const { account } = await import('./account.js');
    return { hits: forumHits(await account.forum.search(q, limit), q) };
  } catch { return { hits: [], error: true }; }
}
