import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { FACES, OUTFITS, LOOK_RE, rollLook, decodeLook, encodeLook } from '../js/lordlook.js';
import { lordPortrait, lordMiniature } from '../js/lordart.js';
import { SLOT_R, fieldSlots, FIELD_W } from '../js/fieldslots.js';
import { migration } from './sqlfile.mjs';

const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const allCodes = () => Array.from({ length: FACES * OUTFITS }, (_, i) => encodeLook({ face: i % FACES, outfit: Math.floor(i / FACES) }));

test('броски подряд: код верный, лицо каждый раз новое, выпадают все сочетания и примерно поровну', () => {
  for (const sex of ['m', 'f']) {
    const rnd = seeded(5), count = {};
    let prev = null;
    for (let i = 0; i < 13000; i++) {
      const code = rollLook(sex, prev, rnd), look = decodeLook(code);
      assert.ok(look, code);
      assert.equal(encodeLook(look), code);
      if (prev) assert.notEqual(look.face, decodeLook(prev).face);
      count[code] = (count[code] ?? 0) + 1;
      prev = code;
    }
    assert.deepEqual(Object.keys(count).sort(), allCodes().sort());
    for (const n of Object.values(count)) assert.ok(n > 120 && n < 280, String(n)); // в среднем 200
  }
});

test('крайние значения случайности не выводят за пределы', () => {
  for (const v of [0, 1 - 2 ** -53]) for (const prev of [null, '200', '2c4']) assert.ok(decodeLook(rollLook('m', prev, () => v)));
});

test('чужой и испорченный код не принимается, пол обязателен', () => {
  for (const bad of ['', null, '2c', '2c40', '1c4', '2d0', '205', '2C4', '<svg onload=x>', '13hhhh2hhhhhhhhh4100']) {
    assert.equal(decodeLook(bad), null, String(bad));
    assert.equal(lordPortrait(bad, 'm'), '');
  }
  assert.throws(() => rollLook('x'));
  assert.equal(lordPortrait('2c4', 'x'), '');
});

test('у каждого сочетания есть обе картинки, лишних картинок нет; подпись экранируется', () => {
  const used = new Set();
  for (const sex of ['m', 'f']) for (const code of allCodes()) for (const draw of [lordPortrait, lordMiniature]) {
    const svg = draw(code, sex);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    const images = [...svg.matchAll(/href="\/(assets\/lords\/([^"]+))"/g)];
    assert.equal(images.length, 4);
    for (const [, path, name] of images) { used.add(name); assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path); }
    const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(ref), ref);
  }
  assert.deepEqual(readdirSync(new URL('../assets/lords/', import.meta.url)).sort(), [...used].sort());
  assert.match(lordPortrait('200', 'm', { label: '"<b>' }), /aria-label="&quot;&lt;b&gt;"/);
});

test('миниатюра — гекс в 7 раз меньше внутреннего гекса поля: форма места персонажа', () => {
  const inner = fieldSlots().filter((s) => s.ring <= 1);
  assert.equal(inner.length, 7); // внутренний гекс = 7 мест, миниатюра занимает одно
  const [, , w, h] = lordMiniature('200', 'f').match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  assert.ok(Math.abs(w / h - 1 / (2 * SLOT_R)) < 0.002);
  assert.equal(FIELD_W, 5);
});

test('сервер проверяет код тем же правилом, что и сайт', () => {
  const server = readFileSync(new URL('../supabase/functions/_shared/http.ts', import.meta.url), 'utf8');
  for (const [f, text] of [['http.ts', server], ['0003_character_look', migration('0003_character_look')]]) assert.ok(text.includes(LOOK_RE.source), f);
});
