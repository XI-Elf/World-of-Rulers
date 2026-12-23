import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GENES, LOOK_RE, rollLook, decodeLook, encodeLook } from '../js/lordlook.js';
import { lordPortrait, lordMiniature } from '../js/lordart.js';
import { SLOT_R, fieldSlots, FIELD_W } from '../js/fieldslots.js';

const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const rolls = (sex, n, s = 5) => { const rnd = seeded(s); return Array.from({ length: n }, () => rollLook(sex, rnd)); };

test('бросок даёт верный код, признаки в пределах, код читается обратно', () => {
  for (const sex of ['m', 'f']) for (const code of rolls(sex, 2000)) {
    const g = decodeLook(code);
    assert.ok(g, code);
    for (const [name, n] of GENES) assert.ok(g[name] >= 0 && g[name] < n, `${name} ${g[name]}`);
    assert.equal(encodeLook(g), code);
  }
});

test('выпадают все значения признаков-списков; броски не повторяются; у женщин нет бороды', () => {
  for (const sex of ['m', 'f']) {
    const all = rolls(sex, 4000);
    assert.equal(new Set(all).size, all.length);
    for (const [name, n] of GENES.filter(([, n]) => n < 36)) {
      const seen = new Set(all.map((c) => decodeLook(c)[name]));
      assert.equal(seen.size, name === 'beard' && sex === 'f' ? 1 : n, `${sex} ${name}`);
    }
  }
  assert.ok(rolls('f', 500).every((c) => decodeLook(c).beard === 0));
});

test('крайние значения случайности не выводят за пределы', () => {
  for (const v of [0, 1 - 2 ** -53]) for (const sex of ['m', 'f']) assert.ok(decodeLook(rollLook(sex, () => v)));
});

test('чужой и испорченный код не принимается, пол обязателен', () => {
  const ok = rolls('m', 1)[0];
  for (const bad of ['', null, ok.slice(1), `${ok}0`, `2${ok.slice(1)}`, `1z${ok.slice(2)}`, '<svg onload=x>']) {
    assert.equal(decodeLook(bad), null, String(bad));
    assert.equal(lordPortrait(bad, 'm'), '');
  }
  assert.throws(() => rollLook('x'));
  assert.equal(lordPortrait(ok, 'x'), '');
});

test('портрет один и тот же для одного кода, без NaN; подпись экранируется', () => {
  for (const sex of ['m', 'f']) for (const code of rolls(sex, 150)) for (const draw of [lordPortrait, lordMiniature]) {
    const svg = draw(code, sex);
    assert.equal(draw(code, sex), svg);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(ref), ref);
  }
  assert.match(lordPortrait(rolls('m', 1)[0], 'm', { label: '"<b>' }), /aria-label="&quot;&lt;b&gt;"/);
});

test('миниатюра — гекс в 7 раз меньше внутреннего гекса поля: форма места персонажа', () => {
  const inner = fieldSlots().filter((s) => s.ring <= 1);
  assert.equal(inner.length, 7); // внутренний гекс = 7 мест, миниатюра занимает одно
  const [, , w, h] = lordMiniature(rolls('f', 1)[0], 'f').match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  assert.ok(Math.abs(w / h - 1 / (2 * SLOT_R)) < 0.002);
  assert.equal(FIELD_W, 5);
});

test('сервер проверяет код тем же правилом, что и сайт', () => {
  for (const f of ['../supabase/functions/_shared/http.ts', '../supabase/migrations/0003_character_look.sql'])
    assert.ok(readFileSync(new URL(f, import.meta.url), 'utf8').includes(LOOK_RE.source), f);
  assert.equal(GENES.findIndex(([n]) => n === 'beard') + 1, 18); // 19-й знак кода: на него смотрят функция и база
});
