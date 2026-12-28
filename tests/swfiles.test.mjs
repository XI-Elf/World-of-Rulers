// Файлы карты между выкладками: отпечатки в sw.js (FILES) и код рельефа (FIELDS_CODE), tools/stamp_build.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, cpSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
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
