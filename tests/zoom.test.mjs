// Карта одна при любом зуме (автор, 23.12.2026): размер узора и деревья не зависят от масштаба;
// на скалах и глине деревьев нет.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodeTrees, rnd, SPOT_SEED } from '../js/trees.js';
import { TreeIndex } from '../js/terrain/gltrees.js';
import { rasterizeCells, SURFACES, cellSurf } from '../js/terrain/hexstore.js';

const meta = JSON.parse(fs.readFileSync('data/trees.json'));
const layer = await decodeTrees(meta, new Uint8Array(fs.readFileSync('data/trees.bin.gz')));
const cells = rasterizeCells(JSON.parse(fs.readFileSync('data/surface.geojson')), meta.w, meta.h);
const BARE = new Set(['rock', 'granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay']);
const bare = (i) => BARE.has(SURFACES[cellSurf(cells[i])]);

test('на скалах и глине нет деревьев, рядом с ними — купа не больше двух деревьев', () => {
  const { w, h } = layer;
  for (let i = 0; i < cells.length; i++) {
    if (!layer.sp[i]) continue;
    assert.ok(!bare(i), `дерево на скале или глине, клетка ${i}`);
    if ((layer.sc[i] & 3) < 2) continue; // 1–2 дерева рядом со скалой можно
    const y = Math.floor(i / w), x = i - y * w, d = y & 1 ? 0 : -1;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x + d, y - 1], [x + d + 1, y - 1], [x + d, y + 1], [x + d + 1, y + 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      // вода поверх скалы не считается: скалы там не видно
      assert.ok(!bare(j) || (cells[j] >> 4) & 3, `группа у скалы, клетка ${i}`);
    }
  }
});

test('список деревьев для WebGL: все клетки слоя, порядок с севера на юг', () => {
  const index = new TreeIndex(layer, { cells });
  let n = 0;
  for (const s of layer.sp) if (s) n++;
  assert.equal(index.list.length, 2 * n); // по два числа на клетку: место и вид
  const got = index.gather(2700, 950, 2800, 1000);
  assert.ok(got.length > 1000);
  let py = Infinity, pd = 0;
  for (let k = 0; k < got.length; k += 2) {
    const t = got[k], v = got[k + 1];
    const x = t & 8191, y = (t >>> 13) & 4095, i = y * layer.w + x, d = Math.floor(rnd(x, y, SPOT_SEED[1]) * 4);
    assert.ok(x >= 2700 && x <= 2800 && y >= 950 && y <= 1000);
    assert.equal((v & 255) + 1, layer.sp[i]);
    assert.equal(((v >>> 8) & 15) << 2 | ((v >>> 12) & 3), layer.sc[i]);
    assert.ok(y < py || (y === py && d <= pd), 'порядок');
    py = y; pd = d;
  }
});

test('шейдер земли: размер узора не берётся из масштаба камеры', () => {
  const src = fs.readFileSync('js/terrain/glterrain.js', 'utf8');
  assert.match(src, /TILE_YIN\[0\] \* k/);
  assert.doesNotMatch(src, /texDensity|coarseCell/);
});
