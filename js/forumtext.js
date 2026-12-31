// Форум: текст записи (цитаты, ссылки на свой сайт и энциклопедию), «3 мин. назад», язык темы по тексту.
// Модуль без DOM (тесты в node). Описание — docs/forumtext.md.
import { bodyParts } from './forumstrings.js';

/** Сайты игры: ссылка на них в записи — живая (ведёт на тот же адрес текущего сайта), остальные — простой текст. */
export const OWN_HOSTS = ['world-of-rulers.vercel.app'];

const URL_RE = /https?:\/\/[^\s<>"'`]+/giu;
const TAIL_RE = /[.,;:!?)\]}»”’…]+$/u; // знак препинания после ссылки — не часть адреса

/** Адрес на нашем сайте -> путь (/encyclopedia/…?…#…), чужой или испорченный -> null. hosts — разрешённые сайты. */
export function ownPath(url, hosts = OWN_HOSTS) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port || !hosts.includes(u.hostname.toLowerCase())) return null;
  return u.pathname + u.search + u.hash;
}

/**
 * Строка текста по кускам: { text }, { text, href } (код клетки или ссылка на наш сайт),
 * у ссылки на энциклопедию ещё enc — путь статьи (название подставляет страница).
 */
export function inlineParts(text, hosts = OWN_HOSTS) {
  const out = [];
  let at = 0;
  const plain = (s) => { if (s) out.push(...bodyParts(s)); };
  for (const m of text.matchAll(URL_RE)) {
    const url = m[0].replace(TAIL_RE, '');
    const path = ownPath(url, hosts);
    plain(text.slice(at, m.index));
    if (path === null) out.push({ text: url }); // чужая ссылка — простой текст, и коды клеток внутри неё тоже
    else out.push(/^\/encyclopedia(\/|$)/.test(path) ? { text: url, href: path, enc: path.split(/[?#]/)[0] } : { text: url, href: path });
    at = m.index + url.length;
  }
  plain(text.slice(at));
  return out;
}

const CITE_RE = /^(.{1,80}) #(\d{1,15}):$/u;

/**
 * Текст записи по блокам: { quote: false, text } и { quote: true, text, cite } — цитата из строк, начатых «>».
 * cite — { name, post } из первой строки вида «> Имя #12:», иначе null.
 */
export function textBlocks(body) {
  const out = [];
  for (const line of body.split('\n')) {
    const q = /^>\s?/.exec(line);
    const quote = !!q, text = quote ? line.slice(q[0].length) : line;
    const last = out[out.length - 1];
    if (last && last.quote === quote) last.lines.push(text);
    else out.push({ quote, lines: [text] });
  }
  return out.map((b) => {
    if (!b.quote) return { quote: false, text: b.lines.join('\n') };
    const m = CITE_RE.exec(b.lines[0].trim());
    const lines = m ? b.lines.slice(1) : b.lines;
    return { quote: true, text: lines.join('\n'), cite: m ? { name: m[1], post: Number(m[2]) } : null };
  });
}

/** Текст без цитат (при цитировании записи целиком цитаты внутри неё не повторяются). */
export const withoutQuotes = (body) => textBlocks(body).filter((b) => !b.quote).map((b) => b.text).join('\n').replace(/\n{3,}/g, '\n\n').trim();

/** Цитата для ответа: «> Имя #12:» и строки текста с «> ». */
export function quoteOf(name, post, text) {
  const lines = text.replace(/\r/g, '').trim().split('\n').map((l) => `> ${l.replace(/^>\s?/, '')}`.trimEnd());
  return [`> ${name} #${post}:`, ...lines].join('\n');
}

/** Язык текста: 'en', 'uk', 'ru' или null, когда не понять (мало букв, поровну). Ссылки не считаются. */
export function detectLang(text) {
  const s = String(text).replace(URL_RE, ' ').toLowerCase();
  const count = (re) => (s.match(re) || []).length;
  const cyr = count(/\p{Script=Cyrillic}/gu), lat = count(/\p{Script=Latin}/gu);
  if (cyr + lat < 4) return null;
  if (lat > cyr) return 'en';
  const uk = count(/[іїєґ]/g), ru = count(/[ыэъё]/g);
  if (uk > ru) return 'uk';
  if (ru > uk) return 'ru';
  return null;
}

/**
 * Время записи для людей: { kind, minutes?, time? }.
 * kind: 'now' — меньше минуты; 'min' — minutes минут назад (меньше часа); 'today' / 'yesterday' — в time (ЧЧ:ММ);
 * 'date' — показать полную дату. Дни — по часам браузера.
 */
export function relWhen(iso, now = Date.now()) {
  const d = new Date(iso), ms = now - d.getTime();
  if (!Number.isFinite(ms)) return { kind: 'date' };
  if (ms < 60e3 && ms > -60e3) return { kind: 'now' };
  if (ms > 0 && ms < 3600e3) return { kind: 'min', minutes: Math.floor(ms / 60e3) };
  const day = (x) => { const y = new Date(x); y.setHours(0, 0, 0, 0); return y.getTime(); };
  const days = Math.round((day(now) - day(d)) / 864e5);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (days === 0 && ms > 0) return { kind: 'today', time };
  if (days === 1) return { kind: 'yesterday', time };
  return { kind: 'date' };
}

/** **жирный** и *курсив* в уже экранированном HTML одной строки текста (без переносов внутри). */
export function emphasis(html) {
  return html
    .replace(/\*\*([^\s*](?:[^\n*]*[^\s*])?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\p{L}\p{N}])\*([^\s*](?:[^\n*]*[^\s*])?)\*(?![*\p{L}\p{N}])/gu, '$1<i>$2</i>');
}

/**
 * Кнопка панели над полем текста: { value, start, end } -> новые { value, start, end }.
 * kind: 'b' — **…**, 'i' — *…*, 'q' — строки выделения с «> », 'link' — адрес сайта игры в место курсора.
 */
export function applyFormat(kind, value, start, end, site = `https://${OWN_HOSTS[0]}/`) {
  const sel = value.slice(start, end), before = value.slice(0, start), after = value.slice(end);
  if (kind === 'b' || kind === 'i') {
    const m = kind === 'b' ? '**' : '*';
    const inner = sel.trim() ? sel : '';
    return { value: before + m + inner + m + after, start: start + m.length, end: start + m.length + inner.length };
  }
  if (kind === 'q') {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const head = value.slice(0, lineStart), body = value.slice(lineStart, end), tail = value.slice(end);
    const quoted = body.split('\n').map((l) => (/^>\s?/.test(l) ? l : `> ${l}`)).join('\n');
    return { value: head + quoted + tail, start: lineStart, end: lineStart + quoted.length };
  }
  if (kind === 'link') {
    const text = sel.startsWith('http') ? sel : site + sel.replace(/^\/+/, '');
    return { value: before + text + after, start: start + text.length, end: start + text.length };
  }
  return { value, start, end };
}
