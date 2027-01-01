// Стройка по работам, склады, ремонт и лорд как работник (js/works.js). Правила сервера — supabase/tests/works_test.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT } from '../js/i18n.js';
import { stamp, buildBlock, siteDone, placeAt } from '../js/economy.js';
import { forecast, workQuality, recipe, siteState, storagesHtml, historyHtml, workerRows, spaceShort } from '../js/works.js';
import { WORKS_STRINGS } from '../js/worksstrings.js';
import { buildPanel, placeSection } from '../js/cellbuild.js';
import { migration } from './sqlfile.mjs';

const jobs = (a, b, c) => [{ job: 'carpentry', n: a, need: { timber: 4000 } }, { job: 'cladding', n: b, need: { timber: 7000, nails: 25000 } }, { job: 'joinery', n: c, need: { timber: 1000, nails: 3000 } }];
const hut = jobs(25, 25, 10);
const unit = (over = {}) => ({ energy: 10000, health: 10000, resting: false, tools: [10000], skills: { surveying: 50, earthworks: 50, carpentry: 50, cladding: 50, joinery: 50, masonry: 50 }, site: null, ...over });
const cat = { supply_bp: 12500, resources: ['timber', 'nails', 'tools'].map((code) => ({ code, price: 100000 })),
  buildings: [{ code: 'market', in: {}, jobs: [{ job: 'surveying', n: 5 }], labour: 50 }, { code: 'hut1', in: {}, housing: 10, store: 5, jobs: hut, labour: 600, wears: true, version: 1 }, { code: 'hut2', base: 'hut1', in: {}, housing: 20, store: 10, jobs: hut, labour: 600, wears: true, version: 2 }] };
const store = { id: 4, kind: 'general', cap: 105e9, full: 2e9, extra: 0, coming: 0, goods: [] };
const eco = (over = {}) => ({ open: true, mine: true, ground: true, cash: 1e9, land: {}, works: { market: [1, 0], hut1: [1, 0] }, stocks: { timber: 12000, nails: 28000, tools: 2000 }, sites: [], places: [[10, 20, 'hut1', null]], fits: ['hut2'],
  unit: unit(), care: [[10, 20, 1, 5750, 9800]], storages: [store], gifts: false, history: [], held: {}, repair: { labour: 12, jobs: [{ job: 'carpentry', work: 720, level: 25, tool: true, need: { timber: 240 } }] }, ...over });
const site = (over = {}) => ({ id: 9, type: 'hut2', was: 'hut1', op: 'upgrade', lord: 7, legacy: false, left: 18000, share: 0.5, starts_at: new Date(0).toISOString(), ends_at: new Date(1).toISOString(), crew: [{ lord: 7, resting: false, tools: 1 }],
  jobs: [{ job: 'carpentry', work: 15000, share: 1, level: 25, tool: true, need: { timber: [4000, 4000] } }, { job: 'cladding', work: 15000, share: 0.2, level: 25, tool: true, need: { nails: [25000, 5000] } }], ...over });
const panel = (e) => buildPanel({ hex: { state: 'ready', cat, eco: e }, dom: { id: 3, name: 'Reed', mine: true, lord_id: 7 }, x: 10, y: 20, lord: 7 });

test('прогноз времени — как на сервере: 600, 1700 и 1200 минут работы, отдых пять часов на 20 % сил', () => {
  const min = (j, u) => { const f = forecast(j, u); return [f.work / 60, f.total / 60, f.short]; };
  assert.deepEqual(min(hut, unit()), [600, 600, false]);
  assert.deepEqual(min(jobs(60, 80, 30), unit()), [1700, 2000, false]);
  assert.deepEqual(min(jobs(40, 60, 20), unit()), [1200, 1200, false]);
  assert.deepEqual(min([{ job: 'earthworks', n: 20 }], unit()), [110, 110, false]);
  assert.equal(forecast(hut, unit({ tools: [500] })).short, true);
  assert.equal(forecast([{ job: 'surveying', n: 5 }], unit({ tools: [] })).short, false);
});

