import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { forecast, FORECAST_KINDS } from '../js/forecast.js';
import { decodeTrees, setTreeLayer } from '../js/trees.js';
import { SETTLE_STRINGS } from '../js/settlestrings.js';
import { GROUND, START_CELLS, makeGround, rollDomain, toRuns } from '../supabase/functions/_shared/domainshape.js';

const read = (f) => readFileSync(new URL(`../data/${f}`, import.meta.url));
const sfc = JSON.parse(read('surface.geojson')), size = JSON.parse(read('ground.json'));
const ground = makeGround(new Uint8Array(gunzipSync(read('ground.bin.gz'))), size.w, size.h);
setTreeLayer(await decodeTrees(JSON.parse(read('trees.json')), new Uint8Array(read('trees.bin.gz'))));

const spots = [];
for (let i = 0; spots.length < 25; i++) {
  const x = (i * 1931) % size.w, y = (i * 977) % size.h;
  if (ground.at(x, y) === GROUND.GOOD) spots.push({ x, y });
}

test('площадь в прогнозе — та же, что бросит сервер, при любой форме', () => {
  for (const [i, p] of spots.entries()) {
    const f = forecast(sfc, size, [], p), d = rollDomain(ground, p.x, p.y, 1e6 + i * 31);
    assert.equal(f?.land, d?.land.length, `${p.x},${p.y}`);
    if (!f) continue;
    const sum = (n) => f.kinds.arable[n] + f.kinds.forest[n] + f.kinds.other[n];
    assert.ok(sum(0) <= f.land && sum(1) >= f.land);
    for (const k of FORECAST_KINDS) assert.ok(f.kinds[k][0] <= f.kinds[k][1]);
  }
});

test('соседний домен уменьшает прогноз, вплотную — основать нельзя; соседи по расстоянию', () => {
  const p = spots.find((s) => { const d = rollDomain(ground, s.x, s.y, 5); return d?.land.length === START_CELLS && !d.water.length; });
  const all = []; // чужая земля со всех сторон, свободен круг в 10 рядов
  for (let y = p.y - 40; y <= p.y + 40; y++) for (let x = p.x - 40; x <= p.x + 40; x++) if (Math.hypot(x - p.x, y - p.y) > 10) all.push([x, y]);
  const wall = { id: 1, name: 'Wall', x: p.x + 50, y: p.y, runs: toRuns({ land: all, water: [] }) };
  const far = { id: 2, name: 'Far', x: p.x + 80, y: p.y, runs: [] };
  const f = forecast(sfc, size, [far, wall], p);
  assert.ok(f.land < 400 && f.land >= 19);
  assert.deepEqual(f.near.map((n) => [n.name, n.d]), [['Wall', 50], ['Far', 80]]);
  assert.equal(forecast(sfc, size, [{ ...wall, runs: [[p.y, p.x + 1, p.x + 5, 0]] }], p), null);
});

test('тексты прогноза есть на трёх языках', () => {
  const keys = (l) => Object.keys(SETTLE_STRINGS[l]).filter((k) => k.startsWith('forecast.')).sort();
  assert.equal(keys('en').length, 11);
  for (const l of ['uk', 'ru']) assert.deepEqual(keys(l), keys('en'));
});
