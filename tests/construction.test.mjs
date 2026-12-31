// Строительство по документу автора (30.12.2026): правила и числа миграции construction, страница. Правила сервера — supabase/tests/construction_test.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT, setLang } from '../js/i18n.js';
import { needs, missing, supplyCost, buildBlock, stamp, placeAt, freeLand } from '../js/economy.js';
import { buildPanel, buildingCosts, buildingGives, tickSites } from '../js/cellbuild.js';
import { pawnError } from '../js/pawnstrings.js';
import { migration } from './sqlfile.mjs';

const hut = [{ job: 'carpentry', n: 25, need: { timber: 4000 } }, { job: 'cladding', n: 25, need: { timber: 7000, nails: 25000 } }, { job: 'joinery', n: 10, need: { timber: 1000, screws: 3000 } }];
const cat = { supply_bp: 12500, resources: [{ code: 'timber', price: 600000 }, { code: 'nails', price: 50000 }, { code: 'screws', price: 50000 }],
  buildings: [{ code: 'market', in: {}, jobs: [{ job: 'surveying', n: 5, need: {} }], labour: 50 }, { code: 'hut1', in: {}, housing: 10, store: 5, jobs: hut, labour: 600 }, { code: 'hut2', base: 'hut1', in: {}, housing: 20, store: 10, jobs: hut, labour: 600 }] };
const eco = (over = {}) => ({ open: true, mine: true, ground: true, cash: 1e9, land: {}, works: { market: [1, 0], hut1: [1, 0] }, stocks: { timber: 12000, nails: 20500, screws: 3000 }, sites: [], places: [[10, 20, 'hut1', null]], fits: ['hut2'], ...over });
const dom = { id: 3, name: 'Reed', mine: true, lord_id: 7 };
const panel = (e) => buildPanel({ hex: { state: 'ready', cat, eco: e }, dom, x: 10, y: 20, lord: 7 });

test('материалы хижины — как в документе; недостающее целыми единицами и его цена у купца', () => {
  assert.deepEqual(needs({ jobs: hut }), { timber: 12000, nails: 25000, screws: 3000 });
  assert.deepEqual(missing(eco(), cat.buildings[1]), [['nails', 5]]);
  assert.equal(supplyCost(cat, eco(), cat.buildings[1]), 5 * 62500);
  assert.equal(buildBlock(cat, eco(), cat.buildings[1]), 'no_goods');
  assert.equal(buildBlock(cat, eco({ stocks: { timber: 12000, nails: 25000, screws: 3000 } }), cat.buildings[1]), null);
  assert.equal(buildBlock(cat, eco({ sites: [{ lord: 7 }] }), cat.buildings[0]), 'busy');
  assert.equal(buildBlock(cat, eco({ sites: [{ lord: null }] }), cat.buildings[0]), null, 'площадь, начатая по старым правилам, лорда не держит');
});

test('на гексе с хижиной — улучшение и снос; без рыночной площади докупить нельзя', () => {
  const html = panel(eco());
  assert.match(html, /data-bld="build" data-type="hut2" disabled/);
  assert.match(html, /data-bld="supply" data-type="hut2"/);
  assert.match(html, /data-bld="raze"/);
  assert.match(html, /×25/);
  const poor = panel(eco({ works: { hut1: [1, 0] } }));
  assert.ok(!poor.includes('data-bld="supply"') && poor.includes(DICT.en['eco.supply.market']));
  assert.ok(panel(eco({ cash: 100 })).includes(DICT.en['eco.err.no_money']));
});

test('улучшение идёт: показаны новая стадия, прежняя, таймер и отмена; второй раз не строят', () => {
  const now = Date.now();
  const e = stamp(eco({ fits: [], places: [[10, 20, 'hut1', 9]], sites: [{ id: 9, type: 'hut2', was: 'hut1', lord: 7, left: 18000, starts_at: new Date(now - 18e6).toISOString(), ends_at: new Date(now + 18e6).toISOString() }] }), now);
  const p = placeAt(cat, e, 10, 20);
  assert.ok(p.type === 'hut2' && p.was === 'hut1' && p.ends === now + 18e6 && Math.abs(p.done - 0.5) < 0.001);
  const html = panel(e);
  assert.match(html, /Two huts/); assert.match(html, /Hut: serves/); assert.match(html, /data-ends="\d+"/); assert.match(html, /data-bld="cancel_build" data-n="9"/);
  assert.ok(!html.includes('data-bld="build"') && !html.includes('data-bld="raze"'));
  const el = { dataset: { ends: String(now + 61000) } }, root = { querySelectorAll: () => [el] };
  assert.equal(tickSites(root, now), false); assert.match(el.textContent, /^1′ 1″$/);
  assert.equal(tickSites(root, now + 61000), true);
});

