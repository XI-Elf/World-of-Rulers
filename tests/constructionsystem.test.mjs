// Стройка по спецификации автора (construction_system): прогноз, кошторис, ход работ, склады на странице; тексты всех отказов
// сервера на трёх языках. Правила сервера — supabase/tests/construction_system_test.sql (tools/sqltest.sh).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT, setLang } from '../js/i18n.js';
import { forecast, rate, shortOf, shortCost, optionRow, projectPanel, buildingState, storagesCard, share } from '../js/construction.js';
import { buildPanel } from '../js/cellbuild.js';
import { stamp, placeAt } from '../js/economy.js';
import { migration } from './sqlfile.mjs';

const hutJobs = [{ job: 'carpentry', work: 15000, use: { timber: 4000 } }, { job: 'cladding', work: 15000, use: { timber: 7000, nails: 25000 } }, { job: 'joinery', work: 6000, use: { timber: 1000, screws: 3000 } }];
const skill = { carpentry: 50, cladding: 50, joinery: 50, surveying: 50, earthworks: 50 };
const cat = { supply_bp: 12500, resources: [{ code: 'timber', price: 600000 }, { code: 'nails', price: 50000 }, { code: 'screws', price: 50000 }],
  buildings: [{ code: 'market', in: {}, jobs: [] }, { code: 'hut1', in: {}, housing: 10, store: 5, jobs: [] }, { code: 'hut2', base: 'hut1', in: {}, housing: 20, store: 10, jobs: [] }] };
const opt = (over = {}) => ({ type: 'hut1', kind: 'new', version: 1, why: null, jobs: hutJobs, skill, need: { timber: [12000, 400000], nails: [25000, 100000], screws: [3000, 12000] }, ...over });
const eco = (over = {}) => ({ open: true, mine: true, ground: true, cash: 1e9, land: {}, works: { market: [1, 0] }, stocks: {}, sites: [], places: [], fits: ['hut1'], worker: { unit: 1, energy: 10000 }, options: [opt()], ...over });
const dom = { id: 3, name: 'Reed', mine: true, lord_id: 7 };

test('скорость и прогноз: навык 50 — база; двое (50 и 80) — 23 000; отдых на 2000 до 8000', () => {
  assert.equal(rate(50), 10000); assert.equal(rate(50) + rate(80), 23000); assert.equal(rate(0), 5000);
  assert.equal(forecast(hutJobs, skill, 10000), 36000, 'хижина: 10 часов, без отдыха');
  // 1700 минут при полной выносливости: 1600 минут работы, 300 минут отдыха, ещё 100
  assert.equal(forecast([{ job: 'carpentry', work: 102000 }], skill, 10000), 102000 + 18000);
  assert.equal(forecast([{ job: 'carpentry', work: 600 }], { carpentry: 100 }, 10000), 400);
});

test('кошторис сервера: причина вместо кнопки; нехватка — докупка по цене сервера; ремонт', () => {
  const ok = optionRow(cat, eco(), opt());
  assert.match(ok, /data-bld="build" data-type="hut1" data-version="1">/); assert.match(ok, /Carpentry/); assert.match(ok, /10 h 0′/);
  const far = optionRow(cat, eco(), opt({ why: 'too_close' }));
  assert.match(far, /disabled/); assert.ok(far.includes(DICT.en['eco.err.too_close']));
  const poor = opt({ why: 'no_goods', need: { timber: [12000, 11500], screws: [3000, 1000] } });
  assert.deepEqual(shortOf(poor), [['timber', 1], ['screws', 2]]);
  assert.equal(shortCost(cat, poor), 750000 + 2 * 62500);
  assert.match(optionRow(cat, eco(), poor), /data-bld="supply" data-type="hut1" data-max="875000"/);
  assert.ok(optionRow(cat, eco({ works: {} }), poor).includes(DICT.en['eco.supply.market']));
  const fix = optionRow(cat, eco(), opt({ type: 'hut2', kind: 'repair', deficit: 2000, jobs: [{ job: 'carpentry', work: 3600, use: { timber: 1600 } }] }));
  assert.match(fix, /data-bld="repair"/); assert.match(fix, /Repair: condition 80 %/); assert.match(fix, /timber 1.6/);
});

