import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hexCenter } from '../js/coords.js';
import { Surface } from '../js/surface.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const fc = read('surface.geojson');
const s = new Surface(fc);

test('GeoJSON поверхности: море, суша, типы, высоты, озёра, реки', () => {
  const kinds = new Set(fc.features.map((f) => `${f.properties.layer}:${f.properties.kind}`));
  for (const k of ['water:sea', 'land:land', 'surface:steppe', 'surface:meadow', 'surface:marsh', 'surface:sand', 'surface:granite', 'surface:basalt', 'surface:limestone', 'surface:sandstone', 'surface:marble', 'surface:clay', 'relief:elevation', 'water:lake', 'water:river']) {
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
  for (const k of ['granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay']) assert.ok(geo.includes(k), k);
  for (const k of ['alluvium', 'peat']) assert.ok(!geo.includes(k), `в геологии нет: ${k}`);
  assert.ok(!geo.includes('slate'), 'камень — пять пород, сланца нет');
  const dep = fc.features.filter((f) => f.properties.layer === 'deposit');
  assert.ok(dep.length > 500, String(dep.length));
  const res = new Set(dep.flatMap((f) => f.properties.resources));
  for (const r of ['granite', 'basalt', 'limestone', 'sandstone', 'marble', 'iron', 'copper', 'tin', 'gold', 'coal', 'salt', 'clay', 'peat']) assert.ok(res.has(r), r);
  for (const r of ['sand', 'gravel']) assert.ok(!res.has(r), `среди месторождений нет: ${r}`); // песок — свойство поверхности, гравия нет
  assert.ok(!res.has('stone'), 'камень — по породам');
  assert.ok(!res.has('gravel'), 'гравия нет');
  // горы и скалы разбросаны по всему материку: в каждой полосе по 600 иней с запада на восток есть месторождение камня
  const STONE = ['granite', 'basalt', 'limestone', 'sandstone', 'marble'];
  const xs = dep.filter((f) => f.properties.resources.some((r) => STONE.includes(r))).map((f) => f.properties.center[0]);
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

// размер многоугольника: наибольшее расстояние между его вершинами (по внешнему кольцу)
function extent(ring) {
  let best = 0;
  const step = Math.max(1, Math.floor(ring.length / 400));
  for (let i = 0; i < ring.length; i += step) for (let j = i + step; j < ring.length; j += step) {
    best = Math.max(best, Math.hypot(ring[i][0] - ring[j][0], ring[i][1] - ring[j][1]));
  }
  return best;
}
const partsOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

test('горы по породам: базальт — самая длинная гора, мрамор — только карьеры', () => {
  const surf = (k) => fc.features.find((f) => f.properties.layer === 'surface' && f.properties.kind === k);
  const longest = (k) => Math.max(...partsOf(surf(k).geometry).map((p) => extent(p[0])));
  const basalt = longest('basalt');
  for (const k of ['granite', 'limestone', 'sandstone', 'marble']) assert.ok(basalt > 2 * longest(k), `${k}: ${longest(k)} против ${basalt}`);
  assert.ok(basalt > 1000, String(basalt));
  // мрамор не бывает горой: его месторождения — только карьеры, а карьеры — большие впадины
  const dep = fc.features.filter((f) => f.properties.layer === 'deposit');
  const marble = dep.filter((f) => f.properties.resources.includes('marble'));
  assert.ok(marble.length >= 5, String(marble.length));
  for (const f of marble) assert.equal(f.properties.origin, 'мраморный карьер');
  const pits = partsOf(surf('marble').geometry);
  assert.ok(pits.length >= 5 && pits.every((p) => extent(p[0]) > 30), 'карьеры большие');
  // клетка в середине карьера — мраморный карьер
  const q = marble[0].properties.center;
  assert.equal(s.at(q[0], q[1]).surface, 'marble');
});

test('кратеры на равнинах: чаша ниже вала, тип поверхности не меняется', async () => {
  const { gunzipSync } = await import('node:zlib');
  const meta = read('elevation.json');
  const buf = gunzipSync(readFileSync(new URL('../data/elevation.bin.gz', import.meta.url)));
  const q = new Uint16Array(buf.buffer, buf.byteOffset, buf.length / 2);
  const h = (x, y) => {
    const i = Math.round((x - meta.origin[0]) / meta.cell), j = Math.round((y - meta.origin[1]) / meta.cell);
    return q[j * meta.nx + i] * meta.scale;
  };
  const craters = fc.features.filter((f) => f.properties.layer === 'landform' && f.properties.kind === 'crater');
  assert.ok(craters.length >= 3, String(craters.length));
  for (const f of craters) {
    const ring = f.geometry.coordinates[0];
    const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    const r = f.properties.radius_yin;
    const rim = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => h(cx + Math.cos(k * Math.PI / 4) * r, cy + Math.sin(k * Math.PI / 4) * r)));
    assert.ok(rim - h(cx, cy) > 2, `${f.properties.name}: вал ${rim}, дно ${h(cx, cy)}`);
    assert.ok(!['granite', 'basalt', 'limestone', 'sandstone', 'marble'].includes(s.at(cx, cy).surface));
  }
});

test('глина — тип поверхности: клетки в местах добычи глины', () => {
  const clay = fc.features.filter((f) => f.properties.layer === 'deposit' && f.properties.origin === 'глиняный карьер');
  assert.ok(clay.length >= 20, String(clay.length));
  const hits = clay.filter((f) => s.at(...f.properties.center).surface === 'clay').length;
  assert.ok(hits >= clay.length * 0.8, `${hits} из ${clay.length}`);
});

test('глина — неоднородные пятна выходов, а не круги: много клочков и проплешин', () => {
  const g = fc.features.find((f) => f.properties.layer === 'surface' && f.properties.kind === 'clay').geometry;
  assert.equal(g.type, 'MultiPolygon');
  assert.ok(g.coordinates.length >= 30, String(g.coordinates.length));
  const holes = g.coordinates.reduce((n, p) => n + p.length - 1, 0);
  assert.ok(holes >= 5, String(holes));
});

test('быстрый поиск по полосам даёт то же, что полный перебор вершин', () => {
  const inPolys = (polys, x, y) => {
    let hit = false;
    for (const poly of polys) for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const sea = s.layers.find((l) => l.kind === 'sea'), land = s.layers.find((l) => l.layer === 'land'), relief = s.layers.filter((l) => l.layer === 'relief');
  // точки — псевдослучайные и ровно на вершинах контура (граничный случай сравнения по y)
  const pts = Array.from({ length: 250 }, (_, i) => [(i * 2654.435) % 5800, (i * 911.37) % 2065]);
  const coast = land.polys.flat().reduce((a, b) => (b.length > a.length ? b : a));
  for (let i = 0; i < 50; i++) pts.push([1500 + i * 40, coast[i * 7][1]]);
  for (const [x, y] of pts) {
    const a = s.at(x, y), min = Math.max(0, ...relief.filter((l) => inPolys(l.polys, x, y)).map((l) => l.min_yin));
    if (a.water !== 'lake') assert.equal(a.water === 'sea', inPolys(sea.polys, x, y), `море ${x},${y}`);
    if (a.elevation) assert.equal(a.elevation[0], min, `высота ${x},${y}`);
    if (a.surface) assert.ok(inPolys(land.polys, x, y), `суша ${x},${y}`);
  }
});

test('cell: тот же ответ, что at в центре клетки; правка ответа не портит запомненное', () => {
  for (let i = 0; i < 300; i++) {
    const x = (i * 1237) % 5800, y = (i * 733) % 2385, c = hexCenter(x, y), want = s.at(c.X, c.Y);
    const got = s.cell(x, y);
    assert.deepEqual(got, want);
    got.deposits.push({}); got.ore = 'gold'; got.water = 'x';
    assert.deepEqual(s.cell(x, y), want);
  }
});

test('prepare: считает те же клетки частями', () => {
  const p = new Surface(fc), cells = [{ x: 2700, y: 1000 }, { x: 2701, y: 1000 }];
  let steps = 0;
  for (const _ of p.prepare(cells)) steps++;
  assert.ok(steps > cells.length);
  assert.equal(p.memo.size, cells.length);
  for (const { x, y } of cells) assert.deepEqual(p.cell(x, y), s.cell(x, y));
});
