import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { setBuilt, mergeBuilt, setCleared, builtAt, builtList, treesGone, treelessCells, hexCorners, paintBuilt, miniBuilt, fieldBuilt, maskGLTrees } from '../js/builtarea.js';
import { TreeIndex } from '../js/terrain/gltrees.js';
import { hexCenter, hexAt } from '../js/coords.js';
import { FIELD_W, FIELD_H } from '../js/fieldslots.js';

const reset = () => { setBuilt([]); setCleared([]); };

test('постройки: что стоит на клетке, стройка, снос возвращает клетку', () => {
  reset();
  assert.equal(setBuilt([[10, 20, 'house', false], [11, 20, 'field', true]]), true);
  assert.deepEqual(builtAt(10, 20), { x: 10, y: 20, type: 'house', site: false });
  assert.equal(builtAt(11, 20).site, true);
  assert.equal(builtAt(12, 20), null);
  assert.equal(treesGone(10, 20), true);
  assert.equal(setBuilt([[10, 20, 'house', false], [11, 20, 'field', true]]), false, 'тот же список — перерисовывать нечего');
  assert.equal(setBuilt([[11, 20, 'field', false]]), true); // дом снесли, поле достроили
  assert.equal(builtAt(10, 20), null);
  assert.equal(treesGone(10, 20), false, 'после сноса деревья снова видны');
  assert.equal(builtAt(11, 20).site, false);
  setBuilt(null); assert.deepEqual(builtList(), []);
});

test('постройки вокруг клетки заменяют прежние только рядом с ней', () => {
  reset();
  setBuilt([[10, 20, 'house', false], [500, 20, 'mill', false], [13, 23, 'house', false]]);
  mergeBuilt([[11, 21, 'field', true]], { x: 10, y: 20 }, 3);
  assert.equal(builtAt(10, 20), null); // снесён: его нет в свежем ответе о соседстве
  assert.ok(builtAt(11, 21));
  assert.ok(builtAt(500, 20), 'далёкая постройка остаётся');
  assert.ok(builtAt(13, 23), 'за радиусом ответа (дальше 3 иней) — тоже');
});

test('вырубка: деревья исчезают и без постройки (готово к будущей вырубке)', () => {
  reset();
  setCleared([[3, 4]]);
  assert.equal(treesGone(3, 4), true);
  assert.equal(builtAt(3, 4), null);
  assert.deepEqual(treelessCells(), [[3, 4]]);
  reset();
});

test('примитив — шестиугольник точно по гексу клетки: те же вершины, площадь клетки, ни точки чужой клетки', () => {
  for (const [x, y] of [[0, 0], [7, 3], [2900, 1000], [5801, 2385]]) {
    const c = hexCenter(x, y), v = hexCorners(c.X, c.Y);
    assert.equal(v.length, 6);
    for (const [px, py] of v) assert.ok(Math.abs(Math.hypot(px - c.X, py - c.Y) - 1 / Math.sqrt(3)) < 1e-9);
    assert.ok(v.some(([px, py]) => Math.abs(px - c.X) < 1e-9 && py > c.Y), 'вершина на севере, как у гексов карты');
    let area = 0; // формула шнурования
    for (let i = 0; i < 6; i++) { const [ax, ay] = v[i], [bx, by] = v[(i + 1) % 6]; area += ax * by - bx * ay; }
    assert.ok(Math.abs(Math.abs(area) / 2 - Math.sqrt(3) / 2) < 1e-9, 'площадь — √3/2 кв. иня, как у клетки');
    // точки внутри шестиугольника (чуть ближе к центру, чем его край) — все этой клетки
    for (let i = 0; i < 6; i++) for (const k of [0.3, 0.6, 0.97]) {
      const [a, b] = [v[i], v[(i + 1) % 6]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const p of [a, m]) assert.deepEqual(hexAt(c.X + (p[0] - c.X) * k, c.Y + (p[1] - c.Y) * k), { x, y });
    }
    // а сразу за краем — соседняя
    const [a, b] = [v[0], v[1]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    assert.notDeepEqual(hexAt(c.X + (m[0] - c.X) * 1.03, c.Y + (m[1] - c.Y) * 1.03), { x, y });
  }
});

test('соседние застроенные гексы сходятся без щелей: общие вершины совпадают', () => {
  const a = hexCenter(10, 10), b = hexCenter(11, 10);
  const va = hexCorners(a.X, a.Y), vb = hexCorners(b.X, b.Y);
  const shared = va.filter(([x, y]) => vb.some(([u, w]) => Math.hypot(x - u, y - w) < 1e-9));
  assert.equal(shared.length, 2);
});

test('карта: каждый застроенный гекс в кадре — один шестиугольник, стройка пунктиром', () => {
  reset();
  setBuilt([[5, 5, 'house', false], [6, 5, 'field', true], [900, 900, 'mill', false]]);
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (k in ctx2 ? ctx2[k] : (...a) => calls.push([k, ...a])), set: (_, k, v) => { calls.push(['set', k, v]); return true; } });
  const ctx2 = {};
  const n = paintBuilt(ctx, [0, 0, 20, 20], 0.01, hexCenter);
  assert.equal(n, 2, 'дальняя постройка вне кадра не рисуется');
  assert.equal(calls.filter(([k]) => k === 'moveTo').length, 2);
  assert.equal(calls.filter(([k]) => k === 'lineTo').length, 10);
  assert.equal(calls.filter(([k]) => k === 'fill').length, 2);
  assert.ok(!calls.some(([k]) => k === 'arc' || k === 'rect' || k === 'fillRect' || k === 'ellipse'), 'ни круга, ни квадрата');
  const dashes = calls.filter(([k]) => k === 'setLineDash').map(([, d]) => d.length);
  assert.deepEqual(dashes.sort(), [0, 2]);
  reset();
});

