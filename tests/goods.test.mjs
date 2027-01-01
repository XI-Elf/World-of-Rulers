// Материалы гексами, замены по альманаху и выбор предложения (js/goods.js). Правила сервера — supabase/tests/materials_test.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GOODS_STRINGS } from '../js/goodsstrings.js';
import { DICT } from '../js/i18n.js';
import { missing, needs } from '../js/economy.js';
import { swapOf, pick, withSwap, choices, goodsRow, offers, bestOffer, offerCost, offerMost, roomFor, stockQuality, lackOf, buildingFace } from '../js/goods.js';
import { buildCard } from '../js/cellbuild.js';

// замен в рецептах сейчас нет, здесь она выдуманная
const hut = { code: 'barn1', in: {}, labour: 600, jobs: [{ job: 'carpentry', n: 25, need: { timber: 4000 }, extra: ['linseed', 'wax'] }, { job: 'cladding', n: 25, need: { timber: 7000, nails: 25000 } }, { job: 'joinery', n: 10, need: { timber: 1000, stone: 3000 }, alt: { stone: ['nails'] } }] };
const cat = { supply_bp: 12500, freight: 300, buildings: [hut], resources: [['timber', 600000, 2, 1e6], ['nails', 50000, 1, 1000], ['stone', 50000, 1, 1000]].map(([code, price, bulk, vol]) => ({ code, price, bulk, vol, stores: ['general'] })) };
const eco = (over = {}) => ({ works: { market: [1, 0] }, cash: 1e7, sites: [], land: {}, stocks: { timber: 12000, nails: 25000, stone: 0 }, storages: [{ kind: 'general', cap: 1e10, full: 9e9, goods: [['timber', 12000, 0, 8000], ['nails', 20000, 0, 5000], ['nails', 10000, 5000, 9000]] }], ...over });

test('замена материала (в тесте — гвозди вместо камня), обратно — без следа', () => {
  const j = hut.jobs[2];
  assert.deepEqual(choices(j, 'stone'), ['stone', 'nails']); assert.deepEqual(choices(hut.jobs[1], 'nails'), ['nails']);
  pick(3, 'barn1', 'joinery', 'stone', 'nails');
  assert.deepEqual(swapOf(3, 'barn1'), { joinery: { stone: 'nails' } }); assert.equal(swapOf(4, 'barn1'), null);
  const b = withSwap(hut, swapOf(3, 'barn1'));
  assert.deepEqual(needs(b), { timber: 12000, nails: 28000 }); assert.deepEqual(missing(eco(), b), [['nails', 3]]);
  assert.deepEqual(choices(b.jobs[2], 'nails'), ['stone', 'nails'], 'из окна замены видно, что было');
  assert.deepEqual(needs(hut).stone, 3000, 'каталог не меняется');
  pick(3, 'barn1', 'joinery', 'stone', 'stone'); assert.equal(swapOf(3, 'barn1'), null);
});

test('ряд гексов: работы по порядку, нехватка отмечена, необязательный материал — пустой гекс', () => {
  const html = goodsRow({ eco: eco(), b: hut, face: '<svg></svg>', quality: 5825 });
  assert.deepEqual([...html.matchAll(/data-good="(\w+)" data-job="(\w+)"/g)].map((m) => `${m[2]} ${m[1]}`), ['carpentry timber', 'cladding timber', 'cladding nails', 'joinery timber', 'joinery stone']);
  assert.equal(html.match(/gx-lack/g).length, 1); assert.equal(html.match(/gx-more/g).length, 1); assert.match(html, /data-extra="linseed wax"/); assert.match(html, /58 %/); assert.match(html, /enc-img\/icon\/r243/, 'в конце — картинка амбара');
  for (const code of ['market', 'hut1', 'hut6', 'yard', 'barn4', 'square']) assert.ok(fs.existsSync(buildingFace(code).match(/src="\/([^"]+)"/)[1]), code);
  for (const [, f] of html.matchAll(/src="\/([^"]+)"/g)) assert.ok(fs.existsSync(f), f);
  assert.equal(stockQuality(eco(), 'nails'), (20000 * 5000 + 5000 * 9000) / 25000); assert.equal(stockQuality(eco(), 'stone'), null);
});

test('специалист: нехватка навыка до 30 портит качество, больше — постройку не начать', () => {
  const unit = { energy: 10000, tools: [10000], skills: { carpentry: 50, cladding: 50, joinery: 50 } }, big = (n) => ({ ...hut, jobs: [{ job: 'cladding', n, need: { nails: 1000 } }] });
  const card = (n) => buildCard(cat, eco({ unit }), big(n), { id: 3, face: '<svg></svg>', attrs: 'data-bld="build"', supply: '' });
  assert.ok(card(80).includes('▶</button>') && !card(80).includes('data-expert'));
  assert.ok(!card(81).includes('▶</button>') && card(81).includes('data-expert="81 50" data-job="cladding"') && card(81).includes(DICT.en['goods.expert.no']));
  assert.ok(!buildCard(cat, eco(), big(99), { id: 3 }).includes('data-expert'), 'о лорде ничего не известно');
});

test('карточка: ▶, когда всё есть; цена недостающего, когда есть купец', () => {
  const card = (e) => buildCard(cat, e, hut, { id: 3, attrs: 'data-bld="build"', supply: 'data-bld="supply"' });
  const full = card(eco({ stocks: { timber: 12000, nails: 25000, stone: 3000 } }));
  assert.match(full, /data-bld="build"[^>]*>▶/); assert.match(full, /data-from-now="36000"/); assert.ok(!full.includes('data-bld="supply"'));
  assert.match(card(eco()), /data-bld="supply" data-to="187500"/); assert.ok(!card(eco()).includes('▶</button>'));
  assert.match(card(eco({ works: {} })), /▶<\/button>/);
});

test('предложения: соотношение, цена, качество, путь; цена с доставкой', () => {
  const other = [{ id: 7, price: 70000, quality: 9000, units: 6, road: 100, way: 20, seller: 'A' }, { id: 8, price: 20000, quality: 2000, units: 9, road: 0, way: 0 }, { id: 9, price: 1000, quality: 10000, units: 9, road: null }];
  const list = offers(cat, eco(), 'stone', other), best = (r) => bestOffer(list, r).id;
  assert.equal(list.length, 3, 'куда нет дороги, оттуда не купить');
  assert.deepEqual([best('value'), best('price'), best('quality'), best('route')], [8, 8, 7, 8]);
  const far = list.find((o) => o.id === 7);
  assert.equal(offerCost(far, 4), 400000); assert.equal(far.sec, 360); assert.equal(offerMost(cat, eco(), 'stone', far), 6);
  assert.equal(offerCost(list[0], 3), 187500, 'купец — цена × 1,25');
  assert.deepEqual(offers(cat, eco({ works: {} }), 'stone'), [], 'без рыночной площади купца нет');
  assert.equal(roomFor(cat, eco(), 'timber'), 1); assert.equal(offerMost(cat, eco(), 'timber', offers(cat, eco(), 'timber')[0]), 1, 'больше не влезет');
  assert.equal(offerMost(cat, eco({ cash: 130000 }), 'stone', list[0]), 2, 'на большее нет денег');
  assert.deepEqual(lackOf(eco(), hut, 'stone'), { lack: 3, need: 3000 });
});

test('подписи на трёх языках', () => {
  const keys = Object.keys(GOODS_STRINGS.en).sort();
  for (const lang of ['uk', 'ru']) assert.deepEqual(Object.keys(GOODS_STRINGS[lang]).sort(), keys);
  assert.equal(DICT.ru['goods.linseed'], 'льняное масло');
});
