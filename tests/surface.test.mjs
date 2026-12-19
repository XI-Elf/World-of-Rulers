import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Surface } from '../js/surface.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const fc = read('surface.geojson');
const s = new Surface(fc);

test('GeoJSON поверхности: море, суша, типы, высоты, озёра, реки', () => {
  const kinds = new Set(fc.features.map((f) => `${f.properties.layer}:${f.properties.kind}`));
  for (const k of ['water:sea', 'land:land', 'surface:steppe', 'surface:meadow', 'surface:marsh', 'surface:sand', 'surface:rock', 'relief:elevation', 'water:lake', 'water:river']) {
    assert.ok(kinds.has(k), k);
  }
});

test('море вокруг материка и суша внутри', () => {
  assert.equal(s.at(-100, -100).water, 'sea');
  assert.equal(s.at(2900, 1000).water, null);
  assert.ok(s.at(2900, 1000).surface);
});

test('объекты хранятся отдельно от поверхности; деревьев нет', () => {
  const idx = read('objects/index.json');
  assert.deepEqual(idx.schema, ['type', 'variant', 'x', 'y', 'size_yin']);
  assert.ok(!('tree' in idx.variants), 'деревья убраны');
  assert.ok(Array.isArray(idx.variants.building));
  for (const [key, meta] of Object.entries(idx.chunks)) {
    const chunk = read(`objects/${meta.file}`);
    assert.equal(chunk.objects.length, meta.count);
    const [i, j] = key.split(',').map(Number);
    for (const [type, , x, y] of chunk.objects) {
      assert.notEqual(type, 'tree');
      assert.ok(Math.floor(x / idx.chunk_size_yin) === i && Math.floor(y / idx.chunk_size_yin) === j);
    }
  }
  assert.ok(!fc.features.some((f) => f.properties.layer === 'objects'));
});

test('геология покрывает сушу, месторождения есть по всей карте', () => {
  const geo = fc.features.filter((f) => f.properties.layer === 'geology').map((f) => f.properties.kind);
  for (const k of ['granite', 'basalt', 'limestone', 'sandstone', 'slate', 'marble', 'clay', 'alluvium', 'peat']) assert.ok(geo.includes(k), k);
  const dep = fc.features.filter((f) => f.properties.layer === 'deposit');
  assert.ok(dep.length > 500, String(dep.length));
  const res = new Set(dep.flatMap((f) => f.properties.resources));
  for (const r of ['stone', 'iron', 'copper', 'tin', 'gold', 'coal', 'salt', 'clay', 'sand', 'peat']) assert.ok(res.has(r), r);
  // горы и скалы разбросаны по всему материку: в каждой полосе по 600 иней с запада на восток есть месторождение камня
  const xs = dep.filter((f) => f.properties.resources.includes('stone')).map((f) => f.properties.center[0]);
  for (let x = 0; x < 5400; x += 600) assert.ok(xs.some((v) => v >= x && v < x + 600), `полоса ${x}`);
  const g = s.at(2900, 866);
  assert.ok(g.geology);
});

test('суша без другого типа — равнина, луга — пятна внутри неё', () => {
  assert.equal(s.at(2245.9, 856.2).surface, 'plain');
  assert.equal(s.at(2185.8, 1309).surface, 'meadow');
  const land = fc.features.find((f) => f.properties.layer === 'land');
  assert.match(land.properties.name, /равнина/);
});

test('лесной почвы нет', () => {
  assert.ok(!fc.features.some((f) => f.properties.kind === 'forest'));
});
