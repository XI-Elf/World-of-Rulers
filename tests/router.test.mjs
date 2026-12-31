// Переходы без перезагрузки (js/router.js, js/routes.js) и кеш файлов на устройстве (sw.js, tools/stamp_build.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { docOf, DOC_FILE, GATED } from '../js/routes.js';
import { buildId, stamp } from '../tools/stamp_build.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const PATHS = ['/', '/register', '/forgot', '/index.html', '/map', '/map/', '/map.html', '/map/02900E01193N', '/cell.html',
  '/encyclopedia', '/encyclopedia/geology/plains', '/forum', '/forum/t/5', '/forum/new/world', '/rating', '/armorial', '/armorial/',
  '/section.html', '/terms', '/rules', '/privacy', '/mapx', '/data/terrain.json', '/js/app.js', '/sw.js', '/forumx'];

test('адрес → страница: как rewrites в vercel.json', () => {
  const rw = JSON.parse(read('vercel.json')).rewrites;
  const viaVercel = (p) => {
    for (const { source, destination } of rw) {
      const re = new RegExp(`^${source.replace(/:path\*/, '.*')}$`);
      if (re.test(p)) return destination;
    }
    return null;
  };
  for (const p of PATHS) {
    if (p.length > 1 && p.endsWith('/')) continue; // косая черта в конце: сервер и роутер вправе понять по-своему
    const d = docOf(p), dest = viaVercel(p);
    if (dest) assert.equal(DOC_FILE[d], dest, p);
    if (p === '/') assert.equal(d, 'index');
  }
  assert.equal(docOf('/mapx'), null);
  assert.equal(docOf('/data/terrain.json'), null);
  assert.ok(GATED.has('map') && GATED.has('cell') && !GATED.has('forum'));
});

test('sw.js знает те же страницы, что js/routes.js', () => {
  const ctx = { self: { addEventListener() {}, location: { origin: 'https://x' } } };
  vm.runInNewContext(`${read('sw.js')}\nthis.out = { docOf, DOC_FILE, VERSION };`, ctx);
  assert.equal(ctx.out.VERSION, 'dev', 'в репозитории номер выкладки не ставится');
  assert.deepEqual({ ...ctx.out.DOC_FILE }, DOC_FILE);
  for (const p of PATHS) assert.equal(ctx.out.docOf(p), docOf(p), p);
});

test('номер выкладки: из переменных Vercel и только в двух местах', () => {
  assert.equal(buildId({ VERCEL_GIT_COMMIT_SHA: '9506481ad883528a63f5', VERCEL_DEPLOYMENT_ID: 'dpl_J1rdek7QTPpR3FwrK8' }), '9506481ad883-J1rdek7QTP');
  assert.match(buildId({}), /^t[0-9a-z]+$/);
  assert.equal(stamp(read('js/buildinfo.js'), 'export const BUILD', 'abc').match(/BUILD = '(.*)'/)[1], 'abc');
  assert.match(stamp(read('sw.js'), 'const VERSION', 'abc'), /const VERSION = 'abc';/);
  assert.throws(() => stamp('nothing', 'const VERSION', 'abc'));
  assert.match(JSON.parse(read('vercel.json')).buildCommand, /tools\/stamp_build\.mjs/);
});

test('страницы подключают роутер, модуль страницы — функция mount', async () => {
  for (const f of Object.values(DOC_FILE)) {
    const html = read(f.slice(1));
    assert.match(html, /<script type="module" src="\/js\/router\.js"><\/script>/, f);
  }
  for (const m of ['start', 'forum', 'encyclopedia', 'section', 'cell', 'app']) {
    assert.match(read(`js/${m}.js`), /^export default async function mount\(/m, m);
  }
});
