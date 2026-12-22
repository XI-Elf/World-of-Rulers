import test from 'node:test';
import assert from 'node:assert/strict';
import { TABS, activeTab, PAGES, pageFromPath } from '../js/navstrings.js';
import { HOUSES } from '../js/houses.js';
import { DICT, LANGS } from '../js/i18n.js';

test('полоса вкладок: разделы по порядку', () => {
  assert.deepEqual(TABS.map((x) => x.key), ['map', 'forum', 'encyclopedia', 'rating', 'armorial']);
});

test('полоса вкладок: открытая вкладка по адресу', () => {
  assert.equal(activeTab('/map'), 'map');
  assert.equal(activeTab('/map/02900E01000N'), 'map');
  assert.equal(activeTab('/'), 'map');
  assert.equal(activeTab('/encyclopedia/geology/mountains/granite'), 'encyclopedia');
  assert.equal(activeTab('/forum'), 'forum');
  assert.equal(activeTab('/rating'), 'rating');
  assert.equal(activeTab('/armorial'), 'armorial');
  assert.equal(activeTab('/mapx'), null);
  assert.equal(pageFromPath('/armorial/'), 'armorial');
  assert.equal(pageFromPath('/map'), null);
});

test('полоса вкладок и разделы: подписи на всех языках', () => {
  for (const { code } of LANGS) {
    for (const k of ['aria', ...TABS.map((x) => x.key)]) assert.ok(DICT[code][`nav.${k}`], `${code} nav.${k}`);
    for (const k of ['empty', 'houses', 'noArms']) assert.ok(DICT[code][`page.${k}`], `${code} page.${k}`);
  }
  assert.deepEqual(PAGES, ['forum', 'rating', 'armorial']);
});

test('гербовник: 13 домов с названиями на всех языках', () => {
  assert.equal(HOUSES.length, 13);
  for (const { code } of LANGS) {
    const names = HOUSES.map((k) => DICT[code][`house.${k}`]);
    assert.ok(names.every(Boolean), code);
    assert.equal(new Set(names).size, 13, code);
  }
  assert.equal(DICT.ru['house.valdren'], 'Дом Вальдрен');
});

test('vercel.json: адреса разделов ведут на section.html', async () => {
  const { readFile } = await import('node:fs/promises');
  const v = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
  for (const p of PAGES) assert.ok(v.rewrites.some((r) => r.source === `/${p}` && r.destination === '/section.html'), p);
});
