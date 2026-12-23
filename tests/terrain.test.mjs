// Новая система ландшафта: логический слой (HexStore) и визуальные поля по чанкам.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Surface } from '../js/surface.js';
import { hexCenter } from '../js/coords.js';
import { rasterizeCells, decodeElevation, HexStore, heightAt, SURFACES, WATERS, cellSurf, cellWater, SAVE_FORMAT } from '../js/terrain/hexstore.js';
import { VisualFields, WaterGeometry, NX2 } from '../js/terrain/fields.js';
import { ChunkUpdater, CHUNK, chunkOf } from '../js/terrain/chunks.js';

const read = (f) => readFileSync(new URL(`../data/${f}`, import.meta.url));
const fc = JSON.parse(read('surface.geojson'));
const meta = JSON.parse(read('elevation.json'));
const elevation = await decodeElevation(meta, read('elevation.bin.gz'));
const W = 5802, H = 2386;
const baseCells = rasterizeCells(fc, W, H);
const geo = new WaterGeometry(fc);
const newStore = () => new HexStore({ w: W, h: H, cells: baseCells.slice(), elevation, seed: fc.seed });

// исходные поля всей карты считаются один раз
const ref = new VisualFields(newStore(), geo).computeAll();
const FIELDS = ['h2', 'wd', 'light', 'sdf', 'fracA', 'fracB'];
const clone = (f) => Object.fromEntries(FIELDS.map((k) => [k, f[k].slice()]));
const refArrays = clone(ref);
const live = () => { const s = newStore(), f = new VisualFields(s, geo); for (const k of FIELDS) f[k].set(refArrays[k]); return { s, f, u: new ChunkUpdater(f) }; };

function sameAsFull(store, fields, label) {
  const full = new VisualFields(store, geo).computeAll();
  for (const k of FIELDS) {
    const a = fields[k], b = full[k];
    let bad = -1;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { bad = i; break; }
    assert.equal(bad, -1, `${label}: поле ${k} после пересчёта чанками отличается от полного пересчёта (индекс ${bad})`);
  }
}

let rng = 12345;
const rnd = () => (rng = (rng * 1103515245 + 12345) % 2147483648) / 2147483648;

test('клетки из GeoJSON совпадают с тем, что показывает страница клетки (Surface.at)', () => {
  const s = new Surface(fc);
  for (let k = 0; k < 1500; k++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), c = hexCenter(x, y), a = s.at(c.X, c.Y), b = baseCells[y * W + x];
    assert.equal(SURFACES[cellSurf(b)], a.surface ?? null, `поверхность ${x},${y}`);
    assert.equal(WATERS[cellWater(b)], a.water ?? null, `вода ${x},${y}`);
  }
});

test('у каждого гекса свои данные: id, код, тип, высота, вариант, объекты', () => {
  const st = newStore(), g = st.get(2900, 1000);
  assert.equal(g.id, 1000 * W + 2900);
  assert.equal(g.code, '02900E01000N');
  assert.ok(g.surface);
  assert.ok(g.height > 0);
  assert.equal(g.variant, st.variant(2900, 1000));
  assert.deepEqual(g.objects, []);
  // высота гекса — поле генератора в центре гекса
  const c = hexCenter(2900, 1000);
  assert.equal(g.height, elevation.at(c.X, c.Y));
});

test('1. изменение поверхности одного гекса: соседи не меняются, пересчёт чанками = полный', () => {
  const { s, f, u } = live();
  s.onChange((c) => u.push(c));
  const x = 2900, y = 1000, before = [[x - 1, y], [x + 1, y], [x, y + 1], [x, y - 1]].map(([a, b]) => s.get(a, b));
  assert.notEqual(s.surface(x, y), 'rock');
  const kinds = s.set(x, y, { surface: 'rock' });
  assert.deepEqual([...kinds], ['surface']);
  assert.equal(s.surface(x, y), 'rock');
  for (const n of before) assert.deepEqual(s.get(n.x, n.y), n);
  const r = u.flush();
  assert.ok(r.updates.length > 0 && r.updates.every((q) => q.field === 'fractions'), 'только доли поверхности');
  sameAsFull(s, f, 'поверхность');
});

