// Слой лесов (data/trees.bin.gz, tools/trees_place.mjs): доля леса, где растут деревья, кто с кем растёт.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodeTrees, setTreeLayer, treeAt, TREES } from '../js/trees.js';
import { rasterizeCells, SURFACES, cellSurf, cellWater } from '../js/terrain/hexstore.js';

const meta = JSON.parse(fs.readFileSync('data/trees.json'));
const layer = await decodeTrees(meta, new Uint8Array(fs.readFileSync('data/trees.bin.gz')));
setTreeLayer(layer);
const fc = JSON.parse(fs.readFileSync('data/surface.geojson'));
const cells = rasterizeCells(fc, meta.w, meta.h);

test('лес — около 35 % суши, как в Европе', () => {
  assert.ok(meta.forest_share >= 33 && meta.forest_share <= 37, `${meta.forest_share} %`);
});

test('нет деревьев на воде, лугу, мраморе и сухом русле; породы — только известные игре', () => {
  const bad = new Set(['meadow', 'marble', 'drybed']);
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
    assert.ok((c >> 2) <= 6, 'стадия 1–7');
  }
  assert.ok(n / land > 0.3);
});

test('на песке (бор) нет дуба; стадии и густота разные', () => {
  const stages = new Set(), counts = new Set();
  for (let i = 0; i < cells.length; i++) {
    if (!layer.sp[i]) continue;
    const y = Math.floor(i / meta.w), x = i - y * meta.w, t = treeAt(x, y, 'plain');
    stages.add(t.stage); counts.add(t.count);
    if (SURFACES[cellSurf(cells[i])] === 'sand' && (cells[i] >> 6) === 0) assert.notEqual(t.species, 'oak', `дуб на песке ${x},${y}`);
  }
  assert.equal(stages.size, 7);
  assert.equal(counts.size, 4);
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
