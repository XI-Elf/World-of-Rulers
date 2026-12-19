import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldSlots, FIELD_INNER, SLOT_STEP, inFlatHex, inPointyHex } from '../js/fieldslots.js';

test('поле: места для персонажей в кольце между гексом клетки и внешним гексом с плоским верхом', () => {
  const slots = fieldSlots();
  assert.ok(slots.length >= 30, `мест ${slots.length}`);
  assert.deepEqual(slots.map((s) => s.id), slots.map((_, i) => i));
  assert.equal(new Set(slots.map((s) => `${s.q},${s.r}`)).size, slots.length);
  const r = SLOT_STEP / Math.sqrt(3);
  for (const s of slots) {
    const x = s.left / 100 - 0.5, y = s.top / 100 - 0.5;
    assert.ok(!inPointyHex(x, y, FIELD_INNER / 2), `центр ${s.id} внутри гекса клетки`);
    for (let a = 0; a < 6; a++) {
      const vx = x + r * Math.cos(Math.PI / 6 + (a * Math.PI) / 3), vy = y + r * Math.sin(Math.PI / 6 + (a * Math.PI) / 3);
      assert.ok(inFlatHex(vx, vy, 0.5), `ячейка ${s.id} выходит за внешний гекс`);
    }
  }
  assert.deepEqual(fieldSlots(), slots);
});
