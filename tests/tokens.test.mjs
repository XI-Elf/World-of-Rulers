// Жетоны и ускорение (docs/tokens.md): цена, блок кнопок, переводы. Сервер — supabase/tests/tokens_test.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT } from '../js/i18n.js';
import { TOKENS_STRINGS } from '../js/tokensstrings.js';
import { rushCost, rushBlock, rushClick, tokensError, wallet } from '../js/tokens.js';
import { migration } from './sqlfile.mjs';

test('минута — жетон, до конца — оставшиеся минуты вверх, хотя бы один', () => {
  assert.equal(rushCost(1), 1);
  assert.equal(rushCost(60), 1);
  assert.equal(rushCost(61), 2);
  assert.equal(rushCost(36000), 600);
  assert.equal(rushCost(36000, 60), 60);
  assert.equal(rushCost(120, 60), 2, 'больше оставшегося не берётся');
});

test('блок кнопок: быстрые шаги меньше остатка, «до конца», нехватка — кнопка выключена', () => {
  const html = rushBlock('site', 7, 36000, { balance: 100 });
  assert.match(html, /data-rush="site" data-ref="7" data-min="10"/);
  assert.match(html, /data-min="60"/);
  assert.match(html, /data-ref="7"(?! data-min)[^>]* disabled/, '600 жетонов не хватает');
  assert.doesNotMatch(rushBlock('march', 3, 300, { balance: 100 }), /data-min="60"/, 'пять минут: шага в час нет');
  assert.equal(rushBlock('site', 7, 36000, { balance: null }), '', 'кошелёк неизвестен');
  assert.equal(rushBlock('site', 7, 0, { balance: 5 }), '', 'уже кончилось');
  assert.match(rushBlock('site', 7, 90, { balance: 0 }), /disabled/);
});

test('переводы на трёх языках, одни и те же ключи', () => {
  const keys = Object.keys(TOKENS_STRINGS.en).sort();
  for (const lang of ['uk', 'ru']) assert.deepEqual(Object.keys(TOKENS_STRINGS[lang]).sort(), keys, lang);
  for (const lang of ['en', 'uk', 'ru']) assert.equal(DICT[lang]['tokens.rush'], TOKENS_STRINGS[lang]['tokens.rush']);
});

test('ошибки сервера — свои подписи', () => {
  for (const c of ['few', 'stands', 'gone', 'old', 'bad_request']) assert.ok(tokensError(`tokens_${c}`), c);
  assert.equal(tokensError('eco_busy'), '');
});

test('нажатие: один номер команды на повтор после обрыва, кошелёк из ответа', async () => {
  const keys = [];
  let first = true;
  const api = { rush: async (kind, ref, min, key) => { keys.push([kind, ref, min, key]); if (first) { first = false; throw Object.assign(new Error(), { code: 'offline' }); } return { balance: 40, spent: 60 }; } };
  const b = { disabled: false, dataset: { rush: 'site', ref: '9', min: '60' } };
  const got = await new Promise((done) => assert.equal(rushClick({ target: { closest: () => b } }, { api, done }), true));
  assert.equal(keys.length, 2);
  assert.equal(keys[0][3], keys[1][3], 'тот же номер: второй раз не спишется');
  assert.deepEqual(keys[0].slice(0, 3), ['site', 9, 60]);
  assert.equal(wallet.balance, 40);
  assert.equal(rushClick({ target: { closest: () => null } }, { api }), false);
});

test('сервер: цена та же, выдача жетонов закрыта для игроков', () => {
  const sql = migration('tokens');
  assert.match(sql, /v_need := greatest\(1, ceil\(v_left \/ 60\)\)/);
  assert.match(sql, /revoke all on function private\.tokens_grant\(uuid, bigint, text\) from public, anon, authenticated/);
  assert.doesNotMatch(sql, /grant execute on function private\.tokens_grant/);
});
