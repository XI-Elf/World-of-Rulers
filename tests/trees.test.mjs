// Слой лесов (data/trees.bin.gz, tools/trees_place.mjs): доля леса, где растут деревья, кто с кем растёт.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodeTrees, setTreeLayer, treeAt, TREES, treeCode, atlasRow, ATLAS_ROWS, STAGE_H, WOOD, woodOf, STRENGTH, maxStrength, strengthOf, WOOD_FACTOR, woodPerTree, treeQuality, QUALITY_MAX } from '../js/trees.js';
import { rasterizeCells, SURFACES, cellSurf, cellWater } from '../js/terrain/hexstore.js';

const meta = JSON.parse(fs.readFileSync('data/trees.json'));
const layer = await decodeTrees(meta, new Uint8Array(fs.readFileSync('data/trees.bin.gz')));
setTreeLayer(layer);
const fc = JSON.parse(fs.readFileSync('data/surface.geojson'));
const cells = rasterizeCells(fc, meta.w, meta.h);

test('лес — около 36 % суши: 27 % и ещё 9 % в пустых областях (автор, 31.12.2026)', () => {
  assert.ok(meta.forest_share >= 35 && meta.forest_share <= 37.5, `${meta.forest_share} %`);
});

test('нет деревьев на воде, болоте, мраморе и сухом русле; породы — только известные игре', () => {
  const bad = new Set(['marsh', 'marble', 'drybed']);
  let n = 0, land = 0;
  for (let i = 0; i < cells.length; i++) {
    const s = SURFACES[cellSurf(cells[i])], water = cellWater(cells[i]);
    if (s && !water) land++;
    if (!layer.sp[i]) continue;
    n++;
    assert.ok(s && !water, `дерево на воде, клетка ${i}`);
    assert.equal(cells[i] >> 6, 0, `дерево на береге или побережье, клетка ${i}`);
    assert.ok(!bad.has(s), `дерево на «${s}», клетка ${i}`);
    assert.ok(TREES[layer.species[layer.sp[i] - 1]], 'неизвестная порода');
    const c = layer.sc[i];
    assert.ok(((c >> 2) & 15) <= 11 && !(c & 128), 'строка атласа 1–12, старший бит пуст (64 — отметка TIGHT)');
  }
  assert.ok(n / land > 0.35);
});

test('больших безлесных областей не осталось, кроме болот, скал и глины (автор, 31.12.2026)', () => {
  const S = 60; // квадрат 60×60 гексов
  let checked = 0;
  for (let y0 = 0; y0 + S <= meta.h; y0 += S) for (let x0 = 0; x0 + S <= meta.w; x0 += S) {
    let ok = 0, trees = 0;
    for (let y = y0; y < y0 + S; y++) for (let x = x0; x < x0 + S; x++) {
      const i = y * meta.w + x, s = SURFACES[cellSurf(cells[i])];
      if (!cellWater(cells[i]) && ['steppe', 'plain', 'meadow', 'sand'].includes(s)) ok++;
      if (layer.sp[i] && (layer.sc[i] & 3)) trees++;
    }
    if (ok < S * S * 0.9) continue;
    checked++;
    assert.ok(trees > 0, `нет леса в квадрате ${x0},${y0}`);
  }
  assert.ok(checked > 300, `${checked}`);
});

test('на песке (бор) нет дуба; стадии и густота разные', () => {
  const stages = new Set(), counts = new Set(), dead = new Set();
  for (let i = 0; i < cells.length; i++) {
    if (!layer.sp[i]) continue;
    const y = Math.floor(i / meta.w), x = i - y * meta.w, t = treeAt(x, y, 'plain');
    stages.add(t.stage); counts.add(t.count); if (t.dead) dead.add(t.stage);
    if (SURFACES[cellSurf(cells[i])] === 'sand' && (cells[i] >> 6) === 0) assert.notEqual(t.species, 'oak', `дуб на песке ${x},${y}`);
  }
  assert.equal(stages.size, 6);
  assert.equal(counts.size, 4);
  assert.equal(dead.size, 6, 'мёртвые деревья на каждой стадии (автор, 29.12.2026)');
});

test('строка атласа: живые 1–6, мёртвые 7–12 той же стадии и того же размера', () => {
  for (let row = 1; row <= ATLAS_ROWS; row++) for (let n = 1; n <= 4; n++) {
    const t = treeCode('oak', ((row - 1) << 2) | (n - 1));
    assert.equal(t.row, row); assert.equal(t.count, n);
    assert.equal(t.dead, row > 6); assert.equal(atlasRow(t.stage, t.dead), row);
    assert.equal(STAGE_H[row - 1], STAGE_H[t.stage - 1]);
  }
});

