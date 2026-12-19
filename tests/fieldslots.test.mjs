import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldSlots, FIELD_INNER, SLOT_STEP } from '../js/fieldslots.js';

// гекс вершиной вверх с высотой h и центром в (50, 50), в процентах стороны поля
const inHex = (x, y, h) => {
  const R = h / 2, dx = Math.abs(x - 50), dy = Math.abs(y - 50);
  return dx <= (R * Math.sqrt(3)) / 2 + 1e-9 && dy <= R - dx / Math.sqrt(3) + 1e-9;
};

test('поле: 42 места для персонажей в кольце между гексом клетки и внешним гексом', () => {
  const slots = fieldSlots();
  assert.equal(slots.length, 42);
  assert.deepEqual(slots.map((s) => s.id), slots.map((_, i) => i));
  assert.equal(new Set(slots.map((s) => `${s.q},${s.r}`)).size, 42);
  const r = ((SLOT_STEP / Math.sqrt(3)) * 100); // радиус ячейки, %
  for (const s of slots) {
    assert.ok(!inHex(s.left, s.top, FIELD_INNER * 100), `центр ${s.id} внутри гекса клетки`);
    for (let a = 0; a < 6; a++) { // все вершины ячейки (плоский верх) внутри внешнего гекса
      const vx = s.left + r * Math.cos((a * Math.PI) / 3), vy = s.top + r * Math.sin((a * Math.PI) / 3);
      assert.ok(inHex(vx, vy, 100), `ячейка ${s.id} выходит за внешний гекс`);
    }
  }
  assert.deepEqual(fieldSlots(), slots); // всегда одинаково
});
