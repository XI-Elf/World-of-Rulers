// Переходы пешек: шаги, проверка дороги, положение в пути, поиск дороги, подписи, клиент.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { GROUND, makeGround } from '../supabase/functions/_shared/domainshape.js';
import { stepTo, checkRoute, readRoad, roadAt, STEP_SEC } from '../supabase/functions/_shared/march.js';
import { findRoute } from '../js/route.js';
import { duration, arrival } from '../js/march.js';
import { whereIs } from '../js/pawns.js';
import { pawnError } from '../js/pawnstrings.js';
import { neighbor, stepDistance } from '../js/coords.js';
import { SLOTS, SKILLS, UNIT_STRINGS, unitTab } from '../js/unitstrings.js';
import { nextPath } from '../js/startstrings.js';
import { createAccount } from '../js/account.js';
import { setLang } from '../js/i18n.js';

const read = (f) => readFileSync(new URL(`../data/${f}`, import.meta.url));
const { w, h } = JSON.parse(read('ground.json'));
const real = makeGround(new Uint8Array(gunzipSync(read('ground.bin.gz'))), w, h);
/** Местность из рисунка: строки с севера на юг; . ровная, ^ горы, ~ река, # море (и за краем). */
const draw = (...rows) => ({ w: rows[0].length, h: rows.length, at: (x, y) => ({ '.': GROUND.GOOD, '^': GROUND.ROUGH, '~': GROUND.INLAND })[rows[rows.length - 1 - y]?.[x]] ?? GROUND.SEA });

test('шаги совпадают с соседями на карте', () => {
  for (const y of [10, 11, -3]) ['E', 'NE', 'NW', 'W', 'SW', 'SE'].forEach((k, d) => { const n = neighbor(5, y, k); assert.deepEqual(stepTo(5, y, d), [n.x, n.y], `${k} ${y}`); });
});

test('скорость — правило автора: 3 секунды между соседними клетками', () => assert.equal(STEP_SEC, 3));

test('где пешка в пути (та же дорога, что в supabase/tests/pawns_test.sql); шаг — 3 с (автор, 25.12.2026)', () => {
  const road = readRoad({ x: 10, y: 10, path: 'abcdefbagm' }), at = (sec) => { const m = roadAt(road, sec); return [m.x, m.y]; };
  const S = STEP_SEC;
  assert.deepEqual([0, S - 0.1, S, 2 * S, S * 6, S * 9, S * 10, S * 13, 1e9].map(at),
    [[10, 10], [10, 10], [11, 10], [11, 11], [10, 10], [11, 11], [12, 11], [12, 11], [13, 11]]);
  assert.equal(road.sec, S * 14);
  const m = roadAt(readRoad({ x: 0, y: 0, path: 'aag' }), 1.5 * S);
  assert.deepEqual([m.done, m.part], [1, 0.5]);
  const p = whereIs({ x: 3, y: 0, walk: { x: 0, y: 0, path: 'aag', sec: 1.5 * S } }, performance.now());
  assert.ok(p.walking && Math.abs(p.left - 2.5 * S) < 1); assert.deepEqual([p.to, p.next], [{ x: 3, y: 0 }, [2, 0]]);
  assert.deepEqual(whereIs({ x: 3, y: 4, walk: null }), { x: 3, y: 4, walking: false });
  assert.equal(whereIs({ x: null }), null);
});

test('сервер проверяет дорогу по местности', () => {
  const g = draw('..^~.#');
  assert.deepEqual(checkRoute(g, 0, 0, '0000'), { path: 'agma', x: 4, y: 0, cost: 8 });
  assert.equal(checkRoute(g, 0, 0, '00000').code, 'sea');
  for (const bad of ['', '06', 'a', null, 5]) assert.equal(checkRoute(g, 0, 0, bad).code, 'bad_request');
  assert.equal(checkRoute({ at: () => GROUND.GOOD }, 0, 0, '0'.repeat(5000)).cost, 5000, 'длина не ограничена');
});

test('поиск дороги: обход, вода, край', () => {
  const g = draw('.......', '..^^^..', '.......');
  assert.equal(findRoute(g, { x: 1, y: 1 }, { x: 5, y: 1 }).cost, 5, 'горы дешевле обойти');
  assert.equal(findRoute(g, { x: 1, y: 1 }, { x: 1, y: 1 }).code, 'here');
  assert.equal(findRoute(draw('.~.'), { x: 0, y: 0 }, { x: 2, y: 0 }).cost, 5, 'реку переходят вброд');
  assert.equal(findRoute(draw('.~.'), { x: 0, y: 0 }, { x: 1, y: 0 }).code, 'water');
  assert.equal(findRoute(draw('.#.'), { x: 0, y: 0 }, { x: 2, y: 0 }).code, 'no_way');
  assert.equal(findRoute({ w: 5800, h: 3, at: () => GROUND.GOOD }, { x: 0, y: 0 }, { x: 5700, y: 0 }).steps, 5700, 'дольше 12 часов');
});

