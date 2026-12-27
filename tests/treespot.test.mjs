// Размер и место деревьев в гексе (автор, 27.12.2026): самое высокое дерево — 1–1,25 высоты гекса,
// группа стоит в случайном месте гекса, а не в середине, стволы — внутри гекса.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TREE_KEYS, HEX_H, treeSprites, treeSpot, groupFoot, rnd, GROUP_SIZE, GROUP_GROW } from '../js/trees.js';
import { TOP } from '../js/treebase.js';

const inHex = (x, y) => { // гекс вершиной на север, ширина 1
  const ax = Math.abs(x), ay = Math.abs(y), R = HEX_H / 2;
  return ax <= 0.5 + 1e-9 && ay <= R - ax / Math.sqrt(3) + 1e-9;
};

test('самое высокое дерево — от 1 до 1,25 высоты гекса', () => {
  let lo = Infinity, hi = 0;
  for (let i = 0; i < 5000; i++) {
    const [p] = treeSprites(i * 13, i * 7, { species: 'oak', stage: 6, count: 1 });
    lo = Math.min(lo, p.size * TOP); hi = Math.max(hi, p.size * TOP);
  }
  assert.ok(hi <= 1.25 * HEX_H + 1e-9, `выше: ${hi / HEX_H}`);
  assert.ok(lo >= HEX_H - 1e-9, `ниже: ${lo / HEX_H}`);
  assert.ok(hi > 1.2 * HEX_H && lo < 1.05 * HEX_H, 'разброс размеров');
});

test('стволы группы — внутри гекса', () => {
  for (const k of TREE_KEYS) for (let stage = 1; stage <= 7; stage++) for (let col = 0; col < 4; col++) {
    const [fw, fd] = groupFoot(k, stage, col);
    for (let i = 0; i < 400; i++) {
      const x = i * 31 + stage, y = i * 17 + col, size = GROUP_SIZE * (1 + GROUP_GROW * rnd(x, y, 12));
      const [dx, dy] = treeSpot(x, y, k, stage, col, size);
      const w = fw * size, d = fd * size;
      if (w > 0.4) continue; // группа шире гекса — стволы и в середине не помещаются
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

test('место постоянное для клетки', () => {
  const a = treeSprites(2600, 1450, { species: 'oak', stage: 4, count: 2 });
  const b = treeSprites(2600, 1450, { species: 'oak', stage: 4, count: 2 });
  assert.deepEqual(a, b);
});

test('сдвиг к северу растёт вместе с rnd(x, y, 11): по нему сортирует js/terrain/gltrees.js', () => {
  const list = [];
  for (let i = 0; i < 2000; i++) {
    const [p] = treeSprites(i, 5, { species: 'birch', stage: 5, count: 3 });
    list.push([rnd(i, 5, 11), p.dy, p.size]);
  }
  // при одном размере (ширине стволов) dy монотонен по rnd 11
  const same = list.filter(([, , s]) => Math.abs(s - list[0][2]) < 0.02).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < same.length; i++) assert.ok(same[i][1] >= same[i - 1][1] - 0.02);
});
