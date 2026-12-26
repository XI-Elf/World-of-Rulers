import test from 'node:test';
import assert from 'node:assert/strict';
import { PAWN_SLOTS, slotNear, sideOf, mapOffset, MAP_PAWN_R, layoutOnField, pawnDots } from '../js/pawns.js';
import { hexCenter, neighbors } from '../js/coords.js';
import { fieldSlots, SLOT_R } from '../js/fieldslots.js';
import { PAWN_STRINGS } from '../js/pawnstrings.js';
import { SETTLE_STRINGS } from '../js/settlestrings.js';
import { createAccount } from '../js/account.js';

const HEX_R = 1 / Math.sqrt(3);

test('19 мест пешки: центр, внутреннее и внешнее кольцо гекса; номера 0–6 прежние', () => {
  assert.deepEqual(PAWN_SLOTS.map((s) => s.field).sort((a, b) => a - b), fieldSlots().map((s) => s.id));
  assert.deepEqual(PAWN_SLOTS.map((s) => s.ring), [0, ...Array(6).fill(1), ...Array(12).fill(2)]);
  const h = Math.sqrt(3) / 2, near = (i, x, y) => assert.ok(Math.hypot(PAWN_SLOTS[i].x - x, PAWN_SLOTS[i].y - y) < 1e-6, `место ${i}`);
  [[0, 0], [1, 0], [0.5, h], [-0.5, h], [-1, 0], [-0.5, -h], [0.5, -h]].forEach(([x, y], i) => near(i, x, y));
  near(7, 2, 0); near(8, 1.5, h); near(13, -2, 0); near(18, 1.5, -h);
});

test('пешка — 1/7 малого (внутреннего) гекса по площади, на поле и на карте', () => {
  const innerArea = 7 * (3 * Math.sqrt(3) / 2) * SLOT_R ** 2, slotArea = (3 * Math.sqrt(3) / 2) * SLOT_R ** 2;
  assert.ok(Math.abs(slotArea * 7 - innerArea) < 1e-12);
  assert.ok(Math.abs(MAP_PAWN_R ** 2 * 7 - HEX_R ** 2) < 1e-12, 'на карте: гекс клетки в √7 раз крупнее пешки');
  for (const s of PAWN_SLOTS) { const o = mapOffset(s.i); assert.ok(Math.hypot(o.dx, o.dy) + MAP_PAWN_R * 0.87 <= HEX_R + 1e-9, 'пешка внутри клетки'); }
});

test('перетаскивание: место под точкой, за внешней гранью — соседний гекс в ту сторону', () => {
  for (const s of PAWN_SLOTS) assert.equal(slotNear(s.x + 0.1, s.y - 0.1), s.i);
  assert.equal(slotNear(2.45, 0), 7);
  assert.equal(slotNear(2.55, 0), null, 'за гранью');
  assert.equal(slotNear(0, 2.4), null);
  // сторона на поле (y вниз) совпадает с направлением на соседа (север вверх)
  for (const y0 of [10, 11]) for (const d of neighbors(20, y0)) {
    const c = hexCenter(20, y0), n = hexCenter(d.x, d.y);
    assert.equal(sideOf((n.X - c.X) * 2.6, -(n.Y - c.Y) * 2.6), d.key);
  }
  assert.equal(sideOf(-2.6, -0.2), 'W'); assert.equal(sideOf(2.5, -0.3), 'E');
});

test('несколько пешек на одном месте видны все', () => {
  const l = layoutOnField([{ id: 2, slot: 3 }, { id: 1, slot: 3 }, { id: 5, slot: 0 }]);
  assert.equal(l.length, 3);
  const at3 = l.filter((q) => q.pawn.slot === 3);
  assert.notDeepEqual([at3[0].x, at3[0].y], [at3[1].x, at3[1].y]);
});

test('тексты пешек на трёх языках, одни и те же ключи', () => {
  const keys = (o) => Object.keys(o).sort();
  assert.deepEqual(keys(PAWN_STRINGS.uk), keys(PAWN_STRINGS.en));
  assert.deepEqual(keys(PAWN_STRINGS.ru), keys(PAWN_STRINGS.en));
  for (const l of ['en', 'uk', 'ru']) assert.ok(SETTLE_STRINGS[l]['settle.err.away'] && SETTLE_STRINGS[l]['settle.away']);
});

test('клиент: ход пешки и ошибки сервера', async () => {
  const calls = [];
  const fetch = async (url, o) => {
    calls.push([url, JSON.parse(o.body)]);
    if (url.endsWith('/pawn_move')) return { ok: false, status: 400, text: async () => JSON.stringify({ message: 'pawn: not_yours' }) };
    return { ok: true, status: 200, text: async () => JSON.stringify({ seq: 7, pawns: [] }) };
  };
  const store = new Map([['wor.session', JSON.stringify({ access_token: 't', refresh_token: 'r', expires_at: Date.now() + 3600e3 })]]);
  const acc = createAccount({ url: 'https://x.test', key: 'k', fetch, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } });
  assert.deepEqual(await acc.pawns.map(), { seq: 7, pawns: [] });
  await assert.rejects(acc.pawns.move(3, 10, 20, 4), (e) => e.code === 'pawn_not_yours');
  assert.deepEqual(calls.at(-1)[1], { p_character: 3, p_x: 10, p_y: 20, p_slot: 4 });
});

test('миникарты: точки стоящих — на своих местах, своя идущая — на дороге, выбранная поверх', () => {
  const dots = pawnDots({
    at: performance.now(),
    pawns: [{ id: 1, x: 10, y: 20, slot: 0, mine: true }, { id: 2, x: 10, y: 20, slot: 1, mine: false }],
    // три клетки на восток, 3 с на клетку; прошло 4,5 с — полторы клетки
    mine: [{ id: 1, x: 10, y: 20, slot: 0, walk: null }, { id: 3, x: 13, y: 20, slot: 0, walk: { x: 10, y: 20, path: 'aaa', sec: 4.5 } }, { id: 4, x: null, y: null, walk: null }],
  }, 1);
  assert.deepEqual(dots.map((d) => d.id), [2, 3, 1], 'каждая один раз, не вышедшей на карту нет, выбранная последней');
  assert.deepEqual(dots.map((d) => d.sel), [false, false, true]);
  const c = hexCenter(10, 20), by = (id) => dots.find((d) => d.id === id);
  assert.deepEqual([by(1).X, by(1).Y], [c.X, c.Y]);
  assert.ok(by(2).X > c.X, 'место 1 — к востоку от центра');
  assert.ok(Math.abs(by(3).X - c.X - 1.5) < 0.01 && Math.abs(by(3).Y - c.Y) < 1e-9);
});

test('чужая пешка не считается выбранной', () => {
  assert.equal(pawnDots({ at: 0, mine: [], pawns: [{ id: 9, x: 1, y: 1, slot: 0, mine: false }] }, 9)[0].sel, false);
});
