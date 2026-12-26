// Имена на языке сайта (просьба автора, 26.12.2026): имена лордов, дома и домены пишутся и
// хранятся латиницей (js/namerule.js), а на русском и украинском сайте показываются кириллицей.
// Это транслитерация по правилам, а не перевод: Smith → Смит / Сміт, Helga → Хельга, Kyiv → Киив /
// Київ; буквы и частые сочетания передаются по таблице ниже, поэтому редкое имя может прочитаться
// не так, как его произносит автор. На английском имя показывается как записано. Знаки не из латиницы (старые
// имена до правила) остаются как есть. Модуль без DOM — тесты в node (tests/translit.test.mjs).
import { getLang } from './i18n.js';

const V = 'aeiouy';
const isV = (c) => V.includes(c);
// Славянские имена в украинской латинизации пишут «г» как h (поправка автора, 26.12.2026: «Богдан це Богдан»):
// в таких словах h → г, в остальных h → х (Helga → Хельга, Harald → Харальд, Hugo → Хуго).
// Слово узнаётся по началу или по корню из списка; kh, zh, sh, ch и другие сочетания не затрагиваются.
const SLAVIC_H = new RegExp('^(?:' + ['bohd', 'bohus', 'bohum', 'bohun', 'hanna$', 'olh', 'halyn', 'halych', 'hryh', 'hryts', 'hryst',
  'heor', 'henn', 'hlib', 'serh', 'yevh', 'ihor', 'oleh', 'hnat', 'hord', 'hetm', 'hutsul', 'luh', 'volodymyr'].join('|') + ')|horod');
const HARD_L = ['k', 'ch', 'sh', 'zh', 'kh', 'ts', 'tz', 'q', 'x'];

// [латиница, русский, украинский]; длинные сочетания проверяются раньше коротких
const RULES = [
  ['shch', 'щ', 'щ'],
  ['stead$', 'стед', 'стед'],
  ['sch', 'ш', 'ш'],
  ['zh', 'ж', 'ж'], ['kh', 'х', 'х'], ['ch', 'ч', 'ч'], ['sh', 'ш', 'ш'],
  ['ts', 'ц', 'ц'], ['tz', 'ц', 'ц'], ['th', 'т', 'т'], ['ph', 'ф', 'ф'], ['gh', 'г', 'г'],
  ['ck', 'к', 'к'], ['qu', 'кв', 'кв'],
  ['ya', 'я', 'я'], ['yu', 'ю', 'ю'], ['yo', 'ё', 'йо'], ['ye', 'е', 'є'],
  ['ohn$', 'он', 'он'], ['ah$', 'а', 'а'], ['ia$', 'ия', 'ія'],
  ['iy$', 'ий', 'ій'], ['ii$', 'ий', 'ій'], ['yy$', 'ый', 'ий'],
  ['ee', 'и', 'і'], ['oo', 'у', 'у'], ['ou', 'у', 'у'],
  ['ay', 'ей', 'ей'], ['ey$', 'и', 'і'], ['ey', 'ей', 'ей'], ['ai', 'ай', 'ай'], ['ei', 'ей', 'ей'],
];
const ONE_RU = { a: 'а', b: 'б', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'дж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'и', z: 'з' };
const ONE_UK = { ...ONE_RU, i: 'і' }; // h → х и по-украински (Хельга, не Гельга), кроме славянских имён (SLAVIC_H)

/** Одно слово (только латинские буквы) → кириллица, регистр по первой букве (или всё заглавными). */
function word(w, lang) {
  const lo = w.toLowerCase(), one = lang === 'uk' ? ONE_UK : ONE_RU, col = lang === 'uk' ? 2 : 1;
  const slavH = SLAVIC_H.test(lo);
  let out = '';
  for (let i = 0; i < lo.length;) {
    let hit = null;
    for (const r of RULES) {
      const end = r[0].endsWith('$'), key = end ? r[0].slice(0, -1) : r[0];
      if (lo.startsWith(key, i) && (!end || i + key.length === lo.length)) { hit = [key.length, r[col]]; break; }
    }
    if (hit) { out += hit[1]; i += hit[0]; continue; }
    const c = lo[i], prev = lo[i - 1], next = lo[i + 1];
    if (c === 'y' && next === 'i' && (i === 0 || isV(prev))) { out += lang === 'uk' ? 'ї' : 'йи'; i += 2; continue; }
    // l перед согласной мягкое: Helga → Хельга, Albert → Альберт, Wolfgang → Вольфганг (поправка автора, 26.12.2026);
    // перед к, ч, ш, ж, х, ц — твёрдое, как в славянских фамилиях: Volkov → Волков, Kolchak → Колчак
    if (c === 'l' && prev !== 'l' && next && !isV(next) && next !== 'l' && next !== "'" && !HARD_L.some((h) => lo.startsWith(h, i + 1))) { out += 'ль'; i += 1; continue; }
    if (c === 'h') { out += slavH ? 'г' : 'х'; i += 1; continue; }
    if (c === 'c') out += next && 'eiy'.includes(next) ? 'с' : 'к';
    else if (c === 'e' && i === 0 && lang === 'ru') out += 'э';
    else if (c === 'i' && lang === 'uk' && prev && isV(prev)) out += 'ї';
    else if (c === 'y' && i === lo.length - 1 && prev && !isV(prev)) out += lang === 'uk' ? 'і' : 'и';
    else if (c === 'y' && lang === 'uk') out += 'и';
    else out += one[c] ?? c;
    i += 1;
  }
  if (w.length > 1 && w === w.toUpperCase()) return out.toUpperCase();
  return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? out[0].toUpperCase() + out.slice(1) : out;
}

/** Имя на языке lang: 'ru' и 'uk' — кириллицей, иначе как есть. */
export function translit(s, lang) {
  if (s == null) return s;
  const str = String(s);
  if (lang !== 'ru' && lang !== 'uk') return str;
  return str.replace(/[A-Za-z]+/g, (w) => word(w, lang)).replace(/'/g, '’');
}

/** Имя лорда, дома или домена на текущем языке сайта. */
export const nm = (s) => translit(s, getLang());