test('древесина с дерева по стадиям, мёртвое — как живое (автор, 29.12.2026)', () => {
  assert.deepEqual(WOOD[1], [1, 9]); assert.deepEqual(WOOD[5], [280, 340]);
  for (let s = 1; s < WOOD.length; s++) assert.ok(WOOD[s][0] > WOOD[s - 1][1], `зазор между стадиями ${s} и ${s + 1}`);
  assert.deepEqual(woodOf({ species: 'pine', stage: 6, dead: true, count: 3 }), { type: 'pine', min: 840, max: 1020 });
  assert.deepEqual(woodOf({ species: 'oak', stage: 1, count: 4 }), { type: 'oak', min: 0, max: 0 });
});

test('в лесу на гексе 2–4 дерева купой, одно дерево — только одиночные в поле (автор, 27.12.2026)', () => {
  let ones = 0;
  for (let i = 0; i < layer.sc.length; i++) if (layer.sp[i] && (layer.sc[i] & 3) === 0) ones++;
  assert.equal(ones, meta.lone_trees, 'гексов с одним деревом столько же, сколько одиночных деревьев в поле');
  assert.ok(meta.lone_trees > 0 && meta.lone_trees < meta.forest_hexes * 0.1);
});

test('treeAt: без поверхности и на воде — null', () => {
  assert.equal(treeAt(-1, 0, 'plain'), null);
  assert.equal(treeAt(0, 0, null), null);
});

test('loadTrees: загружает и распаковывает слой', async () => {
  const saved = globalThis.fetch;
  globalThis.fetch = async (u) => { const b = fs.readFileSync('.' + u); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  try {
    const { loadTrees } = await import('../js/trees.js?fresh');
    const l = await loadTrees();
    assert.equal(l.w, meta.w);
    assert.deepEqual(Array.from(l.sp.subarray(0, 1000)), Array.from(layer.sp.subarray(0, 1000)));
  } finally { globalThis.fetch = saved; }
});

test('прочность деревьев: дуб 180 молодой, 360 древний, растёт со стадией, у мёртвого 0', () => {
  assert.equal(maxStrength('oak', 2), 180); assert.equal(maxStrength('oak', 6), 360); assert.equal(maxStrength('oak', 1), 90);
  for (const k of Object.keys(TREES)) assert.ok(STRENGTH[k], `прочность породы ${k}`);
  for (const [k, row] of Object.entries(STRENGTH)) {
    assert.equal(row.length, 6, k);
    for (let s = 1; s < 6; s++) assert.ok(row[s] > row[s - 1], `${k}: стадия ${s + 1} прочнее ${s}`);
  }
  assert.ok(maxStrength('beech', 6) > maxStrength('oak', 6) && maxStrength('spruce', 6) < maxStrength('pine', 6));
  assert.equal(strengthOf({ species: 'birch', stage: 4, count: 2 }), 235);
  assert.equal(strengthOf({ species: 'pine', stage: 5, dead: true, count: 1 }), 0);
});

test('древесина по породе: по объёму ствола, дуб и сосна как в таблице, ель больше, берёза меньше', () => {
  for (const k of Object.keys(TREES)) assert.ok(WOOD_FACTOR[k], `коэффициент древесины породы ${k}`);
  assert.deepEqual(woodPerTree('oak', 6), [280, 340]); assert.deepEqual(woodPerTree('oak', 2), [1, 9]);
  assert.deepEqual(woodPerTree('spruce', 6), [389, 473]); assert.deepEqual(woodPerTree('birch', 6), [244, 296]);
  assert.deepEqual(woodPerTree('birch', 2), [1, 8]); assert.deepEqual(woodPerTree('pine', 1), [0, 0]);
  assert.deepEqual(woodOf({ species: 'birch', stage: 4, dead: true, count: 2 }), { type: 'birch', min: 104, max: 156 });
  for (const k of Object.keys(WOOD_FACTOR)) for (let s = 3; s <= 6; s++) assert.ok(woodPerTree(k, s)[0] > woodPerTree(k, s - 1)[1], `${k}: зазор ${s - 1}–${s}`);
});

test('качество дерева 0–100: у каждого дерева своё, у всех игроков одинаковое', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const q = treeQuality(i % 50, (i / 50) | 0, i % 4);
    assert.ok(Number.isInteger(q) && q >= 0 && q <= QUALITY_MAX); seen.add(q);
  }
  assert.ok(seen.size > 90, 'качество разное');
  assert.equal(treeQuality(10, 20, 1), treeQuality(10, 20, 1));
});

test('12 % леса — на лугах (автор, 24.12.2026)', () => {
  assert.ok(meta.meadow_share_of_forest >= 10 && meta.meadow_share_of_forest <= 18, `${meta.meadow_share_of_forest} %`);
});
