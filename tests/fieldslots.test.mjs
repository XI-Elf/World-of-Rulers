import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldSlots, slotCorners, FIELD_W, FIELD_H } from '../js/fieldslots.js';

test('поле: 19 одинаковых гексов — центр, 6 вокруг (внутренний гекс из 7) и 12 снаружи', () => {
  const s = fieldSlots();
  assert.equal(s.length, 19);
  const byRing = [0, 1, 2].map((k) => s.filter((x) => x.ring === k).length);
  assert.deepEqual(byRing, [1, 6, 12]);
  assert.equal(new Set(s.map((x) => `${x.q},${x.r}`)).size, 19);
  const c = s.find((x) => x.ring === 0);
  assert.deepEqual([c.left, c.top], [50, 50]);
  // соседи внутреннего кольца на расстоянии 1, гексы не налезают друг на друга и не выходят за поле
  for (const a of s.filter((x) => x.ring === 1)) assert.ok(Math.abs(Math.hypot(a.x, a.y) - 1) < 1e-9);
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) assert.ok(Math.hypot(s[i].x - s[j].x, s[i].y - s[j].y) >= 1 - 1e-9);
  for (const a of s) for (const [vx, vy] of slotCorners(a.x, a.y)) assert.ok(Math.abs(vx) <= FIELD_W / 2 + 1e-9 && Math.abs(vy) <= FIELD_H / 2 + 1e-9);
});

test('контуры поля: у внутреннего гекса из 7 — 18 рёбер, у всего поля из 19 — 30', async () => {
  const { outlineOf } = await import('../js/fieldslots.js');
  const s = fieldSlots();
  assert.equal(outlineOf(s.filter((x) => x.ring <= 1)).length, 18);
  assert.equal(outlineOf(s).length, 30);
});