test('качество: ниже нужного навыка хуже, выше лучше; материалы весят 60 %', () => {
  assert.equal(workQuality(hut, eco()), 5825); // то же, что в works_test.sql
  assert.ok(workQuality(jobs(60, 80, 30), eco()) < 5000 && workQuality(hut, eco({ unit: unit({ skills: { carpentry: 75, cladding: 75, joinery: 75 } }) })) > 6000);
  const fine = eco({ storages: [{ ...store, goods: ['timber', 'nails'].map((r) => [r, 50000, 0, 10000]) }] });
  assert.equal(workQuality(hut, fine), 8825);
  assert.equal(recipe([{ job: 'masonry', n: 120 }])[0].level, 100);
});

test('почему нельзя строить: лорд занят в другом поселении, устал, без инструмента', () => {
  const b = cat.buildings[1];
  assert.equal(buildBlock(cat, eco(), b), null);
  assert.equal(buildBlock(cat, eco({ unit: unit({ site: { id: 1 } }) }), b), 'busy');
  assert.equal(buildBlock(cat, eco({ sites: [site({ crew: [], ends_at: null })] }), b), null, 'стройка на паузе лорда не держит');
  assert.equal(buildBlock(cat, eco({ unit: unit({ energy: 2000 }) }), b), 'tired');
  const bare = eco({ unit: unit({ tools: [] }), stocks: { timber: 12000, nails: 28000 } });
  assert.equal(buildBlock(cat, bare, b), 'no_tools'); assert.equal(buildBlock(cat, bare, cat.buildings[0]), null);
});

test('стройка на гексе: доли работ, пауза и продолжение, таймер только когда работа идёт', () => {
  const on = (s) => panel(stamp(eco({ fits: [], places: [[10, 20, 'hut1', 9]], sites: [s], unit: unit({ site: s.crew.length ? { id: 9 } : null }) })));
  const go = on(site());
  assert.match(go, /data-ends=/); assert.match(go, /data-bld="pause" data-n="9"/); assert.match(go, /data-bld="cancel_build" data-n="9"/); assert.match(go, /5 \/ 25/); assert.ok(!go.includes('data-bld="resume"'));
  const off = on(site({ crew: [], ends_at: null }));
  assert.ok(!off.includes('data-ends=')); assert.match(off, /data-bld="resume"/); assert.ok(!off.includes('data-bld="pause"'));
  assert.ok(go.includes('>Put the construction off<') && go.includes('>Cancel<') && off.includes('put off, '), 'кнопки без приписок, состояние — «отложено»');
  const away = panel(stamp(eco({ fits: ['hut1'], places: [[12, 20, 'hut1', 9]], sites: [site({ crew: [], ends_at: null })] })));
  assert.ok(away.includes(DICT.en['works.all']) && /href="\/map\/[^"]+"/.test(away) && /data-bld="build"/.test(away) && !/data-bld="resume"/.test(away), 'стройка на другом гексе — строкой списка, без кнопок');
  const bare = on(site({ crew: [{ lord: 7, resting: false, tools: 0 }], ends_at: null }));
  assert.match(bare, /data-bld="equip"/); assert.match(bare, /data-bld="tool" data-to="125000"/); assert.ok(bare.includes(DICT.en['works.notool']));
  assert.deepEqual([siteState(site()), siteState(site({ crew: [{ resting: true, tools: 1 }] })), siteState(site({ crew: [{ tools: 1 }], ends_at: null }))], ['work', 'rest', 'short']);
  const s = stamp({ sites: [site({ left: 100 })] }, 1000).sites[0];
  assert.equal(siteDone(s, 1000), 0.5); assert.equal(siteDone(s, 51000), 0.75); assert.equal(siteDone(s, 1e9), 1);
  assert.equal(siteDone(stamp({ sites: [site({ ends_at: null })] }, 0).sites[0], 1e9), 0.5);
});

