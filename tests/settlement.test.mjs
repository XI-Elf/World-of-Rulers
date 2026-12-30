import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { GROUND, START_CELLS, MAX_CELLS, START_REACH, MIN_CENTRES, makeGround, centreDistance, rollDomain, toRuns, ringCells, ringsFree } from '../supabase/functions/_shared/domainshape.js';
import { groundBytes, groundCode } from '../js/ground.js';
import { gridSize } from '../js/mapcheck.js';
import { Surface } from '../js/surface.js';
import { hexCenter, neighbors, straightDistance } from '../js/coords.js';
import { cellsOf, contour, ownerOf, whyNot } from '../js/settlements.js';
import { isoline, intervalFor, clipFeatures } from '../js/topomap.js';
import { SETTLE_STRINGS } from '../js/settlestrings.js';
import { createAccount } from '../js/account.js';
import { migration } from './sqlfile.mjs';

const read = (f) => readFileSync(new URL(`../data/${f}`, import.meta.url));
const sfc = JSON.parse(read('surface.geojson'));
const { w, h } = JSON.parse(read('ground.json'));
const bytes = new Uint8Array(gunzipSync(read('ground.bin.gz')));
const ground = makeGround(bytes, w, h);
const flat = (code = GROUND.GOOD) => ({ w: 400, h: 400, at: () => code });
const connected = (cells) => {
  const has = new Set(cells.map(([x, y]) => `${x},${y}`)), seen = new Set([`${cells[0]}`]), q = [cells[0]];
  while (q.length) { const [x, y] = q.pop(); for (const n of neighbors(x, y)) { const k = `${n.x},${n.y}`; if (has.has(k) && !seen.has(k)) { seen.add(k); q.push([n.x, n.y]); } } }
  return seen.size === has.size;
};

test('ground.bin.gz собран из нынешней карты (иначе: node tools/build_ground.mjs)', () => {
  assert.deepEqual({ w, h }, gridSize(JSON.parse(read('continent.geojson')).features[0].properties));
  assert.ok(Buffer.from(groundBytes(sfc, w, h)).equals(Buffer.from(bytes)));
});

test('страница клетки и сервер одинаково судят о местности', () => {
  const s = new Surface(sfc), seen = new Set();
  for (let i = 0; i < 3000; i++) {
    const x = (i * 1931) % w, y = (i * 977) % h, c = hexCenter(x, y), a = s.at(c.X, c.Y);
    assert.equal(groundCode(a.surface, a.water), ground.at(x, y), `${x},${y}`);
    seen.add(ground.at(x, y));
  }
  assert.equal(seen.size, 4);
});

test('начальный домен: 1077 клеток суши, связный, не дальше 24 иней, форма случайная', () => {
  // 0,4 кв. мили в клетках: площадь гекса √3/2 кв. иня, инь = 100/3 м
  assert.equal(Math.round((0.4 * 1609.344 ** 2) / ((Math.sqrt(3) / 2) * (100 / 3) ** 2)), START_CELLS);
  assert.equal(Math.round((10 * 1609.344 ** 2) / ((Math.sqrt(3) / 2) * (100 / 3) ** 2)), MAX_CELLS); // 10 миль²
  const forms = new Set();
  let rolled = 0;
  for (let i = 0; i < 400 && rolled < 60; i++) {
    const x = (i * 1931) % w, y = (i * 977) % h;
    if (ground.at(x, y) !== GROUND.GOOD) continue;
    const d = rollDomain(ground, x, y, i);
    if (!d) continue;
    rolled++;
    assert.ok(d.land.length >= 19 && d.land.length <= START_CELLS);
    assert.deepEqual(d.land[0], [x, y]);
    for (const c of ringCells(x, y)) assert.ok(d.land.some((l) => l[0] === c[0] && l[1] === c[1]), `кольца ${c}`);
    for (const [a, b] of d.land) { assert.ok(centreDistance(a, b, x, y) <= START_REACH); assert.ok([GROUND.GOOD, GROUND.ROUGH].includes(ground.at(a, b))); }
    for (const [a, b] of d.water) assert.ok([GROUND.SEA, GROUND.INLAND].includes(ground.at(a, b)));
    const all = [...d.land, ...d.water];
    assert.equal(new Set(all.map(String)).size, all.length);
    assert.ok(connected(all));
  }
  assert.equal(rolled, 60);
  for (let seed = 0; seed < 20; seed++) {
    const d = rollDomain(flat(), 200, 200, seed);
    forms.add(JSON.stringify(toRuns(d)));
    // не круг: у ровного круга в 1077 клеток самая дальняя клетка в 17,3 иня
    assert.ok(Math.max(...d.land.map(([x, y]) => centreDistance(x, y, 200, 200))) > 19.5, `seed ${seed}`);
  }
  assert.equal(forms.size, 20);
  assert.deepEqual(rollDomain(flat(), 200, 200, 7), rollDomain(flat(), 200, 200, 7));
});