test('2. изменение высоты одного гекса: точная высота в центре, плавные склоны, соседи — прежние', () => {
  const { s, f, u } = live();
  s.onChange((c) => u.push(c));
  const x = 2000, y = 900, c = hexCenter(x, y), nb = s.height(x + 1, y);
  const kinds = s.set(x, y, { height: s.height(x, y) + 3.6 });
  assert.ok(kinds.has('height'));
  assert.ok(Math.abs(heightAt(s, c.X, c.Y) - s.height(x, y)) < 1e-9, 'в центре — точная высота');
  assert.equal(s.height(x + 1, y), nb, 'игровая высота соседа не меняется');
  const mid = heightAt(s, c.X + 0.5, c.Y), far = heightAt(s, c.X + 1, c.Y);
  assert.ok(mid < s.height(x, y) && mid > far - 1e-9, 'склон между гексами без ступеньки');
  const r = u.flush();
  assert.ok(r.updates.some((q) => q.field === 'heights') && r.updates.some((q) => q.field === 'lighting'));
  assert.ok(!r.updates.some((q) => q.field === 'water'));
  sameAsFull(s, f, 'высота');
});

test('3. гекс на границе чанков и 4. несколько соседних гексов сразу; вода — тоже без швов', () => {
  const { s, f, u } = live();
  s.onChange((c) => u.push(c));
  // угол четырёх чанков посреди суши
  let x = 0, y = 0;
  for (let m = 10; m < 30 && !x; m++) for (let k = 30; k < 60; k++) {
    const yy = CHUNK * m, xx = CHUNK * k;
    if ([[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 1]].every(([a, b]) => s.surface(xx + a, yy + b))) { x = xx; y = yy; break; }
  }
  assert.ok(x, 'нашёлся угол чанков на суше');
  assert.notDeepEqual(chunkOf(x - 1, y * Math.sqrt(3) / 2 - 1), chunkOf(x + 0.5, y * Math.sqrt(3) / 2 + 1));
  s.set(x, y, { surface: 'sand', height: s.height(x, y) + 2 });
  s.set(x - 1, y, { surface: 'marsh' });
  s.set(x, y - 1, { water: 'lake' });
  s.set(x - 1, y - 1, { water: 'lake' });
  s.set(x + 1, y + 1, { height: 0.5 });
  const plan = u.plan();
  assert.ok(plan.water.size >= 2, 'изменение задевает несколько чанков');
  u.flush();
  sameAsFull(s, f, 'граница чанков');
});

test('5. строительство и снос объекта не трогают ландшафт', () => {
  const { s, u } = live();
  s.onChange((c) => u.push(c));
  const k1 = s.set(3000, 1100, { objects: [{ type: 'building', variant: 0, size: 0.4 }] });
  assert.deepEqual([...k1], ['objects']);
  assert.equal(s.get(3000, 1100).objects.length, 1);
  let r = u.flush();
  assert.equal(r.updates.length, 0);
  assert.equal(r.objects.length, 1);
  const k2 = s.set(3000, 1100, { objects: null });
  assert.deepEqual([...k2], ['objects']);
  r = u.flush();
  assert.equal(r.updates.length, 0);
  assert.equal(s.overrides.size, 0, 'после сноса гекс снова исходный');
});

test('смена владельца не требует пересчёта высот и текстур', () => {
  const { s, u } = live();
  s.onChange((c) => u.push(c));
  assert.deepEqual([...s.set(2500, 800, { owner: 'house-1' })], ['owner']);
  assert.equal(u.flush().updates.length, 0);
});

test('6. сохранение и загрузка мира; старые и будущие сохранения', () => {
  const a = newStore();
  a.set(1500, 700, { surface: 'meadow', height: 9 });
  a.set(1501, 700, { water: 'lake' });
  a.set(1502, 700, { owner: 'house-2', objects: [{ type: 'building', variant: 1, size: 0.5 }] });
  const save = JSON.parse(JSON.stringify(a.serialize()));
  assert.equal(save.format, SAVE_FORMAT);
  const b = newStore();
  b.load(save);
  assert.deepEqual([...b.cells], [...a.cells]);
  for (const [x, y] of [[1500, 700], [1501, 700], [1502, 700]]) assert.deepEqual(b.get(x, y), a.get(x, y));
  // поля после загрузки — те же, что у мира, где изменения вносились по одному
  const fa = new VisualFields(a, geo).computeAll(), fb = new VisualFields(b, geo).computeAll();
  for (const k of FIELDS) assert.ok(fa[k].every((v, i) => v === fb[k][i]), k);
  // сохранение без изменений и старого вида (без format) — мир исходный
  const c = newStore();
  assert.deepEqual(c.load({}), []);
  assert.deepEqual(c.load({ hexes: [] }), []);
  assert.equal(c.overrides.size, 0);
  assert.throws(() => c.load({ format: SAVE_FORMAT, version: 99, hexes: [] }));
});

