// Вырубка деревьев при стройке (docs/felling.md): общие с сервером числа, слой лесов, карточка постройки. Сервер — supabase/tests/felling_test.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { DICT } from '../js/i18n.js';
import '../js/economystrings.js';
import '../js/worksstrings.js';
import { hash01 as cellHash } from '../js/cellinfo.js';
import { decodeTrees, setTreeLayer, treeAt, woodPerTree as pageWood } from '../js/trees.js';
import { hash01, woodPerTree, fellingYield, makeTrees, treeCells, WOOD_GOOD, treeCode, fellSeconds, DENSITY } from '../supabase/functions/_shared/trees.js';
import { fellingJob, withFelling } from '../js/goods.js';
import { forecast, workQuality } from '../js/works.js';
import { buildPanel } from '../js/cellbuild.js';
import { migration } from './sqlfile.mjs';

test('один хеш и одни числа древесины у страницы и сервера', () => {
  assert.equal(cellHash, hash01);
  assert.equal(pageWood, woodPerTree);
  assert.deepEqual(woodPerTree('oak', 1), [0, 0]);
  assert.deepEqual(woodPerTree('oak', 6), [280, 340]);
  assert.deepEqual(woodPerTree('birch', 4), [52, 78]);
});

test('что даёт вырубка: гекс целиком по породе и стадии, число деревьев ни на что не влияет', () => {
  const t = { species: 'oak', stage: 4, dead: false, count: 2 }, f = fellingYield(17, 40, t);
  assert.equal(f.good, 'timber');
  assert.ok(f.wood >= 60000 && f.wood <= 90000 && f.wood % 1000 === 0, String(f.wood));
  assert.deepEqual(fellingYield(17, 40, { ...t, count: 5 }), f, 'сколько деревьев нарисовано — всё равно');
  assert.ok(f.quality >= 0 && f.quality <= 10000);
  assert.deepEqual(fellingYield(17, 40, t), f, 'одно и то же у всех');
  assert.deepEqual(fellingYield(17, 40, { ...t, dead: true }), f, 'мёртвые — столько же');
  assert.equal(fellingYield(1, 1, { species: 'pine', stage: 1, dead: false, count: 3 }).wood, 0, 'росток рубить нечего');
  assert.equal(fellingYield(1, 1, { species: 'elm', stage: 3, dead: false, count: 1 }), null);
  assert.deepEqual(WOOD_GOOD, { oak: 'timber', birch: 'birch_timber', pine: 'pine_timber' });
  const sql = migration('felling');
  for (const code of Object.values(WOOD_GOOD).slice(1)) assert.match(sql, new RegExp(`'${code}', 600000`));
  assert.match(sql, /'job', 'felling', 'n', \(g\.trees->>'work'\)::numeric \/ 600, 'level', 10/);
  assert.deepEqual(fellingJob({ n: 3, work: 18060 }), { job: 'felling', n: 30.1, work: 18060, level: 10, need: {} });
  assert.equal(fellingJob({}), null);
  assert.equal(f.work, Math.ceil(fellSeconds('oak', f.wood / 1000) / 60) * 60);
  assert.ok(f.work >= fellSeconds('oak', 60) && f.work < fellSeconds('oak', 90) + 60);
});

test('время вырубки: лиственница молодая 5 ч, древняя 7,5 ч (автор: 10 и 15 ч, затем вдвое меньше), другие породы — по плотности', () => {
  assert.equal(fellSeconds('larch', 5), 5 * 3600);
  assert.equal(fellSeconds('larch', 310), 7.5 * 3600);
  assert.equal(fellSeconds('oak', 310), Math.round(7.5 * 3600 * 715 / 530));
  assert.ok(fellSeconds('pine', 310) < fellSeconds('birch', 270) && fellSeconds('birch', 270) < fellSeconds('oak', 310));
  assert.deepEqual([DENSITY.oak, DENSITY.pine, DENSITY.birch, DENSITY.larch], [715, 465, 670, 530]);
});

test('слой лесов сервера читает то же, что страница', async () => {
  const meta = JSON.parse(readFileSync(new URL('../data/trees.json', import.meta.url)));
  const raw = new Uint8Array(gunzipSync(readFileSync(new URL('../data/trees.bin.gz', import.meta.url))));
  const server = makeTrees(raw.slice(), meta.w, meta.h, meta);
  setTreeLayer(await decodeTrees(meta, raw.slice()));
  let seen = 0;
  for (let i = 0; i < 4000; i++) {
    const x = Math.floor(hash01(i, 1) * meta.w), y = Math.floor(hash01(i, 2) * meta.h), a = server.at(x, y), b = treeAt(x, y, 'plain');
    assert.deepEqual(a, b, `${x},${y}`);
    if (a) seen++;
  }
  assert.ok(seen > 500, `деревья попались: ${seen}`);
  // деревья домена: только клетки с деревьями, вода пропускается
  const y0 = Math.floor(meta.h / 2), row = [...Array(meta.w).keys()].find((x) => server.at(x, y0) && WOOD_GOOD[server.at(x, y0).species]);
  const cells = treeCells(server, [[y0, row, row + 3, false], [y0 + 1, row, row + 3, true]]);
  assert.ok(cells.length >= 1 && cells.every(([x, y, v]) => y === y0 && x >= row && x <= row + 3 && v.n === undefined && v.stage >= 1 && v.good));
  assert.deepEqual(treeCode('oak', 13), { species: 'oak', stage: 4, dead: false, row: 4, count: 2, tight: false });
});

