// Побережье и берег: клетки суши у моря / у рек и озёр; на скалах и болоте их нет.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Surface } from '../js/surface.js';
import { hexCenter, neighbors } from '../js/coords.js';
import { hexArea } from '../js/cellinfo.js';
import { shoreKind, NO_SHORE } from '../js/shore.js';
import { rasterizeCells, HexStore, SHORE, cellShore } from '../js/terrain/hexstore.js';

const read = (f) => readFileSync(new URL(`../data/${f}`, import.meta.url));
const fc = JSON.parse(read('surface.geojson'));
const W = 5802, H = 2386;
const cells = rasterizeCells(fc, W, H);
const sfc = new Surface(fc);
const elevation = { at: () => 1 };

test('правило: море важнее реки; скалы, болото, вода и русло реки — без побережья', () => {
  assert.equal(shoreKind({ surface: 'plain', water: null }, ['sea', null, 'river', null, null, null]), 'coast');
  assert.equal(shoreKind({ surface: 'meadow', water: null }, [null, 'lake', null, null, null, null]), 'bank');
  assert.equal(shoreKind({ surface: 'steppe', water: null }, [null, null, 'river', null, null, null]), 'bank');
  assert.equal(shoreKind({ surface: 'plain', water: null }, [null, null, null, null, null, null]), null);
  for (const s of NO_SHORE) assert.equal(shoreKind({ surface: s, water: null }, ['sea', 'sea', 'sea', 'sea', 'sea', 'sea']), null);
  assert.equal(shoreKind({ surface: 'plain', water: 'river' }, ['sea', null, null, null, null, null]), null);
  assert.equal(shoreKind({ surface: null, water: 'sea' }, ['sea', null, null, null, null, null]), null);
});

test('растр карты и страница клетки (Surface.at + соседи) дают одно и то же', () => {
  let coast = 0, bank = 0;
  // кандидаты берутся из растра (клетки с побережьем/берегом и случайные клетки суши),
  // а ответ для каждой считается заново через Surface.at и соседей
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const shoreIdx = [], landIdx = [];
  for (let i = 0; i < cells.length; i++) if (cellShore(cells[i])) shoreIdx.push(i); else if ((cells[i] & 15) && !(cells[i] >> 4)) landIdx.push(i);
  const pick = [];
  for (let k = 0; k < 200; k++) pick.push(shoreIdx[Math.floor(rnd() * shoreIdx.length)]);
  for (let k = 0; k < 100; k++) pick.push(landIdx[Math.floor(rnd() * landIdx.length)]);
  for (const i of pick) {
    const x = i % W, y = Math.floor(i / W);
    const c = hexCenter(x, y), a = sfc.at(c.X, c.Y);
    const around = neighbors(x, y).map((q) => { const p = hexCenter(q.x, q.y); return sfc.at(p.X, p.Y).water; });
    const want = shoreKind(a, around);
    assert.equal(SHORE[cellShore(cells[i])], want, `${x},${y}`);
    if (want === 'coast') coast++; if (want === 'bank') bank++;
  }
  assert.ok(coast > 20 && bank > 0, `coast ${coast}, bank ${bank}`);
});

test('изменение воды пересчитывает побережье соседей, а не пишет его в сохранение', () => {
  const store = new HexStore({ w: W, h: H, cells: cells.slice(), elevation, seed: 1 });
  // найти внутреннюю равнину без воды рядом
  let x = 0, y = 0;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if ((c & 15) === 1 && !(c >> 4)) {
      x = i % W; y = Math.floor(i / W);
      if (x > 3 && y > 3 && hexArea(x, y, 3).every((q) => store.water(q.x, q.y) == null && store.surface(q.x, q.y) === 'plain')) break;
    }
  }
  const nb = neighbors(x, y)[0];
  assert.equal(store.shore(nb.x, nb.y), null);
  store.set(x, y, { water: 'lake' });
  for (const q of neighbors(x, y)) assert.equal(store.shore(q.x, q.y), 'bank');
  const save = store.serialize();
  assert.equal(save.hexes.length, 1);
  assert.ok(!JSON.stringify(save).includes('bank'));
  store.set(x, y, { water: null });
  assert.equal(store.shore(nb.x, nb.y), null);
  assert.equal(store.serialize().hexes.length, 0);
});
