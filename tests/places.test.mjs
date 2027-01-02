// Постройки на гексах (клиент): что стоит на гексе, вкладка «Строительство», рисунки. Правила сервера — supabase/tests/places_test.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DICT, setLang } from '../js/i18n.js';
import { loadEconomy, loadHex, placeAt, hasMarket } from '../js/economy.js';
import { buildPanel, placeSection } from '../js/cellbuild.js';
import { buildingArt, buildingIcon, DRAWN } from '../js/buildingart.js';
import { logHtml } from '../js/cellactions.js';
import { landCells, countLand, makeLanduse, LAND } from '../supabase/functions/_shared/landuse.js';
import { migration } from './sqlfile.mjs';

const cat = { supply_bp: 12500, resources: [{ code: 'timber', price: 600000 }, { code: 'stone', price: 800000 }], buildings: [
  { code: 'mill', land: null, cells: 0, workers: 2, housing: 0, in: { wheat: 100000 }, out: 'flour', out_qty: 80000, jobs: [{ job: 'carpentry', n: 1, need: { timber: 60000, stone: 40000 } }], labour: 20000 },
  { code: 'house', land: null, cells: 0, workers: 0, housing: 40, in: {}, out: null, out_qty: 0, jobs: [{ job: 'carpentry', n: 1, need: { timber: 60000, stone: 0 } }], labour: 12000 },
  { code: 'market', land: null, cells: 0, workers: 0, housing: 0, in: {}, out: null, out_qty: 0, jobs: [{ job: 'carpentry', n: 1, need: { timber: 20000, stone: 60000 } }], labour: 12000 }] };
const NOW = Date.now(), quarter = { starts_at: new Date(NOW - 3600e3).toISOString(), ends_at: new Date(NOW + 3 * 3600e3).toISOString(), ends: NOW + 3 * 3600e3 };
const eco = (over = {}) => ({ open: true, mine: true, ground: true, land: {}, works: { house: [1, 0] }, stocks: { timber: 70000, stone: 0 }, cash: 0, sites: [{ id: 5, type: 'mill', lord: null, ...quarter }],
  places: [[10, 20, 'house', null], [11, 20, 'mill', 5]], fits: ['mill', 'house'], ...over });
const dom = { id: 3, name: '<b>Reed', mine: true, lord_id: 7 };
const panel = (x, over = {}, e = eco()) => buildPanel({ hex: { state: 'ready', cat, eco: e }, dom, x, y: 20, lord: 7, ...over });

test('что стоит на гексе: готовое, стройка с долей, пусто; чужой доли не видит', () => {
  assert.deepEqual(placeAt(cat, eco(), 10, 20), { type: 'house', site: null, spec: null, was: null, op: null, ends: null, off: false, done: null });
  const m = placeAt(cat, eco(), 11, 20);
  assert.ok(m.type === 'mill' && m.site === 5 && Math.abs(m.done - 0.25) < 0.001);
  assert.equal(placeAt(cat, eco(), 12, 20), null);
  assert.equal(placeAt(null, null, 1, 1), null);
  assert.deepEqual(placeAt(cat, eco({ sites: undefined }), 11, 20), { type: 'mill', site: 5, spec: null, was: null, op: null, ends: null, off: false, done: null });
  assert.equal(hasMarket(eco()), false);
  assert.match(placeSection(cat, eco(), 11, 20), /25 %/);
  assert.equal(placeSection(cat, eco(), 12, 20), '');
});

test('вкладка: строит только лорд поселения; занятый гекс — снести или отменить; пустой — что подходит', () => {
  assert.match(panel(12, { lord: 8 }), /&lt;b&gt;Reed/);
  assert.ok(!panel(12, { lord: 8 }).includes('data-bld'));
  assert.match(panel(10), /data-bld="raze"/);
  assert.match(panel(11), /data-bld="cancel_build" data-n="5"/);
  const free = panel(12);
  assert.match(free, /data-bld="build" data-type="house"[^>]*"Build here">/, 'на дома материалов хватает');
  assert.match(free, /data-bld="build" data-type="mill"[^>]* disabled/, 'на мельницу камня нет');
  assert.ok(!free.includes('data-type="market"'), 'рыночная площадь — только в центре');
  assert.ok(!panel(10, { dom: { ...dom, x: 10, y: 20 } }, eco({ places: [[10, 20, 'market', null]], fits: [] })).includes('data-bld'), 'площадь не сносят');
  assert.match(panel(12, { busy: true }), /data-bld="build" data-type="house"[^>]* disabled/);
  assert.match(buildPanel({ hex: { state: 'offline' }, dom, x: 1, y: 1, lord: 7 }), /data-bld="retry"/);
});

