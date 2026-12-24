import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mySettlements, viewOf } from '../js/mydomains.js';
import { hexCenter } from '../js/coords.js';

test('my settlements: only mine, oldest first', () => {
  const list = [{ id: 5, mine: true }, { id: 2, mine: false }, { id: 3, mine: true }];
  assert.deepEqual(mySettlements(list).map((s) => s.id), [3, 5]);
  assert.deepEqual(mySettlements(undefined), []);
});

test('view of a settlement covers its whole domain', () => {
  const s = { x: 100, y: 50, runs: [[48, 98, 102, 0], [50, 95, 110, 0], [52, 99, 101, 1]] };
  const [x0, y0, x1, y1] = viewOf(s);
  for (const [y, a, b] of s.runs) for (const x of [a, b]) {
    const c = hexCenter(x, y);
    assert.ok(c.X >= x0 && c.X <= x1 && c.Y >= y0 && c.Y <= y1, `${x},${y}`);
  }
});

test('without a domain outline the view is around the centre', () => {
  const [x0, y0, x1, y1] = viewOf({ x: 10, y: 10, runs: [] });
  const c = hexCenter(10, 10);
  assert.ok(x0 < c.X && c.X < x1 && y0 < c.Y && c.Y < y1);
});
