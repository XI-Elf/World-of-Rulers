// Условия строительства по альманаху: файл местности собран из нынешней карты, условия базы — те же, что в справочнике автора,
// вкладка «Строительство» называет причину и здания, которых ещё нет (js/almanac.js, миграция almanac_places).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { siteBytes, almanacLand, landFits } from '../js/almanacland.js';
import { makeSites, siteCells } from '../supabase/functions/_shared/landuse.js';
import { almanacFits, besideRoad, whyHtml, moreHtml } from '../js/almanac.js';
import { ALMANAC_STRINGS } from '../js/almanacstrings.js';
import { DICT, setLang } from '../js/i18n.js';

const file = (f) => readFileSync(new URL(`../${f}`, import.meta.url)), json = (f) => JSON.parse(file(f));
const rules = json('tools/enc50/sites.json'), book = json('enc/sites/en.json');
const sql = file(`supabase/migrations/${readdirSync(new URL('../supabase/migrations/', import.meta.url)).find((f) => f.endsWith('_almanac_places.sql'))}`).toString();
setLang('en');

test('sites.bin.gz собран из нынешней карты (иначе: node tools/build_sites.mjs)', () => {
  const meta = json('data/sites.json'), made = siteBytes(json('data/surface.geojson'), meta.w, meta.h), bytes = gunzipSync(file('data/sites.bin.gz'));
  assert.deepEqual(made.kinds, meta.kinds); assert.ok(Buffer.from(made.bytes).equals(bytes));
  const s = makeSites(new Uint8Array(bytes), meta.w, meta.h, meta), i = bytes.findIndex((v) => v === 16), y = Math.floor(i / meta.w), x = i % meta.w;
  assert.equal(s.at(x, y), 16); assert.equal(s.at(-1, 0), 0);
  assert.equal(siteCells(s, [[y, x, x, 0]])[0][2], '10');
});

test('местность: у воды — берег, залежь называется вместе с поверхностью, вода не годится', () => {
  assert.deepEqual(almanacLand({ surface: 'basalt', resources: ['basalt', 'iron'] }), ['basalt', 'iron']);
  assert.deepEqual(almanacLand({ surface: 'plain', shore: 'bank' }), ['bank']);
  assert.deepEqual(almanacLand({ surface: 'plain', water: 'river' }), []);
  const barn = rules.r243.land;
  assert.ok(landFits(barn, ['plain']) && landFits(barn, ['basalt', 'iron']) && !landFits(barn, ['basalt']) && !landFits(barn, ['marsh']) && !landFits(barn, ['bank']));
});

test('база проверяет условия справочника: местность и расстояние у площади, рынка, склада и амбара', () => {
  const land = (where) => new RegExp(`set terrain = '\\{([^}]*)\\}' where code ${where}`).exec(sql)[1].split(',');
  for (const [where, code] of [["= 'square'", 'r580'], ["= 'market'", 'r628'], ["= 'yard'", 'r545'], ["like 'barn%'", 'r243']]) assert.deepEqual(land(where), rules[code].land, where);
  assert.equal(rules.r243.apart, 4); assert.equal(rules.r545.apart, 0); assert.equal(rules.r580.apart, 2);
  assert.match(sql, new RegExp(`base = 'square', apart = ${rules.r628.apart} where code = 'market'`));
  assert.equal(rules.r628.base, 'square');
});

const cat = { buildings: [{ code: 'market', base: 'square', apart: 16 }, { code: 'hut1' }, { code: 'hut2', base: 'hut1' }, { code: 'barn1', apart: 4 }, { code: 'square', apart: 2 }] };
test('причины: местность словами, расстояние, площадь под рынок; стадии не перечисляются', () => {
  const html = whyHtml(cat, { terrain: ['marsh'], why: { market: 'base', hut2: 'base', barn1: 'terrain', square: 'near' } }, book, (c) => c);
  assert.match(html, /barn1<\/b>: the terrain does not suit: marsh/); assert.match(html, /square<\/b>: another one is nearer than 2 yin/); assert.match(html, /market<\/b>: is built on a square/); assert.ok(!html.includes('hut2'));
  assert.equal(whyHtml(cat, { why: {} }, book, String), ''); assert.equal(whyHtml(cat, {}, null, String), '');
});

test('здания альманаха, которых ещё нет: по местности и основанию; дорога — площадь на соседнем гексе', () => {
  const names = (kinds, on) => almanacFits(book, kinds, on).map((b) => b.t);
  // все постройки альманаха со стадиями уже в игре (docs/almanac-buildings.md): в списке только те, у которых в альманахе нет работ
  assert.ok(!names(['iron'], null).includes('Mine') && !names(['plain'], null).includes('Crossing') && !names(['plain'], null).includes('Barn') && !names(['plain'], null).includes('Street'), 'in the game');
  // Башни закона и администратора убраны из игры (автор, 02.01.2027), остальные постройки альманаха в игре: не в игре нет ни одной
  assert.ok(names(['plain'], null).length === 0 && names(['plain'], 'hut').length === 0 && !names(['plain'], null).includes('Tower of Law'), 'all in the game');
  const at = { on: null, centre: { x: 50, y: 50 }, x: 51, y: 50 };
  assert.ok(besideRoad({ places: [] }, at.centre, 51, 50) && !besideRoad({ places: [] }, at.centre, 52, 50) && besideRoad({ places: [[53, 50, 'square', null]] }, at.centre, 52, 50) && !besideRoad({ places: [[53, 50, 'square', 7]] }, at.centre, 52, 50));
  const near = moreHtml({ terrain: ['plain'], places: [] }, book, at), far = moreHtml({ terrain: ['plain'], places: [] }, book, { ...at, x: 60 });
  assert.ok(near === '' && far === '' && !far.includes(DICT.en['alm.road']), 'nothing left outside the game'); assert.ok(!far.includes('Tower of Law') && !far.includes('the almanac has no recipe')); assert.ok(!far.includes('>Street<') && !far.includes('>Crossing<'));
  assert.equal(moreHtml({ terrain: null }, book, at), ''); assert.equal(moreHtml({ terrain: ['plain'] }, null, at), '');
});

test('тексты и переводы есть на трёх языках', () => {
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(ALMANAC_STRINGS[l]), Object.keys(ALMANAC_STRINGS.en));
  for (const l of ['en', 'uk', 'ru']) for (const k of ['eco.b.square', 'eco.square.gives']) assert.ok(DICT[l][k] || l, k);
  const ru = json('enc/sites/ru.json').list, left = book.list.filter((b) => [b.t, ...(b.asks ?? []), ...(b.lacks ?? [])].some((v) => /[а-яё]/i.test(v)));
  assert.equal(ru.length, book.list.length); assert.deepEqual(left, []);
});
