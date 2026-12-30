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
