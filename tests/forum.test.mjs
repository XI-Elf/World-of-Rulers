import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FORUM_STRINGS, parseForum, topicPath, pagesOf, bodyParts } from '../js/forumstrings.js';
import { createAccount } from '../js/account.js';
import { nextPath } from '../js/startstrings.js';
import { loadLobby, validTopic } from '../js/lobby.js';

test('форум: каждая подпись есть на трёх языках, все ключи из forum.js существуют', async () => {
  const keys = Object.keys(FORUM_STRINGS.en).sort();
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(FORUM_STRINGS[l]).sort(), keys, l);
  const js = await readFile(new URL('../js/forum.js', import.meta.url), 'utf8');
  for (const [, k] of js.matchAll(/'(forum\.[A-Za-z_.]+)'/g)) assert.ok(k in FORUM_STRINGS.en, k);
});

test('форум: страницы по адресу', () => {
  assert.deepEqual(parseForum('/forum/'), { view: 'home' });
  assert.deepEqual(parseForum('/forum/world', '?p=3'), { view: 'section', section: 'world', page: 3 });
  assert.deepEqual(parseForum('/forum/new/game'), { view: 'new', section: 'game' });
  assert.deepEqual(parseForum('/forum/t/12', '?p=-1'), { view: 'topic', id: 12, page: 1 });
  for (const p of ['/forum/x', '/forum/t/0', '/forum/t/1a', '/forum/new', '/forum/new/x', '/forum/world/1']) assert.equal(parseForum(p).view, 'none', p);
  assert.equal(topicPath(5), '/forum/t/5');
  assert.equal(topicPath(5, 2), '/forum/t/5?p=2');
  assert.deepEqual([0, 30, 31].map(pagesOf), [1, 1, 2]);
});

test('форум: код клетки — ссылка, остальное — текст без потерь', () => {
  const s = 'Встреча у 02900E01000N, потом 02901e01000n.\n<b>x</b>';
  const parts = bodyParts(s);
  assert.equal(parts.map((p) => p.text).join(''), s);
  assert.deepEqual(parts.filter((p) => p.href).map((p) => p.href), ['/map/02900E01000N', '/map/02901E01000N']);
  assert.ok(bodyParts('a02900E01000N 02900E01000N1 https://x.y/02900E01000N').every((p) => !p.href));
});

test('форум: возврат после входа, адреса на vercel', async () => {
  for (const p of ['/forum', '/forum/new/world', '/forum/t/7?p=2']) assert.equal(nextPath(`?next=${encodeURIComponent(p)}`), p);
  for (const p of ['/forum/../x', '//evil.test/forum', '/forum/t/7#x']) assert.equal(nextPath(`?next=${encodeURIComponent(p)}`), '/map');
  const v = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
  for (const s of ['/forum', '/forum/:path*']) assert.ok(v.rewrites.some((r) => r.source === s && r.destination === '/forum.html'), s);
});

test('форум: гость читает без токена, ошибки сервера становятся кодами', async () => {
  const seen = [];
  let reply = [200, []];
  const acc = createAccount({ url: 'https://s.test', key: 'k', storage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: async (url, init) => { seen.push({ url, auth: init.headers.Authorization }); return { ok: reply[0] < 300, status: reply[0], text: async () => JSON.stringify(reply[1]) }; } });
  assert.equal(await acc.forum.topic(1), null);
  assert.deepEqual(seen[0], { url: 'https://s.test/rest/v1/rpc/forum_topic', auth: undefined });
  reply = [400, { message: 'forum: closed' }];
  await assert.rejects(acc.forum.list('world'), { code: 'closed' });
  await assert.rejects(acc.forum.reply(1, 'x'), { code: 'signed_out' });
});

test('начальная страница: темы форума; без форума числа остаются', async () => {
  const stats = async () => ({ players: 3, online: 1 });
  const row = { id: 9, lang: 'ru', title: 'Т', last_post_at: '2026-12-23T00:00:00Z', author: 'Ада' };
  const l = await loadLobby({ stats, forum: { popular: async () => [row] } });
  assert.equal(l.topics[0].href, '/forum/t/9');
  assert.ok(validTopic(l.topics[0]));
  assert.deepEqual(await loadLobby({ stats, forum: { popular: async () => { throw new Error('x'); } } }), { players: 3, online: 1, topics: [] });
});
