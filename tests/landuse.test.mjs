// Угодья для хозяйства поселений: файл собран из нынешней карты, правило совпадает со страницей клетки, счёт по домену.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { landuseBytes, landKind } from '../js/landuse.js';
import { LAND, makeLanduse, countLand } from '../supabase/functions/_shared/landuse.js';
import { decodeTrees, setTreeLayer } from '../js/trees.js';
import { domainObjects } from '../js/domainobjects.js';

const read = (f) => readFileSync(new URL(`../data/${f}`, import.meta.url));
const sfc = JSON.parse(read('surface.geojson')), { w, h } = JSON.parse(read('landuse.json'));
const bytes = new Uint8Array(gunzipSync(read('landuse.bin.gz')));
setTreeLayer(await decodeTrees(JSON.parse(read('trees.json')), new Uint8Array(read('trees.bin.gz'))));

test('landuse.bin.gz собран из нынешней карты (иначе: node tools/build_landuse.mjs)', () => {
  assert.ok(Buffer.from(landuseBytes(sfc, w, h)).equals(Buffer.from(bytes)));
});

test('угодье клетки: руда и камень, лес, пашня, пустошь, вода', () => {
  assert.equal(landKind({ surface: 'basalt', resources: ['basalt', 'iron'] }), LAND.ORE);
  assert.equal(landKind({ surface: 'plain', resources: ['iron'], tree: true }), LAND.IRON);
  assert.equal(landKind({ surface: 'granite', resources: ['granite'] }), LAND.STONE);
  assert.equal(landKind({ surface: 'plain', tree: true }), LAND.FOREST);
  assert.equal(landKind({ surface: 'steppe' }), LAND.ARABLE);
  assert.equal(landKind({ surface: 'sand' }), LAND.ROUGH);
  assert.equal(landKind({ surface: 'plain', water: 'river' }), LAND.NONE);
});

test('земля домена: камень и железо — те же клетки, что на странице поселения', () => {
  const lu = makeLanduse(bytes, w, h);
  const c = sfc.features.find((f) => f.properties.layer === 'deposit' && f.properties.origin === 'гора' && f.properties.resources.includes('iron')).properties.center;
  const cx = Math.round(c[0]), cy = Math.round(c[1] / (Math.sqrt(3) / 2)), runs = [];
  for (let y = cy - 12; y <= cy + 12; y++) runs.push([y, cx - 12, cx + 12, 0]);
  runs.push([cy + 13, cx, cx + 4, 1]);
  const n = countLand(lu, runs), o = domainObjects(sfc, { runs });
  const cells = (ok) => new Set(o.deposits.filter((d) => d.resources.some(ok)).flatMap((d) => d.cells.map((v) => `${v.x},${v.y}`))).size;
  assert.ok(n.iron > 0);
  assert.equal(n.iron, cells((r) => r === 'iron'));
  assert.equal(n.stone, cells((r) => ['granite', 'basalt', 'limestone', 'sandstone', 'marble'].includes(r)));
  assert.equal(n.water, 5);
  assert.equal(lu.at(-1, 0), 0);
});
