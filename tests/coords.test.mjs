import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCode, formatCode, neighbors, neighbor, stepDistance, straightDistance, hexCenter, hexAt, CoordError } from '../js/coords.js';

test('разбор примеров Lands of Lords', () => {
  assert.deepEqual(parseCode('06540E20591N'), { x: 6540, y: 20591, canonical: '06540E20591N' });
  assert.deepEqual(parseCode('06541E20591N'), { x: 6541, y: 20591, canonical: '06541E20591N' });
});

test('соседние поля примера отличаются на 1 инь по оси восток–запад', () => {
  const a = parseCode('06540E20591N'), b = parseCode('06541E20591N');
  assert.equal(stepDistance(a, b), 1);
  assert.ok(Math.abs(straightDistance(a, b) - 1) < 1e-12);
});

test('W и S дают отрицательные координаты, нули нормализуются', () => {
  assert.deepEqual(parseCode('00012W00003S'), { x: -12, y: -3, canonical: '00012W00003S' });
  assert.equal(parseCode('00000W00000S').canonical, '00000E00000N');
});

test('строчные буквы и короткие числа приводятся к каноническому виду', () => {
  assert.equal(parseCode('12e5n').canonical, '00012E00005N');
});

test('неверный формат', () => {
  for (const bad of ['', 'abc', '06540N20591E', '123456E00001N', '06540E', '06540E20591', '-1E2N', '1.5E2N']) {
    assert.throws(() => parseCode(bad), CoordError, bad);
  }
});

test('formatCode и обратный разбор', () => {
  for (const [x, y] of [[0, 0], [5802, 2065], [-1, 7], [99999, -99999]]) {
    const p = parseCode(formatCode(x, y));
    assert.equal(p.x, x); assert.equal(p.y, y);
  }
  assert.throws(() => formatCode(100000, 0), CoordError);
});

test('у каждого гекса 6 соседей, все ровно в 1 ине', () => {
  for (const [x, y] of [[10, 10], [10, 11], [0, 0], [-3, -5], [7, -2]]) {
    const n = neighbors(x, y);
    assert.equal(n.length, 6);
    assert.equal(new Set(n.map((d) => `${d.x},${d.y}`)).size, 6);
    for (const d of n) {
      assert.ok(Math.abs(straightDistance({ x, y }, d) - 1) < 1e-12, `${x},${y} -> ${d.key}`);
      assert.equal(stepDistance({ x, y }, d), 1);
      // сосед соседа в обратную сторону — исходный гекс
      const back = { E: 'W', W: 'E', NE: 'SW', SW: 'NE', NW: 'SE', SE: 'NW' }[d.key];
      assert.deepEqual(neighbor(d.x, d.y, back), { x, y });
    }
  }
});

test('hexAt находит гекс по точке и по его центру', () => {
  for (const [x, y] of [[0, 0], [5, 3], [100, 101], [-4, -7]]) {
    const c = hexCenter(x, y);
    assert.deepEqual(hexAt(c.X, c.Y), { x, y });
    assert.deepEqual(hexAt(c.X + 0.3, c.Y - 0.2), { x, y });
  }
});

test('путь по гексам и расстояние по прямой', () => {
  assert.equal(stepDistance({ x: 0, y: 0 }, { x: 5, y: 0 }), 5);
  assert.equal(stepDistance({ x: 0, y: 0 }, { x: 0, y: 4 }), 4);
  assert.equal(stepDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.ok(Math.abs(straightDistance({ x: 0, y: 0 }, { x: 0, y: 2 }) - Math.sqrt(3)) < 1e-12);
});
