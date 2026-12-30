// Размер и место деревьев в гексе (автор, 27.12.2026): самое высокое дерево — 1–1,25 высоты гекса,
// уменьшенные в полтора раза (2/3–5/6 гекса);
// группа стоит в случайном месте гекса, а не в середине, стволы — внутри гекса.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TREE_KEYS, ATLAS_ROWS, HEX_H, TREE_SCALE, FOOT_MAX, SPOT_SEED, treeSprites, treeSpot, groupFoot, rnd, GROUP_SIZE, GROUP_GROW } from '../js/trees.js';
import { TOP } from '../js/treebase.js';

const inHex = (x, y) => { // гекс вершиной на север, ширина 1
  const ax = Math.abs(x), ay = Math.abs(y), R = HEX_H / 2;
  return ax <= 0.5 + 1e-9 && ay <= R - ax / Math.sqrt(3) + 1e-9;
};

test('самое высокое дерево — от 1 до 1,25 высоты гекса, уменьшенных в полтора раза', () => {
  let lo = Infinity, hi = 0;
  for (let i = 0; i < 5000; i++) {
    const [p] = treeSprites(i * 13, i * 7, { species: 'oak', stage: 6, count: 1 });
    lo = Math.min(lo, p.size * TOP); hi = Math.max(hi, p.size * TOP);
  }
  const k = HEX_H * TREE_SCALE;
  assert.ok(Math.abs(TREE_SCALE - 2 / 3) < 1e-9);
  assert.ok(hi <= 1.25 * k + 1e-9, `выше: ${hi / HEX_H}`);
  assert.ok(lo >= k - 1e-9, `ниже: ${lo / HEX_H}`);
  assert.ok(hi > 1.2 * k && lo < 1.05 * k, 'разброс размеров');
});

test('стволы группы (у широких — середина группы) — внутри гекса', () => {
  for (const k of TREE_KEYS) for (let stage = 1; stage <= ATLAS_ROWS; stage++) for (let col = 0; col < 4; col++) { // stage — строка атласа, мёртвые тоже
    const [fw, fd] = groupFoot(k, stage, col);
    for (let i = 0; i < 400; i++) {
      const x = i * 31 + stage, y = i * 17 + col, size = GROUP_SIZE * (1 + GROUP_GROW * rnd(x, y, 12));
      const [dx, dy] = treeSpot(x, y, k, stage, col, size);
      const w = Math.min(fw * size, FOOT_MAX[0]), d = Math.min(fd * size, FOOT_MAX[1]); // крайние стволы широких групп могут выйти
      for (const [px, py] of [[dx - w, dy], [dx + w, dy], [dx - w, dy + d], [dx + w, dy + d]]) {
        assert.ok(inHex(px, py), `${k} ${stage} ${col}: (${px.toFixed(3)}, ${py.toFixed(3)})`);
      }
    }
  }
});

test('одиночные деревья — по всему гексу, а не только в середине', () => {
  const pts = [];
  for (let i = 0; i < 4000; i++) {
    const [p] = treeSprites(i * 29, i * 11, { species: 'pine', stage: 3, count: 1 });
    pts.push([p.dx, p.dy]);
  }
  const far = pts.filter(([x, y]) => Math.hypot(x, y) > 0.3).length / pts.length;
  assert.ok(far > 0.4, `далеко от середины только ${far}`);
  // все шесть секторов гекса заняты примерно поровну
  const sect = new Array(6).fill(0);
  for (const [x, y] of pts) sect[Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 6) % 6]++;
  for (const n of sect) assert.ok(n > pts.length / 6 * 0.7 && n < pts.length / 6 * 1.3, `секторы: ${sect}`);
});

test('группы из 4 древних деревьев тоже не жмутся к середине', () => {
  let near = 0, far = 0;
  for (let i = 0; i < 3000; i++) {
    const [p] = treeSprites(i * 37, i * 3, { species: 'oak', stage: 6, count: 4 });
    const r = Math.hypot(p.dx, p.dy);
    if (r < 0.12) near++; if (r > 0.25) far++;
  }
  assert.ok(near / 3000 < 0.15 && far / 3000 > 0.35, `рядом с серединой ${near}, далеко ${far}`);
});

test('внизу, вверху, слева и справа — поровну', () => {
  let bot = 0, top = 0, left = 0, right = 0;
  for (const k of TREE_KEYS) for (let i = 0; i < 4000; i++) {
    const [p] = treeSprites(i * 41, i * 7 + 1, { species: k, stage: 1 + (i % 6), dead: i % 7 === 0, count: 1 + (i % 4) });
    if (p.dy < -0.18) bot++; else if (p.dy > 0.18) top++;
    if (p.dx < -0.15) left++; else if (p.dx > 0.15) right++;
  }
  assert.ok(Math.abs(bot - top) / (bot + top) < 0.05, `внизу ${bot}, вверху ${top}`);
  assert.ok(Math.abs(left - right) / (left + right) < 0.05, `слева ${left}, справа ${right}`);
  assert.ok(bot / 12000 > 0.2 && left / 12000 > 0.2, `внизу ${bot}, слева ${left}`);
});

test('место постоянное для клетки', () => {
  const a = treeSprites(2600, 1450, { species: 'oak', stage: 4, count: 2 });
  const b = treeSprites(2600, 1450, { species: 'oak', stage: 4, count: 2 });
  assert.deepEqual(a, b);
});

test('сдвиг к северу растёт вместе с rnd(x, y, SPOT_SEED[1]): по нему сортирует js/terrain/gltrees.js', () => {
  const list = [];
  for (let i = 0; i < 2000; i++) {
    const [p] = treeSprites(i, 5, { species: 'birch', stage: 5, count: 3 });
    list.push([rnd(i, 5, SPOT_SEED[1]), p.dy, p.size]);
  }
  // при одном размере (ширине стволов) dy монотонен по rnd 11
  const same = list.filter(([, , s]) => Math.abs(s - list[0][2]) < 0.02).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < same.length; i++) assert.ok(same[i][1] >= same[i - 1][1] - 0.02);
});

test('прижатая группа (TIGHT, у воды и скал): все стволы внутри гекса, даже у широких групп', () => {
  let moved = 0;
  for (const k of TREE_KEYS) for (let row = 1; row <= 12; row++) for (let col = 0; col < 4; col++) {
    const [fw, fd] = groupFoot(k, row, col);
    for (let i = 0; i < 300; i++) {
      const x = i * 23 + row, y = i * 19 + col, size = GROUP_SIZE * (1 + GROUP_GROW * rnd(x, y, 12));
      const [dx, dy] = treeSpot(x, y, k, row, col, size, true), w = fw * size, d = fd * size;
      for (const [px, py] of [[dx - w, dy], [dx + w, dy], [dx - w, dy + d], [dx + w, dy + d]]) {
        assert.ok(inHex(px, py), `${k} ${row} ${col}: (${px.toFixed(3)}, ${py.toFixed(3)})`);
      }
      const [ux, uy] = treeSpot(x, y, k, row, col, size);
      if (Math.hypot(ux - dx, uy - dy) > 1e-9) moved++;
    }
  }
  assert.ok(moved > 0, 'у обычной группы место шире, чем у прижатой');
});
