import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, screenFromPath, dayParts, nextPath } from '../js/startstrings.js';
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

test('no invented players: counts come from the server, zeros without it, the topic list is empty', async () => {
  const down = await loadLobby({ stats: async () => { throw new Error('offline'); } });
  assert.equal(down, EMPTY_LOBBY);
  const l = await loadLobby({ stats: async () => ({ players: 7, online: 2 }) });
  assert.equal(l.players, 7); assert.equal(l.online, 2); assert.equal(l.topics.length, 0);
});

test('a topic must have a character or organization as its author', () => {
  const ok = { title: 'T', href: '/x', author: { name: 'A', href: '/c/a', kind: 'character' } };
  assert.ok(validTopic(ok));
  assert.ok(validTopic({ ...ok, author: { ...ok.author, kind: 'organization' } }));
  assert.ok(!validTopic({ ...ok, author: { ...ok.author, kind: 'player' } }));
  assert.ok(!validTopic({ ...ok, href: undefined }));
});

test('the screens talk to the account server: fields, errors as text keys, password letter', async () => {
  const sent = [];
  globalThis.location = { origin: 'https://site.test' };
  globalThis.fetch = async (url, init) => {
    const path = new URL(url).pathname;
    sent.push({ path, body: init.body ? JSON.parse(init.body) : null });
    const reply = path.endsWith('/signin') ? [400, { code: 'bad_login' }] : path.endsWith('/signup') ? [400, { code: 'name_taken' }] : [200, {}];
    return { ok: reply[0] < 300, status: reply[0], text: async () => JSON.stringify(reply[1]) };
  };
  assert.deepEqual(await login({ login: 'a@b.cd', password: 'b' }), { ok: false, error: 'bad_login', message: 'acc.err.bad_login' });
  assert.deepEqual(sent[0], { path: '/functions/v1/signin', body: { login: 'a@b.cd', password: 'b' } });
  const character = { name: 'Ann', house: 'Oak', sex: 'f' };
  assert.deepEqual(await register({ email: 'a@b.cd', password: '12345678', character, terms: '1.0' }), { ok: false, error: 'name_taken', message: 'acc.err.name_taken' });
  assert.deepEqual(sent[1].body, { email: 'a@b.cd', password: '12345678', character, captcha: '', website: '', terms: '1.0' });
  assert.deepEqual(await forgot({ email: 'a@b.cd' }), { ok: true, message: 'acc.reset.sent' });
  assert.equal(sent[2].path, '/auth/v1/recover');
});

test('registration check: password length and match', () => {
  assert.equal(checkRegistration({ password: 'short', password2: 'short' }), 'start.err.passShort');
  assert.equal(checkRegistration({ password: '12345678', password2: '12345679' }), 'start.err.passMatch');
  assert.equal(checkRegistration({ password: '12345678', password2: '12345678' }), null);
});

test('a password letter link: recovery opens the new-password screen, an expired link is reported, the token is taken', async () => {
  const { readEmailLink, signedIn } = await import('../js/auth.js');
  assert.equal(readEmailLink(''), null);
  assert.equal(readEmailLink('#error=access_denied&error_code=otp_expired'), 'bad-link');
  assert.equal(readEmailLink('#access_token=t1&refresh_token=r1&expires_in=3600&type=recovery'), 'recovery');
  assert.equal(signedIn(), true);
});

test('the new password, the signed-in screen and the busy button are on the page in three languages', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['screen-newpass', 'screen-me', 'me-h', 'me-titles', 'me-name']) assert.ok(html.includes(`id="${id}"`), id);
  const { ACCOUNT_STRINGS } = await import('../js/accountstrings.js');
  for (const lang of ['en', 'uk', 'ru']) for (const k of ['acc.newpass.h', 'acc.newpass.btn', 'acc.newpass.done', 'acc.link.bad', 'acc.me.h', 'acc.me.as', 'acc.me.play', 'acc.me.out'])
    assert.ok(ACCOUNT_STRINGS[lang][k], `${lang} ${k}`);
  const { STRINGS } = await import('../js/startstrings.js');
  for (const lang of ['en', 'uk', 'ru']) for (const k of ['start.me.of', 'start.me.head']) assert.ok(STRINGS[lang][k], `${lang} ${k}`);
  const js = fs.readFileSync(new URL('../js/start.js', import.meta.url), 'utf8');
  assert.match(js, /form\.dataset\.busy/);
  assert.match(js, /btn\.disabled = true/);
});

