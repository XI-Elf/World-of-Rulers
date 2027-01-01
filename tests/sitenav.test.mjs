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

test('полоса: «Что нового» не во вкладках (автор, 01.01.2027), но раздел открыт и есть в меню гостя', async () => {
  const { barTabs, visibleTabs } = await import('../js/navstrings.js');
  const { GUEST_MENU } = await import('../js/guestmenu.js');
  assert.deepEqual(barTabs(true).map((x) => x.key), ['map', 'forum', 'encyclopedia', 'rating', 'armorial']);
  assert.deepEqual(barTabs(false).map((x) => x.key), ['forum', 'encyclopedia', 'rating', 'armorial']);
  assert.ok(visibleTabs(false).some((x) => x.key === 'news'));
  assert.ok(GUEST_MENU.includes('news'));
  assert.equal(activeTab('/news'), 'news');
});

test('поиск по игре: записи форума — адрес записи, раздел, кусок текста без разметки и запретных ссылок', async () => {
  const { forumHits, forumSnippet, around } = await import('../js/sitesearch.js');
  const { getLang, setLang } = await import('../js/i18n.js');
  const was = getLang();
  setLang('ru');
  const [topic, post] = forumHits([
    { topic: 1, section: 'game', lang: 'ru', title: 'Доработки форума', post: null, page: 1, snippet: null },
    { topic: 7, section: 'world', lang: 'ru', title: 'Торг', post: 95, page: 4, snippet: 'ольно **важно**: зайдите на pornhub.com/x и > цитата про зерно, а потом ещё много слов тут', cut_start: true, cut_end: true },
  ], 'зерно');
  assert.equal(topic.href, '/forum/t/1');
  assert.equal(topic.where, 'Форум · Об игре');
  assert.equal(topic.snip, '');
  assert.equal(post.href, '/forum/t/7?p=4#p95');
  assert.equal(post.where, 'Форум · Мир');
  assert.ok(!post.snip.includes('ольно'), post.snip); // оборванное слово в начале отброшено
  assert.ok(!post.snip.includes('pornhub'), post.snip);
  assert.ok(post.snip.includes('[ссылка убрана]'), post.snip);
  assert.ok(!post.snip.includes('**'), post.snip);
  assert.ok(post.snip.startsWith('… ') && post.snip.endsWith(' …'), post.snip);
  assert.ok(!post.snip.includes(' тут'), post.snip); // оборванное слово в конце отброшено
  assert.equal(forumSnippet('', 'x'), '');
  // длинный текст: кусок вокруг совпадения, не длиннее 140 знаков и многоточий
  const long = `${'слово '.repeat(60)}нужное место ${'хвост '.repeat(60)}`;
  const a = around(long, long.indexOf('нужное'), 6);
  assert.ok(a.includes('нужное') && a.length <= 146, a);
  setLang(was);
});

test('поиск по игре: подписи на трёх языках, лупа слева от вкладок и на телефоне', async () => {
  const { readFile } = await import('node:fs/promises');
  await import('../js/searchstrings.js');
  for (const { code } of LANGS) for (const k of ['forumWait', 'forumError', 'hint']) assert.ok(DICT[code][`search.${k}`], `${code} search.${k}`);
  const nav = await readFile(new URL('../js/sitenav.js', import.meta.url), 'utf8');
  assert.ok(nav.indexOf('class="sn-search"') < nav.indexOf('class="sn-tabs"'), 'лупа перед вкладками');
  assert.ok(nav.includes('mountPhoneSearch()'));
});