test('мини-карта и поле клетки: шестиугольник по гексу и площадь во всё поле, без кругов и значков', () => {
  const mini = miniBuilt({ type: 'house', site: false }, 0, 0, 'A');
  const pts = mini.match(/points="([^"]+)"/)[1].split(' ').map((p) => p.split(',').map(Number));
  assert.equal(pts.length, 6);
  for (const [px, py] of pts) assert.ok(Math.abs(Math.hypot(px, py) - 1 / Math.sqrt(3)) < 1e-3);
  assert.ok(!/circle|ellipse|<rect|<image/.test(mini));
  assert.match(miniBuilt({ type: 'house', site: true }, 0, 0), /stroke-dasharray:/);
  assert.match(mini, /style="stroke:/, 'край виден, хотя у гексов мини-карты края нет');
  const field = fieldBuilt({ type: 'house', site: false }, FIELD_W, FIELD_H);
  assert.match(field, new RegExp(`x="${-FIELD_W / 2}" y="${-FIELD_H / 2}" width="${FIELD_W}" height="${FIELD_H}"`), 'заливает всё поле (оно обрезано по клетке)');
  assert.ok(!/circle|ellipse|<image/.test(field));
});

test('деревья WebGL: застроенные клетки передаются один раз, список деревьев заново не собирается', () => {
  reset();
  const calls = [];
  const trees = { setGone(cells) { calls.push(cells); }, changed() { assert.fail('полная пересборка держит страницу'); } };
  assert.equal(maskGLTrees(null), false);
  assert.equal(maskGLTrees(trees), true);
  assert.equal(calls.length, 0, 'без построек перерисовывать нечего');
  setBuilt([[1, 1, 'house', false]]); maskGLTrees(trees);
  assert.deepEqual(calls, [[[1, 1]]]);
  setBuilt([[1, 1, 'house', true]]); maskGLTrees(trees);
  assert.equal(calls.length, 1, 'те же клетки — без перерисовки');
  setBuilt([]); maskGLTrees(trees);
  assert.deepEqual(calls[1], [], 'снесли — деревья вернулись');
});

test('список деревьев WebGL частями — тот же, что разом', async () => {
  const w = 60, h = 90, sp = Uint8Array.from({ length: w * h }, (_, i) => (i * 7919) % 5 === 0 ? 0 : 1), sc = Uint8Array.from(sp, (_, i) => i % 48), cells = Uint8Array.from(sp, (_, i) => (i % 11 ? 1 : 0));
  const layer = { w, h, sp, sc, species: ['oak'] }, a = new TreeIndex(layer, { cells }), b = await TreeIndex.build(layer, { cells });
  assert.ok(a.list.length > 0);
  assert.deepEqual(b.list, a.list); assert.deepEqual(b.start, a.start); assert.equal(b.h, a.h);
});

test('список деревьев WebGL: скрытые клетки пропущены, остальные те же и в том же порядке', () => {
  const w = 40, h = 30, sp = new Uint8Array(w * h).fill(1), sc = new Uint8Array(w * h).fill(9), cells = new Uint8Array(w * h).fill(1);
  const index = new TreeIndex({ w, h, sp, sc, species: ['oak'] }, { cells });
  const all = (i) => { const l = i.gather(0, 0, w - 1, h - 1), out = []; for (let k = 0; k < l.length; k += 2) out.push(`${l[k] & 8191},${l[k] >> 13}`); return out; };
  const full = all(index), gone = [[0, 0], [5, 7], [6, 7], [39, 29], [900, 900]];
  assert.equal(full.length, w * h);
  index.hide(gone);
  const drop = new Set(gone.map(([x, y]) => `${x},${y}`));
  assert.deepEqual(all(index), full.filter((k) => !drop.has(k)));
  index.hide(Array.from({ length: w }, (_, x) => [x, 3])); // целый ряд
  assert.equal(all(index).length, w * h - w);
  index.hide([]);
  assert.deepEqual(all(index), full);
});

test('сервер: places_map только для вошедших, только чтение', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const f = readdirSync(dir).find((n) => /_places_map\.sql$/.test(n));
  assert.ok(f);
  const sql = readFileSync(new URL(f, dir), 'utf8');
  assert.match(sql, /grant execute on function public\.places_map\(int, int, int\) to authenticated;/);
  assert.match(sql, /revoke all on function public\.places_map\(int, int, int\) from public, anon;/);
  assert.match(sql, /\bstable\b/);
  assert.ok(!/\b(insert|update|delete)\b/i.test(sql.replace(/--.*$/gm, '')), 'ничего не меняет');
});
