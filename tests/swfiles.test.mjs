// Файлы карты между выкладками: отпечатки в sw.js (FILES) и код рельефа (FIELDS_CODE), tools/stamp_build.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, cpSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileHashes, fieldsCode, stampFiles, stamp } from '../tools/stamp_build.mjs';

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const read = (f) => readFileSync(`${root}/${f}`, 'utf8');
const swOf = (text) => {
  const ctx = { self: { addEventListener() {}, location: { origin: 'https://x' } } };
  vm.runInNewContext(`${text}\nthis.out = { FILES, FILES_CACHE, CACHE, fileKey };`, ctx);
  return ctx.out;
};

test('отпечатки: все тяжёлые файлы, по содержимому', () => {
  const files = fileHashes();
  for (const p of ['/data/terrain.bin.gz', '/data/surface.geojson', '/textures/plain.webp']) assert.match(files[p] ?? '', /^[0-9a-f]{12}$/, p);
  assert.ok(!Object.keys(files).some((p) => /\/readme/i.test(p) || /\/\./.test(p)));
  assert.deepEqual(fileHashes(), files, 'одни и те же файлы — те же отпечатки');
});

test('sw.js: в репозитории список пуст, после сборки файл берётся по отпечатку', () => {
  const plain = swOf(read('sw.js'));
  assert.deepEqual({ ...plain.FILES }, {});
  assert.ok(!plain.FILES_CACHE.startsWith('wor-'), 'кеш файлов не должен удаляться с каждой выкладкой');
  const sw = swOf(stampFiles(read('sw.js'), { '/data/terrain.bin.gz': 'abc123' }));
  assert.equal(sw.fileKey(new URL('https://x/data/terrain.bin.gz')), 'https://x/data/terrain.bin.gz?v=abc123');
  assert.equal(sw.fileKey(new URL('https://x/data/terrain.bin.gz?x=1')), null);
  assert.equal(sw.fileKey(new URL('https://x/js/app.js')), null);
  assert.equal(sw.fileKey(new URL('https://x/constructor')), null);
  assert.throws(() => stampFiles('nothing', {}));
});

test('код рельефа: меняется от кода расчёта и данных рельефа, но не от остального', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wor-fields-'));
  for (const d of ['js', 'data']) cpSync(`${root}/${d}`, `${dir}/${d}`, { recursive: true });
  const base = fieldsCode(dir);
  assert.equal(base, fieldsCode(), 'копия = оригинал');
  assert.match(base, /^[0-9a-f]{12}$/);
  appendFileSync(`${dir}/js/app.js`, '\n// другое\n');
  writeFileSync(`${dir}/js/buildinfo.js`, stamp(read('js/buildinfo.js'), 'export const BUILD', 'other'));
  assert.equal(fieldsCode(dir), base, 'карта и номер выкладки не трогают рельеф');
  appendFileSync(`${dir}/js/shore.js`, '\n// правка\n'); // подключается через js/terrain/hexstore.js
  const changed = fieldsCode(dir);
  assert.notEqual(changed, base);
  appendFileSync(`${dir}/data/terrain.json`, ' ');
  assert.notEqual(fieldsCode(dir), changed);
});

test('buildinfo.js: отпечаток кода рельефа ставится как номер выкладки', () => {
  assert.match(read('js/buildinfo.js'), /^export const FIELDS_CODE = 'dev';$/m);
  assert.match(stamp(read('js/buildinfo.js'), 'export const FIELDS_CODE', 'f00'), /FIELDS_CODE = 'f00';/);
  assert.match(read('js/terrain/build.js'), /FIELDS_CODE !== 'dev'/);
});

/**
 * Воркер выкладки с отпечатком FILES[path] = want; сервер по обычному адресу отдаёт body. Возвращает, что получила
 * страница и что легло в кеш файлов (аудит 29.12.2026: файл новой выкладки не должен лечь под ключ старой).
 */
