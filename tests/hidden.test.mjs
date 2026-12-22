import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { visibleDeposits, visibleResourceKeys, isHidden, HIDDEN_RESOURCES } from '../js/hidden.js';
import { quality } from '../js/cellinfo.js';

const deps = [
  { resources: ['basalt', 'iron'], richness: 3 },
  { resources: ['gold'], richness: 2 },
  { resources: ['clay'], richness: 1 },
];

test('без домена руды и уголь скрыты, камень и прочее видно', () => {
  const v = visibleDeposits(deps);
  assert.deepEqual(v.map((d) => d.resources), [['basalt'], ['clay']]);
  assert.deepEqual(deps[0].resources, ['basalt', 'iron'], 'исходные данные не меняются');
  for (const r of ['iron', 'copper', 'tin', 'lead', 'silver', 'lead_silver', 'gold', 'coal']) assert.ok(isHidden(r), r);
  for (const r of ['granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay', 'sand', 'peat', 'guano', 'salt']) assert.ok(!isHidden(r), r);
});

test('в домене всё открыто', () => {
  assert.equal(visibleDeposits(deps, true), deps);
});

test('легенда без скрытых ресурсов', () => {
  assert.deepEqual(visibleResourceKeys(['granite', 'iron', 'coal', 'salt']), ['granite', 'salt']);
});

test('качество клетки не выдаёт скрытую руду', () => {
  // месторождение только из золота: без домена его как будто нет — качество как у пустой клетки
  const ore = { elevation: [0, 2], deposits: [{ resources: ['gold'], richness: 3 }] };
  const none = { elevation: [0, 2], deposits: [] };
  for (let i = 0; i < 50; i++) {
    const hiddenA = { ...ore, deposits: visibleDeposits(ore.deposits) };
    assert.equal(quality('plain', hiddenA, i, 3 * i), quality('plain', none, i, 3 * i));
  }
});

test('ни одна страница не рисует месторождения мимо фильтра', () => {
  // каждый, кто берёт месторождения из данных, должен пропускать их через visibleDeposits
  for (const f of ['../js/cell.js', '../js/common.js', '../js/mapview.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    if (/deposits/.test(src)) assert.match(src, /visibleDeposits/, f);
  }
  assert.ok(HIDDEN_RESOURCES.size >= 8);
});