test('готовая постройка: состояние, ремонт; не снести, если без неё товары не поместятся', () => {
  const html = panel(eco());
  assert.match(html, /Condition 98 % <span class="qb"[^>]*data-q="Quality 58 %"/); assert.match(html, /data-bld="repair"/); assert.match(html, /data-bld="raze"/); assert.match(html, /data-version="2"/);
  const poor = panel(eco({ stocks: {} }));
  assert.ok(!poor.includes('data-bld="repair"')); assert.match(poor, /data-bld="supply" data-to="125000"/);
  const at = (full) => eco({ storages: [{ ...store, full }] });
  assert.ok(!spaceShort(cat, at(100e9), 'hut1') && panel(at(100e9)).includes('data-bld="raze"'));
  assert.ok(spaceShort(cat, at(100.1e9), 'hut1') && !panel(at(100.1e9)).includes('data-bld="raze"'));
  assert.ok(!panel(eco({ repair: null })).includes('data-bld="repair"'));
  const fixing = eco({ places: [[10, 20, 'hut1', 9]], sites: [site({ op: 'repair', type: 'hut1' })] });
  assert.equal(placeAt(cat, fixing, 10, 20).op, 'repair'); assert.ok(placeSection(cat, fixing, 10, 20).includes('under repair'));
});

test('место для товаров, законченные работы и лорд: разметка', () => {
  const goods = [['timber', 400000, 12000, 5000]], name = (c) => DICT.en[`eco.b.${c}`];
  const html = storagesHtml(cat, eco({ works: { market: [1, 0], hut1: [2, 0] }, storages: [{ ...store, cap: 110e9, full: 40e9, extra: 488e9, coming: 5e9, goods }] }), name);
  assert.match(html, /40 of 110 m³/); assert.match(html, /on the way: 5 m³/); assert.match(html, /12 set aside/); assert.match(html, /data-eco="gifts" data-n="1"/); assert.ok(!html.includes('data-eco="stow"'));
  assert.match(html, /Without buildings<\/span><b>100 m³/); assert.match(html, /× 2<\/small><\/span><b>\+10 m³/); assert.match(html, /488 m³/);
  const bare = storagesHtml(cat, eco({ works: {}, storages: [{ ...store, cap: 100e9, full: 0 }] }), name);
  assert.match(bare, /0 of 100 m³/); assert.ok(!bare.includes('First supplies'));
  assert.match(historyHtml({ history: [{ x: 1, y: 2, op: 'build', type: 'hut1', at: '2027-01-01T00:00:00Z', done: false, quality: null, spent: { timber: 4000 } }] }, name, String), /cancelled.*timber 4/s);
  assert.match(workerRows(unit({ energy: 4210, tools: [2500] }), 'equipment'), /42 %[\s\S]*25 % left/);
  assert.match(workerRows(unit(), 'skills'), /Carpentry<\/span><span>50/);
  assert.equal(workerRows(null, 'skills'), '');
});

test('подписи: три языка с одинаковыми ключами; у каждой ошибки сервера есть текст', () => {
  const keys = Object.keys(WORKS_STRINGS.en).sort();
  for (const lang of ['uk', 'ru']) assert.deepEqual(Object.keys(WORKS_STRINGS[lang]).sort(), keys, lang);
  const sql = migration('construction_works');
  for (const [, code] of sql.matchAll(/economy\.fail\('(\w+)'\)/g)) for (const lang of ['en', 'uk', 'ru']) assert.ok(DICT[lang][`eco.err.${code}`], `${lang} ${code}`);
});

test('качество — шкала с процентами в подсказке; постройка в конце ряда открывает окно; название — ссылка на энциклопедию', async () => {
  const { qualityBar } = await import('../js/quality.js');
  const { buildingArticle } = await import('../js/goods.js');
  const bar = qualityBar(5825);
  assert.match(bar, /class="qb" tabindex="0"/); assert.match(bar, /data-q="Quality 58 %"/); assert.match(bar, /width:58%/);
  assert.match(qualityBar(5000, { expect: true }), /Expected quality of the work: about 50 %/);
  assert.equal(buildingArticle('hut3'), '/encyclopedia/buildings/farms/residential-area-2');
  assert.equal(buildingArticle('yard'), '/encyclopedia/buildings/storage/open-storage');
  assert.equal(buildingArticle('nothing'), '');
  const html = panel(eco());
  assert.match(html, /data-building="hut2" data-type="hut2" data-quality="5825"/);
  assert.match(html, /<b><a href="\/encyclopedia\/buildings\/farms\/residential-area-2">Two huts<\/a><\/b>/);
});
