// Согласованность слоёв карты по всем клеткам (аудит карты 2026-12-22): порода поверхности,
// геология и месторождения говорят об одном; у каждой клетки глины — месторождение глины;
// у прибрежной глины остаётся «Добыча глины». Подсчёт — js/mapcheck.js (отчёт: node tools/check_map.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkMap, gridSize, STONES } from '../js/mapcheck.js';
import { bonuses } from '../js/cellinfo.js';
import { Surface } from '../js/surface.js';
import { parseCode, hexCenter } from '../js/coords.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const fc = read('surface.geojson');
const { w, h } = gridSize(read('continent.geojson').features[0].properties);
const r = checkMap(fc, w, h);
const s = new Surface(fc);
const at = (code) => { const { x, y } = parseCode(code), c = hexCenter(x, y); return s.at(c.X, c.Y); };

test('на каждой клетке гор и скал — месторождение той же породы, что поверхность', () => {
  for (const st of STONES) {
    assert.ok(r.stone[st].cells > 1000, st);
    assert.equal(r.stone[st].noOwn, 0, `${st}: клеток без месторождения своей породы (примеры: ${JSON.stringify(r.examples[`noOwn.${st}`])})`);
  }
});

test('месторождение камня лежит только на клетках своей породы (сухое русло по горе — допустимо)', () => {
  for (const st of STONES) assert.equal(r.stoneOn[st], 0, `${st}: ${JSON.stringify(r.examples[`stoneOn.${st}`])}`);
});

test('геология под горами, скалами и карьерами — та же порода', () => {
  for (const st of STONES) {
    assert.equal(r.stone[st].geoOther, 0, `${st}: другая порода в геологии ${JSON.stringify(r.examples[`geoOther.${st}`])}`);
    assert.equal(r.stone[st].geoNone, 0, `${st}: без геологии ${JSON.stringify(r.examples[`geoNone.${st}`])}`);
  }
  assert.equal(r.clay.geoOther, 0, 'под глиной — геология «глина»');
});

test('каждая клетка глины — с месторождением глины', () => {
  assert.ok(r.clay.cells > 5000, String(r.clay.cells));
  assert.equal(r.clay.noDeposit, 0, JSON.stringify(r.examples['clay.noDeposit']));
});

test('клетки из аудита: порода и добыча совпадают', () => {
  for (const code of ['00909E00541N', '02942E01205N', '01496E01313N', '02088E00669N']) {
    const a = at(code);
    assert.ok(STONES.includes(a.surface), `${code}: ${a.surface}`);
    const stones = a.deposits.flatMap((d) => d.resources).filter((x) => STONES.includes(x));
    assert.deepEqual([...new Set(stones)], [a.surface], `${code}: камень ${stones}`);
    assert.equal(a.geology, a.surface, `${code}: геология`);
  }
  const clay = at('00028E00382N');
  assert.equal(clay.surface, 'clay');
  assert.ok(clay.deposits.some((d) => d.resources.includes('clay')), '00028E00382N: месторождение глины');
});

test('побережье и берег на глине и песке сохраняют их добычу', () => {
  const ids = (t, base) => bonuses(t, 3, base).map((b) => b.id);
  assert.ok(ids('coast', 'clay').includes('claydig'));
  assert.ok(ids('bank', 'clay').includes('claydig'));
  assert.ok(ids('coast', 'sand').includes('sanddig'));
  assert.ok(ids('coast', 'clay').includes('fishing'), 'занятия побережья остаются');
  assert.ok(!ids('coast', 'plain').includes('plough'), 'пахота с равнины на побережье не переносится');
  assert.deepEqual(ids('clay'), ['claydig']);
});
