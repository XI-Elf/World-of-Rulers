import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, screenFromPath, dayParts } from '../js/startstrings.js';
import { EMPTY_LOBBY, loadLobby, validTopic } from '../js/lobby.js';
import { login, register, forgot, checkRegistration } from '../js/auth.js';
import { readFileSync } from 'node:fs';

test('every start-page string exists in EN, UK and RU', () => {
  const keys = Object.keys(STRINGS.en);
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(STRINGS[l]).sort(), [...keys].sort(), l);
  for (const l of ['en', 'uk', 'ru']) for (const k of keys) assert.ok(STRINGS[l][k].trim(), `${l} ${k}`);
});

test('every data-i18n key of index.html has a translation', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const used = [...html.matchAll(/data-i18n(?:-title|-aria-label|-placeholder|-html)?="([^"]+)"/g)].map((m) => m[1]);
  for (const k of used.filter((k) => k.startsWith('start.'))) assert.ok(k in STRINGS.en, k);
});

test('screens by address', () => {
  assert.equal(screenFromPath('/'), 'login');
  assert.equal(screenFromPath('/register'), 'register');
  assert.equal(screenFromPath('/register/'), 'register');
  assert.equal(screenFromPath('/forgot'), 'forgot');
  assert.equal(screenFromPath('/index.html'), 'login');
});

test('day card: weekday and month in the page language', () => {
  const d = new Date(2026, 11, 22);
  assert.deepEqual([dayParts(d, 'ru-RU').weekday, dayParts(d, 'ru-RU').month, dayParts(d, 'ru-RU').day], ['Вторник', 'декабря', 22]);
  assert.equal(dayParts(d, 'uk-UA').weekday, 'Вівторок');
  assert.equal(dayParts(d, 'en-US').weekday, 'Tuesday');
});

test('no invented players: counts are zero and the topic list is empty', async () => {
  const l = await loadLobby();
  assert.equal(l, EMPTY_LOBBY);
  assert.equal(l.players, 0); assert.equal(l.online, 0); assert.equal(l.topics.length, 0);
});

test('a topic must have a character or organization as its author', () => {
  const ok = { title: 'T', href: '/x', author: { name: 'A', href: '/c/a', kind: 'character' } };
  assert.ok(validTopic(ok));
  assert.ok(validTopic({ ...ok, author: { ...ok.author, kind: 'organization' } }));
  assert.ok(!validTopic({ ...ok, author: { ...ok.author, kind: 'player' } }));
  assert.ok(!validTopic({ ...ok, href: undefined }));
});

test('without an account server nothing is sent', async () => {
  globalThis.fetch = () => { throw new Error('must not be called'); };
  for (const r of [await login({ login: 'a', password: 'b' }), await register({ name: 'a', email: 'a@b.c', password: '12345678', character: {} }), await forgot({ email: 'a@b.c' })]) {
    assert.deepEqual(r, { ok: false, error: 'not-ready' });
  }
});

test('registration check: password length and match', () => {
  assert.equal(checkRegistration({ password: 'short', password2: 'short' }), 'start.err.passShort');
  assert.equal(checkRegistration({ password: '12345678', password2: '12345679' }), 'start.err.passMatch');
  assert.equal(checkRegistration({ password: '12345678', password2: '12345678' }), null);
});
