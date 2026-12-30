import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESOURCE_YIELD, yieldAt, depositQuality, EXTRACTION, objectStrength, QUALITY_MAX } from '../js/resources.js';
import { RESOURCE_NAMES } from '../js/surface.js';
import { QUALITY_MAX as TREE_QMAX } from '../js/trees.js';

test('у каждого ресурса карты есть выход, у ресурсов нет прочности', () => {
  for (const k of Object.keys(RESOURCE_NAMES)) assert.ok(RESOURCE_YIELD[k], `выход ресурса ${k}`);
  for (const y of Object.values(RESOURCE_YIELD)) assert.equal('strength' in y, false);
});

test('выход по качеству: 0 — нижний край, 100 — верхний; нет данных — null', () => {
  assert.equal(yieldAt('iron', 0), 0.10); assert.equal(yieldAt('iron', 100), 0.25);
  assert.ok(Math.abs(yieldAt('iron', 50) - 0.175) < 1e-12);
  assert.equal(yieldAt('granite', 37), 1); assert.equal(yieldAt('copper', 50), null);
  assert.equal(yieldAt('salt', 200), 0.235);
});

test('прочность объекта: 8 по справочнику при качестве 50, 4 при 0, 12 при 100', () => {
  assert.equal(objectStrength('granite_quarry', 50), 8); assert.equal(objectStrength('granite_quarry', 0), 4);
  assert.equal(objectStrength('iron_mine', 100), 12); assert.equal(objectStrength('salterns', 50), 20);
  assert.equal(objectStrength('guano_quarry', 50), null);
  for (const o of Object.values(EXTRACTION)) assert.ok(RESOURCE_YIELD[o.resource], o.resource);
});

test('качество месторождения 0–100, одинаковое у всех игроков, та же шкала, что у деревьев', () => {
  assert.equal(QUALITY_MAX, TREE_QMAX);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) { const q = depositQuality(i % 50, (i / 50) | 0, 'iron'); assert.ok(Number.isInteger(q) && q >= 0 && q <= 100); seen.add(q); }
  assert.ok(seen.size > 90);
  assert.equal(depositQuality(3, 4, 'gold'), depositQuality(3, 4, 'gold'));
});
