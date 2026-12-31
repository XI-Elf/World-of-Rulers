import test from 'node:test';
import assert from 'node:assert/strict';
import { TABS, activeTab, PAGES, pageFromPath } from '../js/navstrings.js';
import { DICT, LANGS } from '../js/i18n.js';

test('полоса вкладок: разделы по порядку', () => {
  assert.deepEqual(TABS.map((x) => x.key), ['map', 'forum', 'encyclopedia', 'rating', 'armorial', 'news']);
});

test('полоса вкладок: открытая вкладка по адресу', () => {
  assert.equal(activeTab('/map'), 'map');
  assert.equal(activeTab('/map/02900E01000N'), 'map');
  assert.equal(activeTab('/'), null); // начальная страница — не карта
  assert.equal(activeTab('/map.html'), 'map');
  assert.equal(activeTab('/encyclopedia/geology/mountains/granite'), 'encyclopedia');
  assert.equal(activeTab('/forum'), 'forum');
  assert.equal(activeTab('/rating'), 'rating');
  assert.equal(activeTab('/armorial'), 'armorial');
  assert.equal(activeTab('/news'), 'news');
  assert.equal(activeTab('/mapx'), null);
  assert.equal(pageFromPath('/armorial/'), 'armorial');
  assert.equal(pageFromPath('/map'), null);
});

test('полоса вкладок и разделы: подписи на всех языках', () => {
  for (const { code } of LANGS) {
    for (const k of ['aria', ...TABS.map((x) => x.key)]) assert.ok(DICT[code][`nav.${k}`], `${code} nav.${k}`);
    for (const k of ['empty']) assert.ok(DICT[code][`page.${k}`], `${code} page.${k}`);
  }
  assert.deepEqual(PAGES, ['rating', 'armorial', 'news']);
});

test('vercel.json: адреса разделов ведут на section.html', async () => {
  const { readFile } = await import('node:fs/promises');
  const v = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
  for (const p of PAGES) assert.ok(v.rewrites.some((r) => r.source === `/${p}` && r.destination === '/section.html'), p);
});

test('поиск: статьи энциклопедии и код клетки', async () => {
  const { search } = await import('../js/sitesearch.js');
  assert.deepEqual(search('  '), []);
  const g = search('gran');
  assert.equal(g[0].href, '/encyclopedia/geology/mountains/granite');
  const c = search('2900e1000n', 8, true); // игрок; гостю код клетки не предлагается (account.test.mjs)
  assert.equal(c[0].href, '/map/02900E01000N');
  assert.ok(search('zzzzqq').length === 0);
  for (const { code } of LANGS) for (const k of ['title', 'ph', 'hint', 'none', 'cell']) assert.ok(DICT[code][`search.${k}`], `${code} search.${k}`);
});

test('гербовник: адреса дома, раздел и подписи на всех языках', async () => {
  const { housePath, houseFromPath } = await import('../js/armorial.js');
  const { docOf } = await import('../js/routes.js');
  assert.equal(housePath("O'Neil Dor"), "/armorial/O'Neil%20Dor");
  assert.equal(houseFromPath("/armorial/O'Neil%20Dor"), "O'Neil Dor");
  assert.equal(houseFromPath('/armorial'), null);
  assert.equal(pageFromPath('/armorial/Bauglir'), 'armorial');
  assert.equal(docOf('/armorial/Bauglir'), 'section');
  for (const { code } of LANGS) for (const k of ['count', 'loading', 'error', 'noArms', 'yours', 'back', 'members', 'domains', 'noDomains', 'guest', 'notFound', 'lord', 'founded', 'chars', 'head']) {
    assert.ok(DICT[code][`arm.${k}`], `${code} arm.${k}`);
  }
});

test('a guest on a phone reaches every open section: buttons in the narrow bar or the guest menu', async () => {
  const { readFile } = await import('node:fs/promises');
  const { visibleTabs } = await import('../js/navstrings.js');
  const { GUEST_MENU } = await import('../js/guestmenu.js');
  for (const page of ['index.html', 'forum.html', 'encyclopedia.html', 'section.html']) {
    const html = await readFile(new URL(`../${page}`, import.meta.url), 'utf8');
    const bar = /<nav class="topbar">([\s\S]*?)<\/nav>/.exec(html)[1];
    for (const { key, href } of visibleTabs(false)) {
      const inBar = new RegExp(`<a(?![^>]*data-players)[^>]*href="${href}"`).test(bar);
      assert.ok(inBar || GUEST_MENU.includes(key), `${page}: ${key}`);
    }
  }
});