test('домен не заходит на чужие клетки, а без места не создаётся', () => {
  const taken = (x) => x > 205;
  const d = rollDomain(flat(), 200, 200, 3, taken);
  assert.ok([...d.land, ...d.water].every(([x]) => x <= 205));
  assert.equal(rollDomain(flat(), 200, 200, 3, (x) => x > 201 || x < 195), null);
  assert.equal(rollDomain(flat(GROUND.ROUGH), 200, 200, 3), null);
  assert.equal(rollDomain(flat(), 200, 200, 3, () => true), null);
});

test('наименьший домен: центр и два кольца клеток вокруг (24.12.2026)', () => {
  assert.equal(ringCells(200, 200).length, 19);
  assert.equal(ringCells(201, 201).length, 19);
  // свободной суши ровно на два кольца: домен из 19 клеток
  const ring = new Set(ringCells(200, 200).map(String));
  const d = rollDomain(flat(), 200, 200, 3, (x, y) => !ring.has(`${x},${y}`));
  assert.equal(d.land.length, 19);
  // большой домен, если места хватает, как раньше — 1077 клеток
  assert.equal(rollDomain(flat(), 200, 200, 3).land.length, START_CELLS);
  // одна занятая клетка во втором кольце — основать нельзя
  const [bx, by] = ringCells(200, 200)[18];
  assert.equal(ringsFree(flat(), 200, 200, (x, y) => x === bx && y === by), false);
  assert.equal(rollDomain(flat(), 200, 200, 3, (x, y) => x === bx && y === by), null);
  // море в кольце — тоже нельзя
  const sea = { ...flat(), at: (x, y) => (x === bx && y === by ? GROUND.SEA : GROUND.GOOD) };
  assert.equal(rollDomain(sea, 200, 200, 3), null);
});

test('отрезки рядов и контур описывают те же клетки', () => {
  const d = rollDomain(flat(), 200, 201, 5), runs = toRuns(d), cells = cellsOf(runs);
  assert.deepEqual(new Set(cells.map((c) => `${c.x},${c.y}`)), new Set([...d.land, ...d.water].map(String)));
  const area = (l) => l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + (x * b - a * y) / 2; }, 0);
  const total = contour(runs).reduce((s, l) => s + area(l), 0), cell = Math.sqrt(3) / 2;
  assert.ok(Math.abs(total / (cells.length * cell) - 1) < 0.03, `${total}`);
  assert.equal(contour([[10, 5, 5, 0]])[0].length, 6);
  assert.equal(contour([[11, 5, 6, 0]]).length, 1);
  const s = { runs };
  assert.equal(ownerOf([s], 200, 201), s);
  assert.equal(ownerOf([s], 200, 300), null);
});

test('подсказка на странице клетки: почему основать нельзя', () => {
  const me = { lord: true, count: 0, limit: 5, next_at: null }, at = { x: 100, y: 100 }, G = GROUND.GOOD;
  const s = (x) => ({ x, y: 100, name: 'Дуб', runs: [[100, x - 10, x + 10, 0]] });
  assert.equal(whyNot(at, G, [], me), null);
  assert.equal(whyNot(at, GROUND.ROUGH, [], me).code, 'rough');
  assert.equal(whyNot(at, GROUND.SEA, [], me).code, 'water');
  assert.equal(whyNot(at, G, [], { ...me, lord: false }).code, 'no_lord');
  assert.equal(whyNot(at, G, [s(99 + MIN_CENTRES)], me).code, 'near');
  assert.equal(whyNot(at, G, [s(100 + MIN_CENTRES)], me), null);
  assert.equal(whyNot(at, G, [{ ...s(160), runs: [[100, 90, 160, 0]] }], me).code, 'taken');
  assert.equal(whyNot(at, G, [], { ...me, count: 5 }).code, 'limit');
  assert.equal(whyNot(at, G, [], { ...me, count: 1, next_at: '2026-12-24T10:00:00Z' }, Date.parse('2026-12-24T09:59:00Z')).code, 'wait');
  assert.equal(whyNot(at, G, [], { ...me, count: 1, next_at: '2026-12-24T10:00:00Z' }, Date.parse('2026-12-24T10:00:00Z')), null);
  assert.equal(centreDistance(3, 5, 40, 22), straightDistance({ x: 3, y: 5 }, { x: 40, y: 22 }));
});