// Карточка новой постройки на гексе с деревьями: сначала вырубка, в конце ряда — древесина
const unit = { energy: 10000, health: 10000, resting: false, tools: [10000], skills: { earthworks: 50, felling: 50 }, site: null };
const cat = { supply_bp: 12500, resources: ['timber', 'tools'].map((code) => ({ code, price: 100000 })),
  buildings: [{ code: 'yard', in: {}, store: 1200, jobs: [{ job: 'earthworks', n: 20 }], labour: 110, wears: true, version: 1 }] };
const trees = { sp: 'birch', stage: 5, dead: false, n: 3, good: 'birch_timber', wood: 400000, q: 6000, work: 18000 };
const eco = (over = {}) => ({ open: true, mine: true, ground: true, cash: 1e9, land: {}, works: {}, stocks: { timber: 0, tools: 2000 }, sites: [], places: [], fits: ['yard'], unit, care: [], storages: [], history: [], held: {}, trees, ...over });
const panel = (e) => buildPanel({ hex: { state: 'ready', cat, eco: e }, dom: { id: 3, name: 'Reed', x: 0, y: 0, mine: true, lord_id: 7 }, x: 10, y: 20, lord: 7 });

test('карточка: вырубка первой работой, её время в прогнозе, древесина в конце ряда; без деревьев — как раньше', () => {
  const html = panel(eco());
  assert.match(html, /Tree felling ×30/);
  assert.match(html, /<span class="gx-to" aria-hidden="true">\+<\/span>.*enc-img\/icon\/r37\.webp.*>400<\/span>/s);
  assert.match(html, /title="Tree felling: birch wood 400\. Quality 60 %"/);
  const b = withFelling(cat.buildings[0], trees);
  assert.equal(forecast(b.jobs, unit).work, 30 * 600 + 20 * 330);
  assert.equal(workQuality(b.jobs, eco()), workQuality(cat.buildings[0].jobs, eco()), 'вырубка не влияет на качество постройки');
  for (const none of [{}, null]) { const h = panel(eco({ trees: none })); assert.doesNotMatch(h, /Tree felling/); assert.doesNotMatch(h, /gx-to" aria-hidden="true">\+/); }
});

test('подписи вырубки на трёх языках', () => {
  for (const lang of ['en', 'uk', 'ru']) for (const k of ['eco.job.felling', 'eco.r.birch_timber', 'eco.r.pine_timber', 'works.trade.felling']) assert.ok(DICT[lang][k], `${lang} ${k}`);
});

test('вырубка — последний вариант списка действий на гексе с деревьями; идёт — вместо списка её ход и кнопки', () => {
  const html = panel(eco());
  const yard = html.indexOf('data-type="yard"'), fell = html.indexOf('data-bld="fell"');
  assert.ok(yard > 0 && fell > yard, 'после построек');
  assert.equal(html.match(/class="bld-card"/g).length, 2);
  assert.match(html, /<b>Tree felling<\/b><p>The trees of this hex are cut down/);
  assert.match(html.slice(html.lastIndexOf('class="bld-card"')), /r37\.webp.*>400<\/span>.*title="Fell the trees"/s);
  assert.doesNotMatch(panel(eco({ trees: {} })), /data-bld="fell"/, 'рубить нечего');
  assert.match(panel(eco({ fits: [] })), /Can be built here.*data-bld="fell"/s, 'построить нельзя, срубить можно');
  // на гексе с постройкой вырубки нет
  assert.doesNotMatch(panel(eco({ places: [[10, 20, 'yard', null]], care: [[10, 20, 1, 5000, 10000]] })), /data-bld="fell"/);
  const site = { id: 9, op: 'fell', type: null, x: 10, y: 20, lord: 7, crew: [{ lord: 7, resting: false, tools: 1 }], share: 0.5, left: 9000, ends_at: new Date(Date.now() + 9e6).toISOString(), starts_at: new Date().toISOString(),
    jobs: [{ job: 'felling', work: 18000, share: 0.5, level: 10, tool: true, need: {} }], wood: trees };
  const going = panel(eco({ sites: [site], unit: { ...unit, site: { id: 9, x: 10, y: 20, type: null, op: 'fell' } } }));
  assert.match(going, /<b>Felling the trees<\/b> <small class="dim">the lord is here<\/small><p>50 % done/);
  assert.match(going, /data-bld="cancel_build" data-n="9"/);
  assert.doesNotMatch(going, /data-bld="build"|data-bld="fell"/);
  const there = panel(eco({ sites: [{ ...site, x: 11, y: 20 }] }));
  assert.match(there, /<b>Tree felling<\/b> <a href="[^"]+">/, 'на другом гексе — в списке строек');
});

test('снос: подсказка о возврате до 20 %; подписи вырубки на трёх языках', () => {
  assert.match(panel(eco({ places: [[10, 20, 'yard', null]], care: [[10, 20, 1, 5000, 10000]], trees: {} })), /Up to 20 % of the building’s materials come back/);
  for (const lang of ['en', 'uk', 'ru']) for (const k of ['fell.title', 'fell.gives', 'fell.start', 'fell.here', 'fell.site', 'works.op.fell', 'eco.err.no_trees', 'fell.raze.back']) assert.ok(DICT[lang][k], `${lang} ${k}`);
  const sql = migration('felling_action');
  assert.match(sql, /v_lack \/ 50000/, 'пятая часть при полном состоянии');
});
