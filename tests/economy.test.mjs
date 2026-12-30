// Хозяйство поселений (клиент): числа, прогнозы, повтор команды, тексты. Правила сервера — supabase/tests/economy_test.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, parseWhole, foodDays, freeLand, buildBlock, shortages, moodParts, newcomers, merchantPays, command, loadEconomy, economyError } from '../js/economy.js';
import { STRINGS } from '../js/economystrings.js';
import { createAccount, AccountError } from '../js/account.js';
import { migration } from './sqlfile.mjs';

const cat = {
  purse: 60e6,
  resources: [{ code: 'wheat', price: 250000 }, { code: 'flour', price: 350000 }, { code: 'bread', price: 400000, food: true }, { code: 'timber', price: 600000 }, { code: 'stone', price: 800000 }],
  buildings: [{ code: 'field', land: 'arable', cells: 40, workers: 3, in: {}, jobs: [{ job: 'carpentry', n: 1, need: { timber: 10000 } }] }, { code: 'mill', land: null, cells: 0, workers: 2, in: { wheat: 100000 }, jobs: [{ job: 'masonry', n: 1, need: { timber: 60000, stone: 40000 } }] }],
};
const eco = (over = {}) => ({ persons: 100000, ration_bp: 10000, purse: 60e6, land: { arable: 130 }, works: { field: [2, 6], mill: [1, 1] }, sites: [], stocks: { wheat: 100000, bread: 500000, timber: 15000 }, ...over });

test('цена и количество из поля ввода', () => {
  assert.equal(parsePrice('0,35'), 350000);
  assert.equal(parsePrice(' 2.5 '), 2500000);
  for (const bad of ['', '0', '-1', '1e3', '1.2345', '1001', 'x']) assert.equal(parsePrice(bad), null, bad);
  assert.equal(parseWhole('10', 1, 100), 10);
  for (const bad of ['', '0', '1.5', '101', '-3']) assert.equal(parseWhole(bad, 1, 100), null, bad);
});

test('еда, земля и нехватка', () => {
  assert.equal(foodDays(cat, eco()), 5);
  assert.equal(freeLand(cat, eco(), 'arable'), 50);
  assert.equal(freeLand(cat, eco({ sites: [{ type: 'field' }] }), 'arable'), 10);
  assert.equal(buildBlock(cat, eco(), cat.buildings[0]), null);
  assert.equal(buildBlock(cat, eco({ sites: [{ type: 'field' }] }), cat.buildings[0]), 'no_land');
  assert.equal(buildBlock(cat, eco(), cat.buildings[1]), 'no_goods');
  assert.deepEqual(shortages(cat, eco()), [{ code: 'food', days: 5 }, { code: 'wheat', days: 2 }], 'у мельницы половина работников: 50 зерна в день');
});

test('благополучие: слагаемые и условия прихода поселенцев те же, что в economy.sync', () => {
  const last = { people: 500, eaten: 100000, wages: 45e6, tax: 4.5e6 }, base = { persons: 100500, housing: 120, mood: 900000, ration_bp: 10000, stocks: { bread: 2000000 }, last };
  assert.deepEqual(moodParts(base), { food: 50, house: 20, wage: 15, order: 15, goal: 100 });
  const poor = moodParts({ ...base, housing: 50, last: { ...last, eaten: 50000, wages: 20e6, tax: 0 } });
  assert.deepEqual(poor, { food: 25, house: 10, wage: 7.5, order: 15, goal: 57.5 });
  assert.equal(moodParts({ ...base, last: { ...last, eaten: 125000 } }).food, 62.5);
  assert.equal(moodParts({ ...base, last: null }), null);
  assert.equal(newcomers(cat, base).come, 502.5, 'на полпути от 80 до 100 % — полпроцента в день');
  assert.equal(newcomers(cat, { ...base, mood: 1000000, persons: 119900 }).come, 100, 'не больше свободных мест');
  for (const [key, over] of [['mood', { mood: 800000 }], ['house', { housing: 100 }], ['food', { stocks: { bread: 900000 } }]]) {
    const c = newcomers(cat, { ...base, ...over });
    assert.equal(c[key], false); assert.equal(c.come, 0);
  }
});


