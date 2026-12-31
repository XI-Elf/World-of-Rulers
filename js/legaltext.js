// Документы игры (Угода користувача, Правила гри та форуму, Політика конфіденційності) — текст в HTML.
// Модуль без DOM (тесты в node). Тексты лежат в legal/<doc>.<язык>.txt; описание — docs/legal.md.

/** Документы: адрес страницы → имя файла. Версии: TERMS_VERSION принимается при регистрации, RULES_VERSION — на форуме. */
export const LEGAL_DOCS = { '/terms': 'terms', '/rules': 'rules', '/privacy': 'privacy' };
export const TERMS_VERSION = '1.0';
export const RULES_VERSION = 1; // private.forum_settings.rules_version (целое число)

/** Документ по адресу страницы или null. */
export function legalDoc(pathname) {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return LEGAL_DOCS[p] ?? null;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Адрес сайта и почта — живые ссылки, остальное — текст.
const LINK_RE = /https:\/\/world-of-rulers\.vercel\.app\/?|[a-z0-9._-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/giu;
function inline(text) {
  let out = '', at = 0;
  for (const m of text.matchAll(LINK_RE)) {
    out += esc(text.slice(at, m.index));
    const s = m[0].replace(/\.$/, '');
    out += s.includes('@') ? `<a href="mailto:${esc(s)}">${esc(s)}</a>` : `<a href="/">${esc(s)}</a>`;
    at = m.index + s.length;
  }
  return out + esc(text.slice(at));
}

const SECTION_RE = /^\d{1,2}\.\s+\S/u; // «1. Загальні положення»
const SUB_RE = /^\d{1,2}\.\d{1,2}\.\s+\S/u; // «5.1. Порушення …» — заголовок, если без знака в конце
const ROW_RE = /\|/u;

/**
 * Текст документа → HTML. Первая строка — заголовок; «N. Назва» — раздел; «N.N. Назва» без точки в конце — подраздел;
 * строки «- …» — список; строки с «|» — таблица (первая строка — шапка); остальное — абзацы. Пустая строка разделяет блоки.
 */
export function legalHtml(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let list = null, table = null, first = true;
  const flush = () => {
    if (list) { out.push(`<ul>${list.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`); list = null; }
    if (table) {
      const [head, ...rows] = table;
      out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      table = null;
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (first) { out.push(`<h1 class="enc-h">${inline(line)}</h1>`); first = false; continue; }
    if (line.startsWith('- ')) { if (table) flush(); (list ??= []).push(line.slice(2)); continue; }
    if (ROW_RE.test(line)) { if (list) flush(); (table ??= []).push(line.split('|').map((c) => c.trim())); continue; }
    flush();
    if (SECTION_RE.test(line) && !SUB_RE.test(line) && !/[.:;]$/.test(line)) out.push(`<h2>${inline(line)}</h2>`);
    else if (SUB_RE.test(line) && !/[.:;]$/.test(line)) out.push(`<h3>${inline(line)}</h3>`);
    else out.push(`<p>${inline(line)}</p>`);
  }
  flush();
  return out.join('\n');
}
