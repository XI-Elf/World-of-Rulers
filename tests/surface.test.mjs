import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Surface } from '../js/surface.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const fc = read('surface.geojson');
const s = new Surface(fc);

test('GeoJSON поверхности: море, суша, типы, высоты, озёра, реки', () => {
  const kinds = new Set(fc.features.map((f) => `${f.properties.layer}:${f.properties.kind}`));
  for (const k of ['water:sea', 'land:land', 'surface:forest', 'surface:steppe', 'surface:marsh', 'surface:sand', 'surface:rock', 'relief:elevation', 'water:lake', 'water:river']) {
    assert.ok(kinds.has(k), k);
  }
});

test('море вокруг материка и суша внутри', () => {
  assert.equal(s.at(-100, -100).water, 'sea');
  assert.equal(s.at(2900, 1000).water, null);
  assert.ok(s.at(2900, 1000).surface);
});

test('объекты хранятся отдельно от поверхности', () => {
  const idx = read('objects/index.json');
  assert.deepEqual(idx.schema, ['type', 'variant', 'x', 'y', 'size_yin']);
  const total = Object.values(idx.chunks).reduce((a, c) => a + c.count, 0);
  assert.ok(total > 100000, String(total));
  const [key, meta] = Object.entries(idx.chunks)[0];
  const chunk = read(`objects/${meta.file}`);
  assert.equal(chunk.objects.length, meta.count);
  const [i, j] = key.split(',').map(Number);
  for (const [, , x, y] of chunk.objects) {
    assert.ok(Math.floor(x / idx.chunk_size_yin) === i && Math.floor(y / idx.chunk_size_yin) === j);
  }
  assert.ok(!fc.features.some((f) => f.properties.layer === 'objects'));
});
