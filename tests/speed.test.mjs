// Скорость карты на телефоне: чёткость под устройство, снимок леса, подготовка картинок, отчёт замера.
import test from 'node:test';
import { poolSize } from '../js/terrain/pixels.js';
import assert from 'node:assert/strict';
import { Pace } from '../js/terrain/glterrain.js';
import { covers, shotStale, atlasCell } from '../js/terrain/gltrees.js';
import { premultiply, meanLinear } from '../js/terrain/pixels.js';
import { summary, report } from '../js/speedtest.js';
import { glFailed, glReason, probeGL, probeText } from '../js/terrain/glcheck.js';

const run = (p, ms, n = 10) => { for (let i = 0; i < n; i++) p.push(ms); };

test('чёткость: быстрый телефон — полная, медленный — ниже, но не меньше половины', () => {
  const fast = new Pace(); run(fast, 16.7, 40);
  assert.equal(fast.quality, 1); assert.equal(fast.still, 1);
  const slow = new Pace(); run(slow, 60, 60);
  assert.equal(slow.quality, 0.5);
  assert.ok(slow.still > slow.quality && slow.still < 1, 'в покое чётче, чем в движении, но кадр не дольше 120 мс');
});

test('чёткость: одиночная заминка не снижает, после снижения возвращается, но не до непосильной', () => {
  const p = new Pace(); run(p, 16.7, 9); p.push(400);
  assert.equal(p.quality, 1);
  run(p, 30); const low = p.quality;
  assert.ok(low < 1);
  run(p, 16.7, 100);
  assert.ok(p.quality >= low && p.quality < 1);
});

test('снимок леса: хватает при сдвиге в пределах запаса, заново — при выходе за край и смене масштаба', () => {
  const W = 400, H = 800, s = 2, shot = { cam: { x: 100, y: 100, s }, dpr: 2, hw: 140, hh: 280 };
  const at = (x, y, k = s) => ({ x, y, s: k });
  assert.ok(covers(shot, at(100, 100), W, H));
  assert.ok(covers(shot, at(139, 100), W, H)); assert.ok(!covers(shot, at(141, 100), W, H));
  assert.equal(shotStale(shot, at(105, 100), W, H, 2, true), false);
  assert.equal(shotStale(shot, at(135, 100), W, H, 2, true), true, 'край близко — готовим следующий заранее');
  assert.equal(shotStale(shot, at(135, 100), W, H, 2, false), false, 'в покое хватает и такого');
  assert.equal(shotStale(shot, at(100, 100, 2.5), W, H, 2, true), false, 'пока зум идёт — растягиваем прежний');
  assert.equal(shotStale(shot, at(100, 100, 2.5), W, H, 2, false), true);
  assert.equal(shotStale(null, at(0, 0), W, H, 2, false), true);
});

test('картинки деревьев: полный размер, вдвое мельче — только при нехватке памяти', () => {
  assert.deepEqual(atlasCell(false), [340, 280]); assert.deepEqual(atlasCell(true), [170, 140]);
});

test('пиксели: цвет умножен на прозрачность, средний цвет линейный', () => {
  assert.deepEqual([...premultiply(Uint8ClampedArray.of(200, 100, 50, 0, 200, 100, 50, 255))], [0, 0, 0, 0, 200, 100, 50, 255]);
  const m = meanLinear(new Uint8ClampedArray(64).fill(255));
  assert.deepEqual(m, [1, 1, 1]);
});

test('отчёт замера: худший ответ сравнивается с целью 200 мс', () => {
  assert.deepEqual(summary([]), { avg: 0, p95: 0, worst: 0 });
  assert.equal(summary([10, 20, 60]).worst, 60);
  const step = { scale: 1, drag: summary([16, 17]), touch: 40, zoom: 250, quality: 1 };
  const base = { build: 'x', gpu: 'g', screen: 's', agent: 'a', ready: 1500, load: [], steps: [step], inp: 90 };
  assert.match(report(base), /худший: 250 мс — дольше цели/);
  assert.match(report({ ...base, steps: [{ ...step, zoom: 90 }] }), /худший: 90 мс — цель выполнена/);
  assert.match(report({ ...base, inp: null }), /не измерены/);
});

test('потоки картинок: слабый телефон — один, компьютер — до трёх, не больше числа картинок', () => {
  assert.equal(poolSize(17, { hardwareConcurrency: 8, deviceMemory: 4 }), 1);
  assert.equal(poolSize(17, { hardwareConcurrency: 8, deviceMemory: 8 }), 2);
  assert.equal(poolSize(17, { hardwareConcurrency: 16, deviceMemory: 8 }), 3);
  assert.equal(poolSize(17, { hardwareConcurrency: 2 }), 1);
  assert.equal(poolSize(17), 1);
  assert.equal(poolSize(1, { hardwareConcurrency: 16 }), 1);
});

test('без WebGL: в отчёте первая причина и ответы браузера', () => {
  glFailed('подготовка', new Error('Программа: E1'), { isContextLost: () => true });
  glFailed('работа', 'позже');
  assert.equal(glReason(), 'подготовка: Программа: E1 (видеокарта отключилась)');
  const make = () => { let on; return { addEventListener: (_, f) => { on = f; }, getContext: (k) => {
    if (k === 'webgl2') { on({ statusMessage: 'blocked' }); return null; }
    return { RENDERER: 1, MAX_TEXTURE_SIZE: 2, getExtension: () => null, getParameter: (p) => (p === 1 ? 'Mali' : 4096) };
  } }; };
  const probe = probeText(probeGL(make));
  assert.deepEqual(probe, ['WebGL2: нет (blocked)', 'WebGL1: есть (Mali, текстуры до 4096)']);
  const r = { build: 'x', gpu: 'нет', screen: 's', agent: 'a', ready: 1, load: [], steps: [], inp: null };
  assert.match(report({ ...r, flat: { reason: glReason(), probe } }), /Причина: подготовка: Программа: E1.*\nWebGL2: нет \(blocked\)/);
  assert.doesNotMatch(report({ ...r, flat: null }), /без WebGL/);
});