test('тексты поселений есть на трёх языках, у каждого кода сервера есть текст', () => {
  const keys = Object.keys(SETTLE_STRINGS.en).sort();
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(SETTLE_STRINGS[l]).sort(), keys);
  const sql = migration('0006_settlements');
  for (const [, code] of sql.matchAll(/settle_fail\('(\w+)'\)/g)) if (code !== 'rate') assert.ok(`settle.err.${code}` in SETTLE_STRINGS.en, code);
});

test('основание идёт через функцию settle с токеном игрока; код ошибки доходит до страницы', async () => {
  const calls = [], store = new Map([['wor.session', JSON.stringify({ access_token: 'a1', refresh_token: 'r1', expires_at: 9e12 })]]);
  const answers = [[200, { ok: true, id: 7 }], [400, { code: 'near' }]];
  const acc = createAccount({ url: 'https://s.test', key: 'k', storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    fetch: async (u, init) => { calls.push([u, init]); const [status, body] = answers.shift(); return new Response(JSON.stringify(body), { status }); } });
  assert.equal(await acc.settlements.found(5, 6, 'Дуб'), 7);
  assert.equal(calls[0][0], 'https://s.test/functions/v1/settle');
  assert.equal(calls[0][1].headers.Authorization, 'Bearer a1');
  assert.deepEqual(JSON.parse(calls[0][1].body), { x: 5, y: 6, name: 'Дуб' });
  await assert.rejects(acc.settlements.found(5, 6, 'Дуб'), (e) => e.code === 'near');
});

test('топографическая карта: горизонтали и вырезка областей', () => {
  // конус высотой 10: на уровне 5 — окружность радиуса 5
  const n = 41, hgt = Float32Array.from({ length: n * n }, (_, i) => 10 - Math.hypot(i % n - 20, Math.floor(i / n) - 20) / 2);
  const seg = isoline(hgt, n, n, 5);
  assert.ok(seg.length > 40);
  for (const [ax, ay, bx, by] of seg) for (const [x, y] of [[ax, ay], [bx, by]]) assert.ok(Math.abs(Math.hypot(x - 20, y - 20) - 10) < 0.1);
  assert.equal(isoline(hgt, n, n, 50).length, 0);
  assert.deepEqual([3, 8, 15, 40].map(intervalFor), [0.5, 1, 2, 5]);
  const c = hexCenter(2900, 1000), box = [c.X - 30, c.Y - 30, c.X + 30, c.Y + 30];
  const near = new Surface({ ...sfc, features: clipFeatures(sfc.features, box) }), all = new Surface(sfc);
  for (let i = 0; i < 200; i++) { const X = box[0] + (i * 7.3) % 60, Y = box[1] + (i * 3.1) % 60; assert.deepEqual(near.at(X, Y), all.at(X, Y)); }
});

test('соседи на наименьшем расстоянии: домены не накладываются, и каждому хватает земли', () => {
  assert.equal(MIN_CENTRES, 36); // автор игры, 30.12.2026
  for (let seed = 1; seed <= 12; seed++) {
    const owner = new Set(), taken = (x, y) => owner.has(`${x},${y}`);
    // шесть соседей вплотную вокруг, последний встаёт между ними
    for (const [i, [dx, dy]] of [[36, 0], [-36, 0], [18, 36], [-18, 36], [18, -36], [-18, -36], [0, 0]].entries()) {
      const d = rollDomain(flat(), 200 + dx, 200 + dy, seed * 31 + i, taken);
      assert.equal(d.land.length, START_CELLS);
      for (const [x, y] of d.land) { assert.ok(!taken(x, y)); owner.add(`${x},${y}`); }
    }
  }
});
