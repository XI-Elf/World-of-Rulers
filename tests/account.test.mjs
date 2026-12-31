// Клиент аккаунтов (js/account.js) с подменённым fetch: запросы, сессия, обновление токена, коды ошибок, синхронизация.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccount, syncActions, AccountError } from '../js/account.js';
import { ACCOUNT_STRINGS } from '../js/accountstrings.js';

function server(routes) {
  const calls = [];
  const fetch = async (url, init) => {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ path: u.pathname + u.search, body, headers: init.headers, method: init.method });
    const h = routes[u.pathname + u.search] ?? routes[u.pathname];
    const [status, j] = h ? await h(body, init) : [404, {}];
    return { ok: status < 300, status, text: async () => (j === undefined ? '' : JSON.stringify(j)) };
  };
  return { fetch, calls };
}
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
const tok = (n = 1) => ({ access_token: `a${n}`, refresh_token: `r${n}`, expires_in: 3600, user: { id: 'u1', email: 'p@x.io' } });

test('without a server address every call answers not_configured', async () => {
  const a = createAccount({ url: '', key: '', fetch: async () => { throw new Error('must not fetch'); }, storage: store() });
  assert.equal(a.configured(), false);
  await assert.rejects(a.signIn({ login: 'x', password: 'y' }), (e) => e.code === 'not_configured');
  await assert.rejects(a.stats(), (e) => e.code === 'not_configured');
});

test('sign-up sends the form to the signup function, then signs in through signin', async () => {
  const s = server({
    '/functions/v1/signup': async () => [200, { ok: true }],
    '/functions/v1/signin': async (b) => (b.password === 'secret-123' ? [200, tok()] : [400, { code: 'bad_login' }]),
  });
  const st = store();
  const a = createAccount({ url: 'https://s.test', key: 'pk', fetch: s.fetch, storage: st });
  const ch = { name: 'Ann', house: 'Oak', sex: 'f' };
  await a.signUp({ email: 'p@x.io', password: 'secret-123', name: 'Player', character: ch, terms: '1.0' });
  assert.deepEqual(s.calls[0].body, { email: 'p@x.io', password: 'secret-123', name: 'Player', character: ch, captcha: '', website: '', terms: '1.0' });
  assert.equal(s.calls[0].headers.apikey, 'pk');
  assert.equal(s.calls[0].headers.Authorization, undefined, 'no bearer without a player token');
  assert.deepEqual(s.calls[1].body, { login: 'p@x.io', password: 'secret-123' });
  assert.equal(a.user.id, 'u1');
  assert.ok(JSON.parse(st.getItem('wor.session')).access_token === 'a1', 'session kept for the next visit');
});

test('server error codes come through as AccountError codes with texts in three languages', async () => {
  const s = server({ '/functions/v1/signup': async () => [400, { code: 'name_taken' }], '/functions/v1/signin': async () => [400, { code: 'bad_login' }] });
  const a = createAccount({ url: 'https://s.test', key: 'pk', fetch: s.fetch, storage: store() });
  await assert.rejects(a.signUp({ email: 'p@x.io', password: 'secret-123', name: 'P' }), (e) => e instanceof AccountError && e.code === 'name_taken');
  await assert.rejects(a.signIn({ login: 'Player', password: 'nope' }), (e) => e.code === 'bad_login');
  for (const lang of ['en', 'uk', 'ru']) for (const c of ['name_taken', 'bad_login', 'email_taken', 'rate', 'captcha', 'offline', 'signed_out', 'bad_house'])
    assert.ok(ACCOUNT_STRINGS[lang][`acc.err.${c}`], `${lang} ${c}`);
});

test('a network failure is reported as offline', async () => {
  const a = createAccount({ url: 'https://s.test', key: 'pk', fetch: async () => { throw new TypeError('fail'); }, storage: store() });
  await assert.rejects(a.stats(), (e) => e.code === 'offline');
});

test('player calls carry the token and refresh it a minute before it ends', async () => {
  let t = 1_000_000;
  const s = server({
    '/functions/v1/signin': async () => [200, { ...tok(1), expires_in: 120 }],
    '/auth/v1/token?grant_type=refresh_token': async (b) => (b.refresh_token === 'r1' ? [200, tok(2)] : [400, {}]),
    '/rest/v1/rpc/player_touch': async (_b, init) => [200, [{ name: 'Player', created_at: 'x', auth: init.headers.Authorization }]],
  });
  const a = createAccount({ url: 'https://s.test', key: 'pk', fetch: s.fetch, storage: store(), now: () => t });
  await a.signIn({ login: 'Player', password: 'secret-123' });
  assert.equal((await a.touch()).auth, 'Bearer a1');
  t += 70_000; // 50 s left
  assert.equal((await a.touch()).auth, 'Bearer a2');
  assert.equal(s.calls.filter((c) => c.path.includes('refresh_token')).length, 1);
});

test('a refused refresh signs the player out', async () => {
  let t = 0;
  const s = server({ '/functions/v1/signin': async () => [200, { ...tok(1), expires_in: 30 }], '/auth/v1/token?grant_type=refresh_token': async () => [400, { error: 'invalid_grant' }] });
  const a = createAccount({ url: 'https://s.test', key: 'pk', fetch: s.fetch, storage: store(), now: () => t });
  await a.signIn({ login: 'p', password: 'secret-123' });
  const seen = [];
  a.onChange((x) => seen.push(x));
  await assert.rejects(a.touch(), (e) => e.code === 'signed_out');
  assert.equal(a.session, null);
  assert.deepEqual(seen, [null]);
});

