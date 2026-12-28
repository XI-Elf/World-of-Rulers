// «Жизнь мира» на начальной странице (js/worldlife.js, миграция 20261228193413_world_life).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DICT, LANGS } from '../js/i18n.js';
import { worldLifeHtml } from '../js/worldlife.js';
import { createAccount } from '../js/account.js';

const LIFE = {
  lords: [{ id: 5, name: 'Igg', house: 'Kalar de Delaam', sex: 'm', look: '202', born: '2026-12-24T17:32:25Z' }],
  domains: [{ id: 4, name: 'Igg<b>', level: 1, founded: '2026-12-24T17:35:23Z', lord_id: 5, lord: 'Igg', house: 'Kalar de Delaam' }],
};

test('подписи на всех языках', () => {
  for (const { code } of LANGS) for (const k of ['life.h', 'life.lords', 'life.domains', 'lord.house']) assert.ok(DICT[code][k], `${code} ${k}`);
});

test('блок: лорды и домены со ссылками, имена экранированы', () => {
  const html = worldLifeHtml(LIFE);
  assert.match(html, /href="\/lord\/5"/);
  assert.match(html, /href="\/settlement\/4"/);
  assert.ok(!html.includes('<b>Igg<b>'), 'имя домена экранировано');
  assert.match(html, /Igg&lt;b&gt;/);
  assert.match(html, /datetime="2026-12-24T17:35:23Z"/);
});

test('пустой мир или гость без доменов', () => {
  assert.equal(worldLifeHtml(null), '');
  assert.equal(worldLifeHtml({ lords: [], domains: null }), '');
  const guest = worldLifeHtml({ lords: LIFE.lords, domains: null });
  assert.match(guest, /\/lord\/5/);
  assert.ok(!guest.includes('/settlement/'), 'гостю домены не показываются');
});

test('сервер: world_life, токен по возможности', async () => {
  const seen = [];
  const fetch = async (url, o) => { seen.push([url, JSON.parse(o.body)]); return { ok: true, status: 200, text: async () => JSON.stringify(LIFE) }; };
  const storage = { getItem: () => null, setItem() {}, removeItem() {} };
  assert.deepEqual(await createAccount({ url: 'https://s', key: 'k', fetch, storage }).worldLife(), LIFE);
  assert.deepEqual(seen, [['https://s/rest/v1/rpc/world_life', { p_limit: 5 }]]);
});

test('начальная страница подключает блок', () => {
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /<section class="st-life" id="life" hidden><\/section>/);
  assert.match(readFileSync(new URL('../js/start.js', import.meta.url), 'utf8'), /mountWorldLife\(\$\('life'\)/);
});