test('работа на гексе: доля, текущая работа, материалы, выносливость; кнопки по состоянию', () => {
  const p = { id: 5, x: 10, y: 20, kind: 'upgrade', status: 'running', why: null, type: 'hut2', was: 'hut1', rate: 10000,
    jobs: [{ seq: 1, job: 'carpentry', work: 15000, done: 15000 }, { seq: 2, job: 'cladding', work: 15000, done: 3000 }, { seq: 3, job: 'joinery', work: 6000, done: 0 }],
    goods: { timber: [12000, 5400] }, units: [{ unit: 1, lord: 7, energy: 7000, resting: false, tool: 8800 }] };
  assert.equal(share(p), 0.5);
  const html = projectPanel(cat, eco(), p, { now: 0 });
  assert.match(html, /Two huts instead of Hut/); assert.match(html, /50 % done/); assert.match(html, /Now: Cladding/);
  assert.match(html, /data-ends="18000000"/); assert.match(html, /timber 5.4 of 12 used/); assert.match(html, /stamina 70 %, tool 88 %/);
  assert.match(html, /data-bld="pause" data-project="5"/); assert.match(html, /data-bld="cancel_build" data-project="5"/);
  const paused = projectPanel(cat, eco(), { ...p, status: 'paused', why: 'manual', rate: 0, units: [] }, { here: true });
  assert.ok(paused.includes(DICT.en['con.why.manual']) && /data-bld="resume" data-project="5">/.test(paused) && !paused.includes('data-bld="pause"'));
  assert.match(projectPanel(cat, eco(), { ...p, status: 'paused', why: 'manual', rate: 0 }, { here: false }), /data-bld="resume" data-project="5" disabled/);
  assert.match(projectPanel(cat, eco(), { ...p, status: 'paused', why: 'no_tool', rate: 0 }), /data-bld="equip"/);
});

test('вкладка гекса с ответом нового сервера: работа на гексе вместо вариантов, снос только готового', () => {
  const p = { id: 5, x: 10, y: 20, kind: 'new', status: 'running', why: null, type: 'hut1', rate: 10000, jobs: [{ seq: 1, job: 'carpentry', work: 600, done: 0 }], goods: {}, units: [] };
  const busy = stamp(eco({ places: [[10, 20, 'hut1', 5]], projects: [p], project: p, options: [] }), 0);
  const html = buildPanel({ hex: { state: 'ready', cat, eco: busy }, dom, x: 10, y: 20, lord: 7 });
  assert.match(html, /Hut, under construction/); assert.ok(!html.includes('data-bld="raze"') && !html.includes('data-bld="build"'));
  assert.equal(placeAt(cat, busy, 10, 20).ends, 600000);
  const built = eco({ places: [[10, 20, 'hut1', null]], buildings: [{ x: 10, y: 20, type: 'hut1', quality: 5000, baseline: true, condition: 9990 }], options: [opt({ type: 'hut2', kind: 'upgrade' })] });
  const h2 = buildPanel({ hex: { state: 'ready', cat, eco: built }, dom, x: 10, y: 20, lord: 7 });
  assert.match(h2, /quality 50 % \(base\), condition 99.9 %/); assert.match(h2, /data-bld="raze"/); assert.match(h2, /data-bld="build" data-type="hut2"/);
});

test('склады: занято, вместимость, свободно, запас первых поселенцев отдельно, отложенное для строек', () => {
  const html = storagesCard({ storages: [{ id: 1, x: 99, y: 100, class: 'yard', capacity: 1200e9, used: 500e9, inbound: 0 }, { id: 2, x: null, y: null, class: 'legacy', capacity: 0, used: 8.5e9, inbound: 0 }], reserved: { timber: 12000 } });
  assert.match(html, /Open storage/); assert.match(html, /500 of 1,200 yin³ taken, 700 free/); assert.match(html, /Reserve of the first settlers/); assert.match(html, /timber 12/);
  assert.match(storagesCard({ storages: [] }), /no storages yet/);
  assert.equal(buildingState({ quality: 7000, baseline: false, condition: 10000 }), 'quality 70 %, condition 100 %');
});

test('все отказы миграции construction_system и состояния работ — на трёх языках', () => {
  const sql = migration('construction_system');
  const codes = new Set([...sql.matchAll(/economy\.fail\('(\w+)'\)/g), ...sql.matchAll(/return '(\w+)';/g)].map((m) => m[1]));
  for (const c of ['work', 'jobs', 'workers', 'slot', 'cycle']) codes.delete(c); // причины отказа каталога: только для администратора
  assert.ok(codes.has('too_close') && codes.has('storage_busy') && codes.has('stale_quote'));
  const whys = ['manual', 'nobody', 'rest', 'no_tool', 'away', 'skill', 'done'];
  for (const lang of ['en', 'uk', 'ru']) {
    for (const c of codes) assert.ok(DICT[lang][`eco.err.${c}`], `${lang} eco.err.${c}`);
    for (const w of whys) assert.ok(DICT[lang][`con.why.${w}`], `${lang} con.why.${w}`);
    for (const k of ['pantry', 'barn', 'yard', 'general', 'legacy']) assert.ok(DICT[lang][`con.store.${k}`], `${lang} ${k}`);
  }
  setLang('uk');
  try { assert.match(optionRow(cat, eco(), opt({ why: 'no_space' })), /На складах немає місця/); } finally { setLang('en'); }
});
