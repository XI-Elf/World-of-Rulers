// Документы игры: страницы /terms, /rules, /privacy, галочка при регистрации, уведомление перед форумом (docs/legal.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEGAL_DOCS, TERMS_VERSION, RULES_VERSION, legalDoc, legalHtml } from '../js/legaltext.js';
import { LEGAL_STRINGS } from '../js/legalstrings.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const DOCS = Object.values(LEGAL_DOCS);

test('адрес → документ', () => {
  assert.equal(legalDoc('/terms'), 'terms');
  assert.equal(legalDoc('/rules/'), 'rules');
  assert.equal(legalDoc('/privacy'), 'privacy');
  assert.equal(legalDoc('/rating'), null);
});

test('текст → разметка: заголовок, разделы, подразделы, списки, таблица, ссылки', () => {
  const h = legalHtml('ДОКУМЕНТ\n\nРедакція: 1.0\n\n1. Загальні положення\n\n1.1. Перший пункт.\n\n5.1. Підрозділ\n\nЗабороняється:\n\n- перше;\n- друге.\n\nА| Б\n1| 2\n\nПошта: me@example.com. Сайт: https://world-of-rulers.vercel.app/.\n<script>');
  assert.match(h, /^<h1 class="enc-h">ДОКУМЕНТ<\/h1>/);
  assert.match(h, /<h2>1\. Загальні положення<\/h2>/);
  assert.match(h, /<p>1\.1\. Перший пункт\.<\/p>/);
  assert.match(h, /<h3>5\.1\. Підрозділ<\/h3>/);
  assert.match(h, /<ul><li>перше;<\/li><li>друге\.<\/li><\/ul>/);
  assert.match(h, /<table><thead><tr><th>А<\/th><th>Б<\/th><\/tr><\/thead><tbody><tr><td>1<\/td><td>2<\/td><\/tr><\/tbody><\/table>/);
  assert.match(h, /<a href="mailto:me@example\.com">me@example\.com<\/a>\./);
  assert.match(h, /<a href="\/">https:\/\/world-of-rulers\.vercel\.app\/<\/a>\./);
  assert.ok(!h.includes('<script>'));
});

// Номера пунктов, число строк списков и таблиц совпадают во всех языках: перевод ничего не пропустил.
const shape = (text) => ({
  clauses: text.split('\n').map((l) => /^(\d+(?:\.\d+)*)\.\s/.exec(l.trim())?.[1]).filter(Boolean),
  items: text.split('\n').filter((l) => l.trim().startsWith('- ')).length,
  rows: text.split('\n').filter((l) => l.includes('|')).length,
});
for (const doc of DOCS) {
  test(`${doc}: украинский текст и переводы EN, RU одной формы`, () => {
    const uk = shape(read(`legal/${doc}.uk.txt`));
    assert.ok(uk.clauses.length > 50, 'украинский текст на месте');
    for (const lang of ['en', 'ru']) assert.deepEqual(shape(read(`legal/${doc}.${lang}.txt`)), uk, `${doc}.${lang}`);
    for (const lang of ['uk', 'en', 'ru']) {
      const t = read(`legal/${doc}.${lang}.txt`);
      assert.match(t, /^(?:Редакція|Version|Редакция): 1\.0$/m);
      assert.match(t, /31\.12\.2026/);
    }
  });
}

test('регистрация: галочка обязательна, версия документов одна на странице и на сервере', () => {
  const html = read('index.html');
  assert.match(html, new RegExp(`<input type="checkbox" name="terms" value="${TERMS_VERSION.replace('.', '\\.')}" required>`));
  assert.match(read('supabase/functions/signup/index.ts'), new RegExp(`const TERMS_VERSION = "${TERMS_VERSION.replace('.', '\\.')}"`));
  assert.match(read('supabase/functions/signup/index.ts'), /code: "terms"/);
  assert.ok(Number.isInteger(RULES_VERSION) && RULES_VERSION >= 1);
});

test('строки на трёх языках', () => {
  const keys = Object.keys(LEGAL_STRINGS.en).sort();
  for (const lang of ['uk', 'ru']) assert.deepEqual(Object.keys(LEGAL_STRINGS[lang]).sort(), keys, lang);
  for (const lang of ['en', 'uk', 'ru']) for (const d of DOCS) assert.ok(LEGAL_STRINGS[lang][`legal.${d}`], `${lang} legal.${d}`);
});
