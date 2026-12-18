import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCode, formatCode, neighbors, stepDistance, straightDistance, CoordError } from '../js/coords.js';

test('разбор примеров Lands of Lords', () => {
  assert.deepEqual(parseCode('06540E20591N'), { x: 6540, y: 20591, canonical: '06540E20591N' });
  assert.deepEqual(parseCode('06541E20591N'), { x: 6541, y: 20591, canonical: '06541E20591N' });
});

test('соседние поля отличаются на 1 инь по оси восток–запад', () => {
  const a = parseCode('06540E20591N'), b = parseCode('06541E20591N');
  assert.equal(stepDistance(a, b), 1);
  assert.equal(straightDistance(a, b), 1);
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
  assert.throws(() => formatCode(1.5, 0), CoordError);
});

test('соседи и расстояния', () => {
  const n = neighbors(10, 10);
  assert.deepEqual(n.map((d) => [d.key, d.x, d.y]), [['N', 10, 11], ['E', 11, 10], ['S', 10, 9], ['W', 9, 10]]);
  assert.equal(stepDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 7);
  assert.equal(straightDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
});