test('купец: полный кошелёк — цена почти целиком, большую партию не купит', () => {
  const one = merchantPays(cat, eco(), 'timber', 1);
  assert.ok(one > 590000 && one <= 600000, String(one));
  assert.equal(merchantPays(cat, eco(), 'timber', 100000), null);
  const a = merchantPays(cat, eco(), 'timber', 50), left = eco({ purse: 60e6 - a });
  assert.ok(Math.abs(a + merchantPays(cat, left, 'timber', 50) - merchantPays(cat, eco(), 'timber', 100)) <= 2, 'по частям — столько же');
});

test('обрыв связи: команда повторяется с тем же номером, другие ошибки — нет', async () => {
  const keys = [];
  const api = { act: async (id, action, args, key) => { keys.push(key); if (keys.length === 1) throw new AccountError('offline'); return { open: true }; } };
  assert.deepEqual(await command(api, 1, 'tax', { n: 1 }), { open: true });
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  let calls = 0;
  await assert.rejects(command({ act: async () => { calls++; throw new AccountError('eco_no_money'); } }, 1, 'tax'), { code: 'eco_no_money' });
  assert.equal(calls, 1);
});

test('хозяйство открывается один раз, при первом заходе', async () => {
  let open = false, opened = 0;
  const api = { get: async () => ({ open }), open: async () => { opened++; open = true; } };
  assert.deepEqual(await loadEconomy(api, 1), { open: true });
  await loadEconomy(api, 1);
  assert.equal(opened, 1);
});

test('запросы и ошибки сервера', async () => {
  const asked = [];
  const storage = { getItem: () => JSON.stringify({ access_token: 't', refresh_token: 'r', expires_at: Date.now() + 1e9 }), setItem() {}, removeItem() {} };
  const a = createAccount({ url: 'https://x', key: 'k', storage, fetch: async (url, o) => { asked.push([url, JSON.parse(o.body)]); return { ok: false, status: 400, text: async () => (url.includes('/functions/') ? '{"code":"sea"}' : '{"message":"economy: no_land"}') }; } });
  await assert.rejects(a.economy.act(3, 'build', { type: 'field' }, 'u'), { code: 'eco_no_land' });
  await assert.rejects(a.economy.road(1, 2, '012'), { code: 'eco_sea' });
  assert.deepEqual(asked, [['https://x/rest/v1/rpc/economy_do', { p_id: 3, p_action: 'build', p_args: { type: 'field' }, p_command: 'u' }], ['https://x/functions/v1/economy', { road: [1, 2], dirs: '012' }]]);
});

test('тексты: три языка, все ошибки, постройки и товары сервера названы', () => {
  const sql = ['0015_economy', '0016_places'].map(migration).join('\n'), keys = Object.keys(STRINGS.en).sort();
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(STRINGS[l]).sort(), keys, l);
  for (const m of sql.matchAll(/economy\.fail\('(\w+)'\)/g)) assert.ok(STRINGS.en[`eco.err.${m[1]}`], m[1]);
  const part = (a, b) => sql.slice(sql.indexOf(a), sql.indexOf(b, sql.indexOf(a)));
  for (const m of part('insert into economy.resources(', ';').matchAll(/\(\d+, '(\w+)'/g)) assert.ok(STRINGS.en[`eco.r.${m[1]}`], m[1]);
  assert.ok(STRINGS.en['eco.b.market']);
  // из построек остаётся только рыночная площадь (миграция only_squares, автор, 30.12.2026); угодья названы все
  for (const m of part('insert into economy.building_types(', ';').matchAll(/\('(\w+)',\s+\d+, (?:'(\w+)')?/g)) { assert.ok(!STRINGS.en[`eco.b.${m[1]}`], m[1]); if (m[2]) assert.ok(STRINGS.en[`eco.land.${m[2]}`], m[2]); }
  assert.equal(economyError('offline'), null);
  assert.equal(economyError('eco_whatever'), STRINGS.en['eco.err.other']);
  for (const l of ['uk', 'ru']) assert.ok(!/(^|[^а-яіїє])(ты|тебе|твой|твій|клетк|клітин)/i.test(JSON.stringify(STRINGS[l])), 'на «вы», «гекс»');
});