test('поиск дороги на настоящей карте: сервер её принимает, она не короче прямой', () => {
  let found = 0;
  for (let i = 0; i < 60; i++) {
    const a = { x: (i * 1931) % w, y: (i * 977) % h }, b = { x: a.x + ((i * 37) % 300) - 150, y: a.y + ((i * 53) % 200) - 100 };
    if (real.at(a.x, a.y) !== GROUND.GOOD) continue;
    const r = findRoute(real, a, b);
    if (r.code) continue;
    found++;
    const road = checkRoute(real, a.x, a.y, r.dirs);
    assert.deepEqual([road.x, road.y, road.cost], [b.x, b.y, r.cost]);
    assert.ok(r.steps >= stepDistance(a, b));
    assert.equal(r.sec, r.cost * STEP_SEC);
    const way = readRoad({ ...a, path: r.path }), end = roadAt(way, r.sec);
    assert.deepEqual([end.x, end.y, way.sec], [b.x, b.y, r.sec]);
  }
  assert.ok(found > 10, String(found));
});

test('подписи: одинаковые ключи и подстановки на всех языках', () => {
  const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const lang of ['uk', 'ru']) {
    assert.deepEqual(Object.keys(UNIT_STRINGS[lang]).sort(), Object.keys(UNIT_STRINGS.en).sort());
    for (const [k, v] of Object.entries(UNIT_STRINGS[lang])) { assert.ok(v, k); assert.equal(holes(v), holes(UNIT_STRINGS.en[k]), k); }
  }
  for (const k of [...SLOTS.map((s) => `slot.${s}`), ...SKILLS.map((s) => `skill.${s}`)]) assert.ok(UNIT_STRINGS.en[k], k);
  setLang('en');
  assert.deepEqual([25, 60, 384, 4800, 97200].map(duration), ['25″', '1′ 0″', '6′ 24″', '1 h 20′', '1 d 3 h']);
  const now = new Date(2026, 11, 24, 20, 40, 41);
  assert.equal(arrival(25, now), 'Today 20:41:06');
  assert.equal(arrival(4 * 3600, now), 'Tomorrow 00:40:41');
  assert.match(arrival(30 * 3600, now), /26.* 02:40:41$/);
  assert.equal(pawnError('pawn_walking'), pawnError('walking'));
  assert.match(pawnError('no_way'), /by land/);
  assert.equal(unitTab('#skills'), 'skills');
  assert.equal(unitTab('#nope'), 'equipment');
});

test('адреса страниц лорда и возврат на них после входа', () => {
  const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
  for (const [p, f] of [['/lord', '/lord.html'], ['/lord/unit', '/lord.html'], ['/lord/:id', '/lord.html'], ['/account', '/account.html']]) {
    assert.ok(v.rewrites.some((r) => r.source === p && r.destination === f), p);
    if (!p.includes(':')) assert.equal(nextPath(`?next=${encodeURIComponent(p)}`), p);
  }
  assert.equal(nextPath('?next=/lord/../x'), '/map');
});

test('клиент: приказы идут в функцию march с токеном, коды ошибок доходят', async () => {
  const calls = [];
  const store = new Map([['wor.session', JSON.stringify({ access_token: 'a1', refresh_token: 'r1', expires_at: Date.now() + 1e6 })]]);
  const a = createAccount({ url: 'https://s.test', key: 'pk', storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    fetch: async (url, init) => { calls.push([new URL(url).pathname, JSON.parse(init.body), init.headers.Authorization]); return { ok: calls.length < 2, status: 409, text: async () => '{"code":"moved"}' }; } });
  await a.pawns.appear(7, [1, 2]);
  await assert.rejects(a.pawns.march(7, [1, 2], '003'), (e) => e.code === 'pawn_moved');
  assert.deepEqual(calls, [['/functions/v1/march', { pawn: 7, appear: [1, 2] }, 'Bearer a1'], ['/functions/v1/march', { pawn: 7, from: [1, 2], dirs: '003' }, 'Bearer a1']]);
});
