// Уведомление об обновлении (js/update.js) и сверка версии при открытии сайта (sw.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { isNewer, mainUrlFor } from '../js/update.js';
import { DICT } from '../js/i18n.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('новая версия — только когда оба номера известны и разные', () => {
  assert.equal(isNewer('a1', 'b2'), true);
  assert.equal(isNewer('a1', 'a1'), false);
  assert.equal(isNewer('dev', 'b2'), false);
  for (const s of ['dev', '', undefined, null]) assert.equal(isNewer('a1', s), false);
  assert.equal(JSON.parse(read('version.json')).build, 'dev', 'в репозитории номер выкладки не ставится');
});

test('отдельные выкладки Vercel ведут на ту же страницу основной игры', () => {
  const at = (hostname) => mainUrlFor({ hostname, pathname: '/map/02900E01193N', search: '?a=1' });
  assert.equal(at('world-of-rulers.vercel.app'), null);
  assert.equal(at('localhost'), null);
  assert.equal(at('world-of-rulers-abc-ves9.vercel.app'), 'https://world-of-rulers.vercel.app/map/02900E01193N?a=1');
});

test('подписи есть на всех языках', () => {
  const keys = Object.keys(DICT.en).filter((k) => k.startsWith('upd.'));
  assert.ok(keys.length >= 8);
  for (const code of ['uk', 'ru']) for (const k of keys) assert.ok(DICT[code][k], `${code} ${k}`);
});

/** Воркер выкладки «old» с кешем страницы; server — что отвечает /version.json. */
async function openLink(server) {
  const on = {}, store = new Map([['/index.html', 'старая']]);
  const key = (r) => (typeof r === 'string' ? r : r.url);
  const res = (body) => ({ ok: true, status: 200, type: 'basic', body, clone: () => res(body), json: async () => JSON.parse(body) });
  const ctx = {
    self: { addEventListener: (n, f) => { on[n] = f; }, location: { origin: 'https://x' } },
    caches: { open: async () => ({ match: async (r) => store.has(key(r)) && res(store.get(key(r))), put: async (r, v) => { store.set(key(r), v.body); } }), delete: async () => store.clear() },
    fetch: async (r) => { if (key(r) === '/version.json') return server(res); return res('новая'); },
    Request: class { constructor(url) { this.url = url; } }, URL, AbortSignal,
  };
  vm.runInNewContext(read('sw.js').replace("VERSION = 'dev'", "VERSION = 'old'"), ctx);
  let answer;
  on.fetch({ request: { url: 'https://x/', method: 'GET', mode: 'navigate', headers: new Map() }, respondWith: (p) => { answer = p; } });
  return (await answer).body;
}

test('ссылка открывает новую выкладку, даже если на устройстве лежит старая', async () => {
  assert.equal(await openLink((res) => res('{"build":"new"}')), 'новая');
  assert.equal(await openLink((res) => res('{"build":"old"}')), 'старая');
  assert.equal(await openLink(() => { throw new Error('нет сети'); }), 'старая');
});