async function keptOnce(want, body) {
  const on = {}, store = new Map(), names = new Set();
  const cache = {
    match: async (k) => (store.has(k) ? new Response(store.get(k)) : undefined),
    put: async (k, r) => { store.set(k, Buffer.from(await r.arrayBuffer()).toString()); },
  };
  const ctx = {
    self: { addEventListener: (n, f) => { on[n] = f; }, location: { origin: 'https://x' } },
    caches: { open: async (n) => { names.add(n); return cache; }, has: async (n) => names.has(n), delete: async (n) => names.delete(n) },
    fetch: async () => Object.defineProperty(new Response(body, { status: 200 }), 'type', { value: 'basic' }),
    crypto: globalThis.crypto, Response, Request, URL, AbortSignal,
  };
  vm.runInNewContext(stampFiles(read('sw.js'), { '/data/trees.bin.gz': want }).replace("VERSION = 'dev'", "VERSION = 'a'"), ctx);
  const req = { url: 'https://x/data/trees.bin.gz', method: 'GET', mode: 'cors', headers: new Map() };
  let answer; const waits = [];
  on.fetch({ request: req, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
  const page = await (await answer).text();
  await Promise.all(waits);
  return { page, kept: Object.fromEntries(store), stale: names.has('wor-stale-a') };
}

test('sw.js: в кеш файлов ложится только файл, совпавший с отпечатком', async () => {
  const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);
  const same = await keptOnce(hash('старый'), 'старый');
  assert.equal(same.page, 'старый');
  assert.deepEqual(same.kept, { [`https://x/data/trees.bin.gz?v=${hash('старый')}`]: 'старый' });
  assert.equal(same.stale, false);
  // выкладка сменилась, а воркер старый: страница получает новый файл, но под старым ключом его нет,
  // и дальше воркер берёт файлы с сервера
  const other = await keptOnce(hash('старый'), 'новый');
  assert.equal(other.page, 'новый');
  assert.deepEqual(other.kept, {});
  assert.equal(other.stale, true);
});

test('отпечатки: код, стили и списки энциклопедии тоже, но не страницы, не номер выкладки и не статьи', () => {
  const files = fileHashes();
  for (const p of ['/js/app.js', '/js/terrain/worker.js', '/style.css', '/enc/ru/meta.json']) assert.match(files[p] ?? '', /^[0-9a-f]{12}$/, p);
  for (const p of ['/js/buildinfo.js', '/sw.js', '/version.json', '/map.html', '/index.html']) assert.equal(files[p], undefined, p);
  assert.ok(!Object.keys(files).some((p) => /^\/enc\/[^/]+\/a\//.test(p)), 'статьи энциклопедии — без отпечатков');
  assert.ok(JSON.stringify(files).length < 40_000, 'список остаётся маленьким: он в sw.js и /version.json');
});

/**
 * Воркер выкладки «a» со списком mine; в кеше файлов уже лежат файлы под их отпечатками. Сервер объявляет выкладку «b»
 * со списком theirs. Открываем страницу (переход) и просим файлы paths. Возвращает, что получила страница и что ходило в сеть.
 */
async function afterDeploy(mine, theirs, kept, server, paths) {
  const on = {}, stores = new Map(), net = [];
  const store = (n) => { if (!stores.has(n)) stores.set(n, new Map()); return stores.get(n); };
  const keyOf = (r) => (typeof r === 'string' ? r : r.url);
  const cacheOf = (n) => ({
    match: async (k) => { const v = store(n).get(new URL(keyOf(k), 'https://x').href); return v == null ? undefined : new Response(v); },
    put: async (k, r) => { store(n).set(new URL(keyOf(k), 'https://x').href, Buffer.from(await r.arrayBuffer()).toString()); },
  });
  for (const [p, body] of Object.entries(kept)) store('worfiles').set(`https://x${p}?v=${mine[p]}`, body);
  const ok = (body) => Object.defineProperty(new Response(body, { status: 200 }), 'type', { value: 'basic' });
  const ctx = {
    self: { addEventListener: (n, f) => { on[n] = f; }, location: { origin: 'https://x' } },
    caches: { open: async (n) => cacheOf(n), has: async (n) => stores.has(n), delete: async (n) => stores.delete(n) },
    fetch: async (r) => {
      const p = new URL(keyOf(r), 'https://x').pathname;
      if (p === '/version.json') return ok(JSON.stringify({ build: 'b', files: theirs }));
      net.push(p);
      return ok(server[p]);
    },
    crypto: globalThis.crypto, Response, URL, AbortSignal,
    Request: class extends Request { constructor(u, o) { super(new URL(u, 'https://x'), o); } }, // в воркере адрес считается от его сайта
  };
  vm.runInNewContext(stampFiles(read('sw.js'), mine).replace("VERSION = 'dev'", "VERSION = 'a'"), ctx);
  const ask = async (url, mode) => {
    let answer; const waits = [];
    on.fetch({ request: { url, method: 'GET', mode, headers: new Map() }, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
    const text = await (await answer).text();
    await Promise.all(waits);
    return text;
  };
  const got = { page: await ask('https://x/map', 'navigate') };
  for (const p of paths) got[p] = await ask(`https://x${p}`, 'cors');
  return { got, net };
}

test('sw.js: после выкладки неизменившиеся файлы — из кеша, изменившиеся — с сервера', async () => {
  const h = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);
  const mine = { '/map.html': h('карта'), '/js/app.js': h('код1'), '/data/trees.bin.gz': h('деревья') };
  const theirs = { '/map.html': h('карта'), '/js/app.js': h('код2'), '/data/trees.bin.gz': h('деревья') };
  const kept = { '/map.html': 'карта', '/js/app.js': 'код1', '/data/trees.bin.gz': 'деревья' };
  const server = { '/map.html': 'карта', '/js/app.js': 'код2', '/data/trees.bin.gz': 'деревья' };
  const { got, net } = await afterDeploy(mine, theirs, kept, server, ['/js/app.js', '/data/trees.bin.gz']);
  assert.deepEqual(got, { page: 'карта', '/js/app.js': 'код2', '/data/trees.bin.gz': 'деревья' }, 'всё — новой выкладки');
  assert.deepEqual(net, ['/js/app.js'], 'с сервера — только изменившийся файл');
});

test('sw.js: первый заход — воркер складывает файлы, загруженные до него, только по отпечаткам', async () => {
  const h = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);
  const on = {}, store = new Map(), net = [];
  const cache = {
    match: async (k) => (store.has(k) ? new Response(store.get(k)) : undefined),
    put: async (k, r) => { store.set(k, Buffer.from(await r.arrayBuffer()).toString()); },
  };
  const server = { '/map.html': 'карта', '/js/app.js': 'код', '/data/trees.bin.gz': 'деревья', '/js/buildinfo.js': 'номер' };
  const ctx = {
    self: { addEventListener: (n, f) => { on[n] = f; }, location: { origin: 'https://x' } },
    caches: { open: async () => cache, has: async () => false, delete: async () => true },
    fetch: async (r) => { const p = new URL(r.url).pathname; net.push(p); return Object.defineProperty(new Response(server[p], { status: 200 }), 'type', { value: 'basic' }); },
    crypto: globalThis.crypto, Response, URL, AbortSignal,
    Request: class extends Request { constructor(u, o) { super(new URL(u, 'https://x'), o); } },
  };
  const files = { '/map.html': h('карта'), '/js/app.js': h('код'), '/data/trees.bin.gz': h('деревья') };
  vm.runInNewContext(stampFiles(read('sw.js'), files).replace("VERSION = 'dev'", "VERSION = 'a'"), ctx);
  const urls = ['https://x/map?debug', 'https://x/js/app.js', 'https://x/js/app.js', 'https://x/data/trees.bin.gz', 'https://x/js/buildinfo.js', 'https://x/js/app.js?x=1', 'https://other/js/app.js'];
  let job;
  on.message({ data: { type: 'keep', urls }, waitUntil: (p) => { job = p; } });
  await job;
  assert.deepEqual(Object.fromEntries(store), {
    [`https://x/map.html?v=${files['/map.html']}`]: 'карта',
    [`https://x/js/app.js?v=${files['/js/app.js']}`]: 'код',
    [`https://x/data/trees.bin.gz?v=${files['/data/trees.bin.gz']}`]: 'деревья',
  });
  assert.deepEqual(net.sort(), ['/data/trees.bin.gz', '/js/app.js', '/map.html'], 'каждый файл — один раз, без лишних');
  net.length = 0;
  on.message({ data: { type: 'keep', urls }, waitUntil: (p) => { job = p; } });
  await job;
  assert.deepEqual(net, [], 'уже лежащее не запрашивается снова');
});