test('9. одиночный гекс другого типа не пропадает: в его центре — свой тип', () => {
  // визуальные доли в текселе у одиночного гекса скал среди равнины не нулевые
  const { s, f, u } = live();
  s.onChange((c) => u.push(c));
  const x = 3100, y = 1200;
  s.set(x, y, { surface: 'rock' });
  u.flush();
  const c = hexCenter(x, y), i = Math.floor((c.X + 64) / 2), j = Math.floor((c.Y + 64) / 2);
  assert.ok(f.fracB[(j * NX2 + i) * 4 + 1] > 0, 'доля скал в текселе гекса > 0');
});

test('10. производительность: изменение гекса пересчитывается за десятки миллисекунд', () => {
  const { s, u } = live();
  s.onChange((c) => u.push(c));
  const t0 = performance.now();
  for (let k = 0; k < 20; k++) s.set(1000 + k * 37, 600 + k * 11, { surface: 'steppe', height: 6 });
  u.flush();
  const ms = (performance.now() - t0) / 20;
  assert.ok(ms < 60, `в среднем ${ms.toFixed(1)} мс на гекс`);
});

test('11. глина на дальнем плане — своя доля (fracB.a), а не доля песка', () => {
  // клетка глины из аудита карты (00028E00382N) и любые клетки глины: в текселе глина, песка нет
  const clay = SURFACES.indexOf('clay');
  let n = 0, inSand = 0;
  for (let y = 0; y < H && n < 400; y += 3) for (let x = 0; x < W && n < 400; x += 3) {
    if (cellSurf(baseCells[y * W + x]) !== clay) continue;
    const c = hexCenter(x, y), i = Math.floor((c.X + 64) / 2), j = Math.floor((c.Y + 64) / 2), o = (j * NX2 + i) * 4;
    assert.ok(ref.fracB[o + 3] > 0, `доля глины в текселе клетки ${x},${y}`);
    if (ref.fracB[o] >= 128) inSand++; // раньше глина считалась песком: доля песка в её текселе была полной
    n++;
  }
  assert.ok(n > 100, String(n));
  assert.ok(inSand < n * 0.05, `клеток глины, где песок перевешивает: ${inSand} из ${n}`);
  const p = hexCenter(2245, 988), o = (Math.floor((p.Y + 64) / 2) * NX2 + Math.floor((p.X + 64) / 2)) * 4;
  assert.equal(ref.fracB[o + 3], 0, 'вдали от глины её доли нет');
});

test('готовые поля data/terrain.bin.gz собраны по текущей поверхности и совпадают с расчётом бит в бит', async () => {
  const { decodeBaked, gunzip, surfaceKey, elevationKey } = await import('../js/terrain/baked.js');
  const bm = JSON.parse(read('terrain.json'));
  assert.equal(bm.surface, surfaceKey(fc), 'data/surface.geojson изменился — пересобрать: node tools/terrain_bake.mjs');
  assert.equal(bm.elevation, elevationKey(elevation.v), 'data/elevation.bin.gz изменился — пересобрать: node tools/terrain_bake.mjs');
  assert.equal(bm.w, W); assert.equal(bm.h, H); assert.equal(bm.seed, fc.seed);
  const b = decodeBaked(await gunzip(new Uint8Array(read(bm.file))), bm);
  assert.ok(Buffer.from(b.cells).equals(Buffer.from(baseCells)), 'клетки');
  for (const k of ['sdf', 'wd', 'fracA', 'fracB']) {
    const a = b[k], r = refArrays[k];
    assert.equal(a.length, r.length, k);
    let bad = -1;
    for (let i = 0; i < a.length; i++) if (a[i] !== r[i]) { bad = i; break; }
    assert.equal(bad, -1, `поле ${k} отличается (индекс ${bad})`);
  }
});

test('отпечаток поверхности замечает любое изменение', async () => {
  const { surfaceKey } = await import('../js/terrain/baked.js');
  const k = surfaceKey(fc), f = fc.features.find((x) => x.geometry && x.geometry.type === 'Polygon');
  const p = f.geometry.coordinates[0][1], old = p[0];
  p[0] = old + 1e-9; const k2 = surfaceKey(fc); p[0] = old;
  assert.notEqual(k, k2);
  assert.equal(surfaceKey(fc), k);
});