test('у каждой постройки, работы и товара миграции есть название на трёх языках; sort без пропусков; «лорд занят» — текст', () => {
  const sql = migration('construction');
  const codes = [...sql.matchAll(/^ {2}\('(yard|barn\d)', (\d+),/gm)].map((m) => [m[1], +m[2]]);
  assert.deepEqual(codes, [['yard', 8], ['barn1', 9], ['barn2', 10], ['barn3', 11], ['barn4', 12]]);
  assert.match(sql, /select 'hut' \|\| g, 1 \+ g, 10 \* g[^;]+generate_series\(1, 6\)/);
  const jobs = new Set([...sql.matchAll(/"job":"(\w+)"/g)].map((m) => m[1]));
  for (const lang of ['en', 'uk', 'ru']) {
    for (const c of ['hut1', 'hut2', 'hut3', 'hut4', 'hut5', 'hut6', ...codes.map((v) => v[0])]) assert.ok(DICT[lang][`eco.b.${c}`], `${lang} ${c}`);
    for (const j of jobs) assert.ok(DICT[lang][`eco.job.${j}`], `${lang} ${j}`);
    for (const k of ['eco.r.nails', 'eco.r.screws', 'eco.err.busy', 'eco.l.bought', 'pawn.err.busy']) assert.ok(DICT[lang][k], `${lang} ${k}`);
  }
  assert.equal(pawnError('busy'), DICT.en['pawn.err.busy']);
});

test('работы и что даёт постройка — по-русски, время словами', () => {
  setLang('ru');
  try {
    const html = buildingCosts(cat, eco(), cat.buildings[1]);
    assert.match(html, /Обшивка ×25<span>древесина 7, гвозди 25/); assert.match(html, /10 ч 0′/); assert.match(html, /Всего: древесина 12, гвозди 25, шурупы 3/);
    assert.match(buildingCosts(cat, eco(), cat.buildings[0]), /Землемерные работы ×5<span>без материалов/);
    assert.equal(buildingGives(cat.buildings[1]), 'Жильё на 10, хранилище 5 м³');
  } finally { setLang('en'); }
});

test('repair displays server quote, condition and separate action; partial stock can be bought', () => {
  const e = eco({ place_details: { '10,20': { quality_bp: 5000, condition_bp: 8000 } },
    repair: { minutes: 120, reserved: { timber: 2400, nails: 5000, screws: 600 } }, stocks: { timber: 2000, nails: 5000, screws: 1000 } });
  const html = panel(e);
  assert.match(html, /Condition 80%/);
  assert.match(html, /data-bld="repair" disabled/);
  assert.match(html, /data-bld="supply_repair"/);
  assert.match(panel({ ...e, stocks: { timber: 2400, nails: 5000, screws: 600 } }), /data-bld="repair">/);
  assert.doesNotMatch(panel({ ...e, repair: null }), /data-bld="repair"/);
});
test('repair in progress is cancellable, not a new building or another repair', () => {
  const now = Date.now(), e = stamp(eco({ fits: [], places: [[10,20,'hut1',9]], sites: [{
    id:9, type:'hut1', was:'hut1', operation:'repair', lord:7, left:60,
    starts_at:new Date(now-60000).toISOString(), ends_at:new Date(now+60000).toISOString()
  }], repair: null }), now);
  assert.match(panel(e), /Repairing/);
  assert.match(panel(e), /data-bld="cancel_build" data-n="9"/);
  assert.doesNotMatch(panel(e), /data-bld="repair"|data-bld="build"|data-bld="raze"/);
});

test('upgrades reserve incremental land, repairs reserve none', () => {
  const old = { code:'old', land:'arable', cells:10 };
  const next = { code:'new', base:'old', land:'arable', cells:15 };
  const localCat = { buildings:[old,next] };
  const e = { works:{ old:[1,0] }, sites:[], land:{ arable:15 }, stocks:{} };
  assert.equal(buildBlock(localCat,e,next),null);
  assert.equal(buildBlock(localCat,{ ...e,land:{ arable:14 } },next),'no_land');
  // In-progress upgrade uses 10 already occupied + 5 incremental cells.
  assert.equal(freeLand(localCat,{ ...e,sites:[{ type:'new',was:'old' }] },'arable'),0);
  assert.equal(freeLand(localCat,{ ...e,sites:[{ type:'old',was:'old' }] },'arable'),5);
});