test('stats, password reset and sign-out', async () => {
  const s = server({
    '/rest/v1/rpc/world_stats': async () => [200, [{ players: 12, online: 3 }]],
    '/auth/v1/recover': async () => [200, {}],
    '/functions/v1/signin': async () => [200, tok()],
    '/auth/v1/logout': async () => [204, undefined],
  });
  const a = createAccount({ url: 'https://s.test/', key: 'pk', fetch: s.fetch, storage: store() });
  assert.deepEqual(await a.stats(), { players: 12, online: 3 });
  await a.resetPassword('p@x.io', 'https://site.test/forgot');
  assert.equal(s.calls.at(-1).path, '/auth/v1/recover?redirect_to=https%3A%2F%2Fsite.test%2Fforgot');
  await a.signIn({ login: 'p', password: 'secret-123' });
  await a.signOut();
  assert.equal(a.session, null);
  assert.equal(s.calls.at(-1).headers.Authorization, 'Bearer a1');
});

test('a recovery link signs the player in for the new password', () => {
  const a = createAccount({ url: 'https://s.test', key: 'pk', fetch: async () => ({}), storage: store() });
  assert.equal(a.takeRecoveryFromUrl('#access_token=x&refresh_token=y&expires_in=3600&type=recovery'), true);
  assert.equal(a.session.access_token, 'x');
  assert.equal(a.takeRecoveryFromUrl('#nothing'), false);
});

test('actions of all players arrive in order, from the last seen number, with retries after errors', async () => {
  const log = [1, 2, 3, 4, 5].map((id) => ({ id, player: 'P', kind: 'k', payload: {} }));
  let fail = 1;
  const acc = { async actionsSince(after) { if (fail-- > 0) throw new Error('x'); return log.filter((r) => r.id > after); } };
  const timers = [];
  const got = [];
  const sync = syncActions(acc, (rows) => got.push(...rows.map((r) => r.id)), { hidden: () => false, setTimer: (fn, ms) => { timers.push(ms); return fn; }, clearTimer: () => {} });
  // run the queued steps by hand
  await sync.now(); // first fails
  assert.equal(timers.at(-1), 2000);
  await sync.now();
  assert.deepEqual(got, [1, 2, 3, 4, 5]);
  log.push({ id: 6, player: 'Q', kind: 'k', payload: {} });
  await sync.now();
  assert.deepEqual(got, [1, 2, 3, 4, 5, 6]);
  assert.equal(sync.last, 6);
  sync.stop();
});

test('guests do not see the map: no Map tab, no cell code in search', async () => {
  const { visibleTabs } = await import('../js/navstrings.js');
  assert.ok(!visibleTabs(false).some((x) => x.key === 'map'));
  assert.ok(visibleTabs(true).some((x) => x.key === 'map'));
  const { search } = await import('../js/sitesearch.js');
  assert.equal(search('02900E01000N', 8, false).filter((h) => h.href.startsWith('/map')).length, 0);
  assert.equal(search('02900E01000N', 8, true)[0].href, '/map/02900E01000N');
});

test('Latin-only name errors and the forum sign-in note exist in three languages', async () => {
  const { ACCOUNT_STRINGS } = await import('../js/accountstrings.js');
  const { STRINGS } = await import('../js/startstrings.js');
  for (const lang of ['en', 'uk', 'ru']) {
    for (const k of ['acc.err.bad_char_name', 'acc.err.bad_house']) assert.match(ACCOUNT_STRINGS[lang][k], /A–Z/);
    assert.ok(STRINGS[lang]['start.needLogin.forum'] && STRINGS[lang]['start.needLogin']);
  }
});

test('правила хозяйства спрашиваются раз в 10 минут, после ошибки — сразу снова', async () => {
  let time = 1e12, asked = 0, broken = true;
  const store = { getItem: () => JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: 9e12, user: { id: 'u' } }), setItem() {}, removeItem() {} };
  const acc = createAccount({ url: 'https://s', key: 'k', storage: store, now: () => time, fetch: async () => { asked++; if (broken) throw new Error('offline'); return new Response('{"buildings":[]}'); } });
  await assert.rejects(acc.economy.catalog());
  broken = false;
  await Promise.all([acc.economy.catalog(), acc.economy.catalog()]);
  assert.equal(asked, 2);
  time += 600_001;
  await acc.economy.catalog();
  assert.equal(asked, 3);
});

test('серверную функцию будят простым GET без ключей, не чаще раза в минуту и только для вошедшего', () => {
  let time = 1e12; const asked = [];
  const make = (s) => createAccount({ url: 'https://s', key: 'k', now: () => time, storage: { getItem: () => s, setItem() {}, removeItem() {} }, fetch: async (...a) => { asked.push(a); return new Response('{}'); } });
  make(null).pawns.warm();
  assert.equal(asked.length, 0);
  const acc = make(JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: 9e12, user: { id: 'u' } }));
  acc.pawns.warm(); acc.pawns.warm(); acc.settlements.warm();
  assert.deepEqual(asked, [['https://s/functions/v1/march'], ['https://s/functions/v1/settle']]);
  time += 60_001; acc.pawns.warm();
  assert.equal(asked.length, 3);
});
