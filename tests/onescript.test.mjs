// Та же проверка, что в supabase/functions/_shared/http.ts (oneScript, cleanName): буквы имени — одного алфавита.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../supabase/functions/_shared/http.ts', import.meta.url), 'utf8');
const SCRIPTS = [...src.matchAll(/\/\\p\{Script=(\w+)\}\/u/g)].map((m) => new RegExp(`\\p{Script=${m[1]}}`, 'u'));
const oneScript = (s) => SCRIPTS.filter((re) => re.test(s)).length <= 1;
const clean = (v) => String(v ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');

test('names mixing alphabets are refused, one-alphabet names pass', () => {
  assert.ok(SCRIPTS.length >= 3);
  for (const ok of ['Барс', 'Bars', 'Їжак', 'Ґонта-2', "O'Neil", 'Ζεύς']) assert.ok(oneScript(clean(ok)), ok);
  for (const bad of ['Бaрс', 'Баpс', 'Ivan Іван', 'Bаrs']) assert.ok(!oneScript(clean(bad)), bad);
  assert.equal(clean('Ｂａｒｓ'), 'Bars'); // fullwidth letters become plain
});