test('гексы ещё не посчитаны — просим посчитать один раз; ничей гекс не трогаем', async () => {
  let ground = false, opened = [];
  const api = { get: async () => ({ open: true, ground }), hex: async (x) => (x ? { open: true, ground, id: 9 } : null), open: async (id) => { opened.push(id); ground = true; } };
  assert.equal((await loadHex(api, 1, 1)).ground, true);
  assert.equal(await loadHex(api, 0, 1), null);
  await loadEconomy(api, 9);
  assert.deepEqual(opened, [9]);
  const sent = { hex: () => assert.fail('второй запрос'), get: () => assert.fail('второй запрос') };
  assert.equal((await loadHex(sent, 1, 1, Promise.resolve({ open: true, ground: true, id: 9 }))).id, 9, 'посланный заранее запрос не повторяется');
  assert.equal((await loadEconomy(sent, 9, Promise.resolve({ open: true, ground: true }))).open, true);
});

test('угодья по гексам сходятся со счётом домена', () => {
  const w = 6, lu = makeLanduse(Uint8Array.from([0x21, 0x43, 0x65]), w, 1), runs = [[0, 0, 3, 0], [0, 4, 5, 1]];
  const cells = landCells(lu, runs);
  assert.deepEqual(cells, [[0, 0, '1234'], [0, 4, '77']]);
  const n = countLand(lu, runs), all = cells.map((c) => c[2]).join('');
  assert.equal([...all].filter((c) => +c === LAND.ARABLE).length, n.arable);
  assert.equal([...all].filter((c) => c === '7').length, n.water);
});

test('из построек остались площадь и рыночная площадь; у каждой есть название, рисунки — только у оставшихся', () => {
  const sql = ['0015_economy', '0016_places'].map(migration).join('\n');
  const codes = [...sql.matchAll(/insert into economy\.building_types\([^)]*\) values([^;]+);/g)].flatMap((m) => [...m[1].matchAll(/\('(\w+)',\s+\d+,/g)].map((v) => v[1]));
  assert.equal(codes.length, 12);
  const only = migration('only_squares');
  assert.match(only, /delete from economy\.building_types where code <> 'market';/, 'автор, 30.12.2026: остаётся только рыночная площадь');
  assert.match(only, /delete from economy\.places where type <> 'market';/);
  assert.match(only, /update economy\.building_types set sort = 1 where code = 'market';/, 'sort без пропусков с 1');
  assert.ok(!/building_types/.test(only.slice(only.indexOf('create or replace function public.economy_open'))), 'economy_open не ищет убранных типов');
  for (const lang of ['en', 'uk', 'ru']) {
    assert.ok(DICT[lang]['eco.b.market'], lang);
    for (const c of codes.filter((v) => v !== 'market')) assert.equal(DICT[lang][`eco.b.${c}`], undefined, `${lang}: ${c}`);
  }
  assert.ok(DRAWN.every((c) => c === 'market'), 'рисунков убранных построек нет');
  assert.equal(buildingArt('market', { building: true }) + buildingIcon('market'), '', 'рыночная площадь не рисуется');
  const html = logHtml([{ at: '2026-12-25T10:00:00Z', kind: 'build', lord: 7, name: 'Ada', settlement: 3, title: 'Reed', building: 'market' }]);
  assert.ok(html.includes(DICT.en['eco.b.market'].toLowerCase()) && html.includes('/lord/7'), html);
});

test('названия поселений и лордов на страницах — только через nm(): в списках рынка, заголовке вкладки, меню', () => {
  const src = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  assert.doesNotMatch(src('economypage.js'), /\[[on]\.id, [on]\.name\]/);
  assert.doesNotMatch(src('settlement.js'), /document\.title = [^\n]*\$\{s\.name\}/);
  assert.doesNotMatch(src('usermenu.js'), /btn\.title = lord\?\.name/);
});
