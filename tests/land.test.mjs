import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FieldGrid } from '../js/land.js';

const fc = JSON.parse(readFileSync(new URL('../data/continent.geojson', import.meta.url)));
const grid = new FieldGrid(fc.features[0]);

test('границы карты в инях', () => {
  const p = fc.features[0].properties;
  assert.equal(grid.maxX, Math.floor(p.width_yin));
  assert.equal(grid.maxY, Math.floor(p.height_yin / (Math.sqrt(3) / 2)));
  assert.ok(grid.maxX >= 5800 && grid.maxY >= 2384);
  assert.equal(grid.kind(-1, 0), 'outside');
  assert.equal(grid.kind(0, grid.maxY + 1), 'outside');
});

test('площадь гексов суши совпадает с площадью материка (гекс = √3/2 кв. иня)', () => {
  const area = fc.features[0].properties.area_yin2;
  const hexArea = grid.landCount * Math.sqrt(3) / 2;
  assert.ok(Math.abs(hexArea - area) / area < 0.002, `${hexArea} vs ${area}`);
});
