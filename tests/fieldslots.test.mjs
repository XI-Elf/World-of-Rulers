import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldSlots, FIELD_INNER, SLOT_STEP, inPointyHex, slotCorners } from '../js/fieldslots.js';

test('поле: гексы мест для персонажей целиком помещаются в кольце между гексом клетки и внешним', () => {
  const slots = fieldSlots();
  assert.equal(slots.length, 66);
  assert.deepEqual(slots.map((s) => s.id), slots.map((_, i) => i));
  assert.equal(new Set(slots.map((s) => `${s.q},${s.r}`)).size, slots.length);
  const r = SLOT_STEP / Math.sqrt(3);
  for (const s of slots) {
    const x = s.left / 100 - 0.5, y = s.top / 100 - 0.5;
    for (const [vx, vy] of slotCorners(x, y, r)) {
      assert.ok(inPointyHex(vx, vy, 0.5, 1e-6), `ячейка ${s.id} выходит за внешний гекс`);
      assert.ok(!inPointyHex(vx, vy, FIELD_INNER / 2, -1e-6), `ячейка ${s.id} заходит на гекс клетки`);
    }
    // и сам гекс клетки не заходит в ячейку: ни одна его вершина не внутри ячейки
    for (let a = 0; a < 6; a++) {
      const R = FIELD_INNER / 2, hx = R * Math.cos(Math.PI / 6 + (a * Math.PI) / 3) - x, hy = R * Math.sin(Math.PI / 6 + (a * Math.PI) / 3) - y;
      assert.ok(!inPointyHex(hy, hx, r, -1e-6), `вершина гекса клетки внутри ячейки ${s.id}`);
    }
  }
  assert.deepEqual(fieldSlots(), slots);
});
