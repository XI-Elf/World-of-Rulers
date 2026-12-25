// Страница поселения: адреса, площадь, объекты территории домена, тексты на трёх языках.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Surface } from '../js/surface.js';
import { hexCenter, neighbors } from '../js/coords.js';
import { shoreKind } from '../js/shore.js';
import { clipFeatures } from '../js/topomap.js';
import { decodeTrees, setTreeLayer, treeAt } from '../js/trees.js';
import { domainObjects, sqYinOf, qingOf } from '../js/domainobjects.js';
import { parseSettlementPath, settlementPath } from '../js/settlement.js';
import { STRINGS } from '../js/settlementstrings.js';
import { nextPath } from '../js/startstrings.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url));
const sfc = JSON.parse(read('data/surface.geojson'));
setTreeLayer(await decodeTrees(JSON.parse(read('data/trees.json')), new Uint8Array(read('data/trees.bin.gz'))));

test('адреса страницы поселения', () => {
  assert.deepEqual(parseSettlementPath('/settlement/12'), { id: 12, view: 'overview' });
  assert.deepEqual(parseSettlementPath('/settlement/12/'), { id: 12, view: 'overview' });
  assert.deepEqual(parseSettlementPath('/settlement/12/buildings/land'), { id: 12, view: 'buildings/land' });
  assert.deepEqual(parseSettlementPath('/settlement/12/edit'), { id: 12, view: 'edit' });
  assert.deepEqual(parseSettlementPath('/settlement/12/nothing'), { id: 12, view: 'overview' });
  assert.equal(parseSettlementPath('/settlement/abc'), null);
  assert.equal(settlementPath(3), '/settlement/3');
  assert.equal(settlementPath(3, 'finances'), '/settlement/3/finances');
  assert.equal(nextPath('?next=/settlement/3/buildings/land'), '/settlement/3/buildings/land', 'после входа — обратно на страницу');
  assert.equal(nextPath('?next=/settlement/3/x'), '/map');
});

test('площадь — в квадратных инях и цинах: 1077 клеток — 933 кв. иня, около 15,5 цина', () => {
  assert.equal(Math.round(sqYinOf(1077)), 933);
  assert.ok(Math.abs(qingOf(1077) - 15.545) < 0.001);
});

// Прямоугольный «домен» вокруг места: каждая клетка сверяется с поверхностью без обрезки колец (как на миникарте).
function check(cx, cy, r = 10) {
  const runs = [];
  for (let y = cy - r; y <= cy + r; y++) runs.push([y, cx - r, cx + r, 0]);
  const o = domainObjects(sfc, { runs });
  const c0 = hexCenter(cx, cy), box = [c0.X - r - 4, c0.Y - r - 4, c0.X + r + 4, c0.Y + r + 4];
  const full = new Surface({ ...sfc, features: clipFeatures(sfc.features, box) }), at = (x, y) => { const c = hexCenter(x, y); return full.at(c.X, c.Y); };
  let trees = 0, forest = 0, depCells = 0;
  for (const [y, a, b] of runs) for (let x = a; x <= b; x++) {
    const v = at(x, y);
    depCells += v.deposits.length;
    const tr = treeAt(x, y, v.surface, v.water, shoreKind(v, neighbors(x, y).map((n) => at(n.x, n.y).water)));
    if (tr) { forest++; trees += tr.count; }
  }
  assert.equal(o.landCells, (2 * r + 1) ** 2);
  assert.equal(o.forestCells, forest, 'клетки леса');
  assert.equal(o.treeTotal, trees, 'деревья');
  assert.equal(o.deposits.reduce((n, d) => n + d.cells.length, 0), depCells, 'клетки мест добычи');
  assert.equal(o.trees.reduce((n, g) => n + g.trees, 0), trees);
  return o;
}

test('объекты территории: те же, что по полной поверхности', () => {
  const dep = (origin) => sfc.features.find((f) => f.properties.layer === 'deposit' && f.properties.origin === origin).properties.center;
  const near = ([X, Y]) => [Math.round(X), Math.round(Y / (Math.sqrt(3) / 2))];
  const m = check(...near(dep('гора')));
  assert.ok(m.deposits.some((d) => d.origin === 'гора'), 'гора в домене');
  check(...near(dep('глиняный карьер')));
  check(...near(dep('торфяник')));
  const lesa = check(2527, 715);
  assert.ok(lesa.treeTotal > 0, 'лес у этой клетки');
});

test('тексты страницы — на трёх языках, все места добычи названы', () => {
  const keys = (l) => Object.keys(STRINGS[l]).sort();
  assert.deepEqual(keys('uk'), keys('en'));
  assert.deepEqual(keys('ru'), keys('en'));
  const origins = new Set(sfc.features.filter((f) => f.properties.layer === 'deposit').map((f) => f.properties.origin));
  for (const o of origins) for (const l of ['en', 'uk', 'ru']) assert.ok(STRINGS[l][`stl.origin.${o}`], `${l}: ${o}`);
  for (const l of ['uk', 'ru']) assert.ok(!/\bты\b|\bтебе\b|\bтвой\b|\bтвій\b/i.test(JSON.stringify(STRINGS[l])), 'к игроку — на «вы»');
});
