import test from 'node:test';
import assert from 'node:assert/strict';
import { RATINGS, ratingFromHash } from '../js/ratingstrings.js';
import { DICT, LANGS } from '../js/i18n.js';
import { createAccount, AccountError } from '../js/account.js';

test('рейтинги: семь по порядку, открывается первый с данными', () => {
  assert.deepEqual(RATINGS.map((r) => r.key), ['wealth', 'strength', 'population', 'age', 'kills', 'losses', 'vassals']);
  assert.equal(ratingFromHash('').key, 'age');
  assert.equal(ratingFromHash('#kills').key, 'kills');
  assert.equal(ratingFromHash('#<b>').key, 'age');
});

test('рейтинги: подписи и формы дней на всех языках', () => {
  for (const { code, locale } of LANGS) {
    for (const { key } of RATINGS) for (const k of [key, `${key}.d`]) assert.ok(DICT[code][`rating.${k}`], `${code} rating.${k}`);
    for (const k of ['tabs', 'place', 'lord', 'you', 'loading', 'error']) assert.ok(DICT[code][`rating.${k}`], `${code} rating.${k}`);
    const forms = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
    for (const f of forms) assert.ok(DICT[code]['rating.days'][f].includes('{n}'), `${code} ${f}`);
  }
});

const storage = (session) => { const m = new Map(session ? [['wor.session', JSON.stringify(session)]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const reply = (status, body) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const live = { access_token: 'tok', refresh_token: 'r', expires_at: Date.now() + 3600e3, user: null };

test('«Старость»: гость читает без токена, вошедший — со своим', async () => {
  const seen = [];
  const fetch = async (url, o) => { seen.push([url, o.headers.Authorization]); return reply(200, [{ place: 1 }]); };
  const opts = { url: 'https://s', key: 'k', fetch };
  assert.deepEqual(await createAccount({ ...opts, storage: storage() }).ratingAge(), [{ place: 1 }]);
  await createAccount({ ...opts, storage: storage(live) }).ratingAge();
  assert.deepEqual(seen, [['https://s/rest/v1/rpc/rating_age', undefined], ['https://s/rest/v1/rpc/rating_age', 'Bearer tok']]);
});

test('«Старость»: с умершей сессией рейтинг читается как гостем, ошибка сервера видна', async () => {
  const dead = async (url, o) => (o.headers.Authorization ? reply(401, {}) : reply(200, []));
  assert.deepEqual(await createAccount({ url: 'https://s', key: 'k', fetch: dead, storage: storage(live) }).ratingAge(), []);
  const down = async () => reply(404, {});
  await assert.rejects(createAccount({ url: 'https://s', key: 'k', fetch: down, storage: storage() }).ratingAge(), (e) => e instanceof AccountError && e.code === 'server');
});