test('registration asks for no player name; sign-in asks for email', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('name="name"'), 'no player name field');
  assert.match(html, /name="login" type="email"/);
});

test('карта и клетки только для вошедших: гостя отправляет на вход, адрес возврата — только карта', () => {
  assert.equal(nextPath('?next=%2Fmap%2F02900E01000N'), '/map/02900E01000N');
  assert.equal(nextPath('?next=' + encodeURIComponent('/map?at=02900E01000N')), '/map?at=02900E01000N');
  for (const ok of ['/map?speed', '/map?speed=', '/map?debug']) assert.equal(nextPath('?next=' + encodeURIComponent(ok)), ok); // замер скорости (js/speedtest.js)
  for (const bad of ['', '?next=', '?next=https://evil.test', '?next=//evil.test/map', '?next=/map/../x', '?next=/map/%0a', '?next=javascript:1']) assert.equal(nextPath(bad), '/map', bad);
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  for (const f of ['map.html', 'cell.html']) assert.ok(read(f).indexOf('/js/gate.js') > 0 && read(f).indexOf('/js/gate.js') < read(f).indexOf('type="module"'), f);
  for (const f of ['index.html', 'encyclopedia.html', 'section.html']) assert.ok(!read(f).includes('/js/gate.js'), f);
  const run = (stored) => { let to = null; new Function('localStorage', 'location', read('js/gate.js'))({ getItem: () => stored }, { pathname: '/map', search: '?at=1', replace: (u) => { to = u; } }); return to; };
  assert.equal(run(null), '/?next=%2Fmap%3Fat%3D1');
  assert.equal(run('{broken'), '/?next=%2Fmap%3Fat%3D1');
  assert.equal(run('{"refresh_token":"r"}'), null);
});

test('player counts: fresh saved numbers are shown at once, stale or broken ones are not', async () => {
  const { savedCounts, saveCounts, COUNTS_FRESH_MS } = await import('../js/lobby.js');
  const mem = new Map(), s = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(savedCounts(1000, s), null);
  saveCounts({ players: 5, online: 2 }, 1000, s);
  assert.deepEqual(savedCounts(1000 + 60_000, s), { players: 5, online: 2 });
  assert.equal(savedCounts(1000 + COUNTS_FRESH_MS, s), null);
  mem.set('wor.lobbyCounts', '{bad');
  assert.equal(savedCounts(1000, s), null);
  assert.equal(savedCounts(1000, null), null);
});

test('start page does not show 0 players before the server answers', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['players', 'online']) assert.doesNotMatch(html, new RegExp(`id="${id}"[^>]*>0<`));
});

test('signed-in start page (author, 31.12.2026): no left column, no sign-out button, newspaper on the right', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('st-left') && !html.includes('id="sign-out"') && !html.includes('st-links'));
  assert.match(html, /class="st-right st-paper"/);
  assert.ok(!html.includes('st-langs') && !html.includes('st-foot'), 'no language switcher at the bottom (author, 01.01.2027)');
  assert.ok(html.indexOf('id="life"') > html.indexOf('st-paper'), 'world life is in the newspaper');
  const css = fs.readFileSync(new URL('../start.css', import.meta.url), 'utf8');
  assert.match(css, /\.st-form\[hidden\]/, 'the hidden rename form stays hidden');
  const js = fs.readFileSync(new URL('../js/start.js', import.meta.url), 'utf8');
  assert.match(js, /fieldPath\(l\.x, l\.y\)/, 'Enter the game opens the lord\'s own cell');
});
