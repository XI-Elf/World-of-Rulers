// Подписи знаков под картой домена: тексты на трёх языках, только знаки, что есть на карте.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGEND_STRINGS, legendHtml } from '../js/topolegend.js';

test('подписи знаков: одни и те же ключи на трёх языках', () => {
  const keys = (l) => Object.keys(LEGEND_STRINGS[l]).sort();
  assert.deepEqual(keys('uk'), keys('en'));
  assert.deepEqual(keys('ru'), keys('en'));
});

test('подписи — только того, что есть на карте', () => {
  const base = { hue: 200, water: false, forest: false, contours: 0, top: false, cell: false, pawn: false, picked: false, types: [], site: false };
  const bare = legendHtml(base);
  assert.equal((bare.match(/<li>/g) || []).length, 3, 'центр, граница, за границей');
  const full = legendHtml({ ...base, water: true, forest: true, contours: 0.5, top: true, cell: true, pawn: true, picked: true, types: ['house', 'fishery'], site: true });
  assert.equal((full.match(/<li>/g) || []).length, 3 + 2 + 8);
  assert.ok(full.includes('#e8583a') && full.includes('#38c6f4'), 'цвета построек как на карте');
});
