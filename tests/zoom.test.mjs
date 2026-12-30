// Карта одна при любом зуме (автор, 23.12.2026): размер узора и деревья не зависят от масштаба;
// на скалах и глине деревьев нет.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodeTrees, rnd, SPOT_SEED, TIGHT, treeCode, treeSprites, groupFoot } from '../js/trees.js';
import { TreeIndex } from '../js/terrain/gltrees.js';
import { rasterizeCells, SURFACES, cellSurf, cellWater, cellShore } from '../js/terrain/hexstore.js';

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
    assert.equal(((v >>> 8) & 15) << 2 | ((v >>> 12) & 3) | ((v >>> 14) & 1 ? TIGHT : 0), layer.sc[i]);
    assert.ok(y < py || (y === py && d <= pd), 'порядок');
    py = y; pd = d;
  }
});

test('шейдер земли: размер узора не берётся из масштаба камеры', () => {
  const src = fs.readFileSync('js/terrain/glterrain.js', 'utf8');
  assert.match(src, /TILE_YIN\[0\] \* k/);
  assert.doesNotMatch(src, /texDensity|coarseCell/);
});

test('стволы не стоят на воде, побережье, берегу, скале или глине соседнего гекса (аудит 29.12.2026)', () => {
  const { w, h } = layer, RH = Math.sqrt(3) / 2;
  const no = (j) => { const c = cells[j]; return !SURFACES[cellSurf(c)] || cellWater(c) || cellShore(c) || bare(j); };
  const owner = (x, y, px, py) => { // клетка точки (px, py) от центра клетки (x, y), py к северу
    const X = x + 0.5 * (y & 1) + px, Y = y * RH + py;
    let best = -1, bd = Infinity;
    for (let ry = Math.round(Y / RH) - 1; ry <= Math.round(Y / RH) + 1; ry++) {
      const off = 0.5 * (ry & 1), cx = Math.round(X - off);
      for (let rx = cx - 1; rx <= cx + 1; rx++) {
        const d = (rx + off - X) ** 2 + (ry * RH - Y) ** 2;
        if (d < bd) { bd = d; best = ry * w + rx; }
      }
    }
    return best;
  };
  let near = 0, tight = 0;
  for (let i = 0; i < cells.length; i++) {
    if (!layer.sp[i]) continue;
    const y = Math.floor(i / w), x = i - y * w, d = y & 1 ? 0 : -1;
    const nb = [[x - 1, y], [x + 1, y], [x + d, y - 1], [x + d + 1, y - 1], [x + d, y + 1], [x + d + 1, y + 1]];
    if (!nb.some(([nx, ny]) => nx < 0 || ny < 0 || nx >= w || ny >= h || no(ny * w + nx))) continue;
    near++;
    const t = treeCode(meta.species[layer.sp[i] - 1], layer.sc[i]), [p] = treeSprites(x, y, t);
    if (t.tight) tight++;
    const [fw, fd] = groupFoot(t.species, p.row, p.col), W = fw * p.size, D = fd * p.size;
    for (const [px, py] of [[p.dx - W, p.dy], [p.dx + W, p.dy], [p.dx - W, p.dy + D], [p.dx + W, p.dy + D]]) {
      const j = owner(x, y, px, py);
      assert.ok(j === i || !no(j), `ствол группы клетки ${x}, ${y} на клетке ${j % w}, ${Math.floor(j / w)}`);
    }
  }
  assert.ok(near > 1000 && tight > 1000 && tight < near, `у воды и скал ${near} групп, из них прижатых ${tight}`);
  assert.equal(tight, meta.tight_groups);
});
