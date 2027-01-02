// Камень по видам (docs/stones.md): сервер — supabase/tests/stones_test.sql; здесь названия, значки и Дома на сваях на каменных сваях.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DICT } from '../js/i18n.js';
import { STONES, STONE_ICONS } from '../js/stones.js';
import { goodFace, buildingFace, buildingArticle } from '../js/goods.js';

test('шесть камней: названия на трёх языках и значки энциклопедии', () => {
  assert.deepEqual(STONES, ['bricks', 'limestone', 'granite', 'sandstone', 'basalt', 'marble']);
  for (const g of STONES) {
    assert.ok(goodFace(g).includes(`/enc-img/icon/${STONE_ICONS[g]}.webp`) && fs.existsSync(`enc-img/icon/${STONE_ICONS[g]}.webp`), g);
    for (const l of ['en', 'uk', 'ru']) assert.ok(DICT[l][`eco.r.${g}`], `${l} ${g}`);
  }
  assert.equal(DICT.ru['eco.r.granite'], 'Гранит'); assert.equal(DICT.uk['eco.r.bricks'], 'Цегла');
});

test('Дома на сваях на каменных сваях: название, значок и статья альманаха', () => {
  for (let n = 1; n <= 5; n++) for (const l of ['en', 'uk', 'ru']) assert.ok(DICT[l][`eco.b.stone_stilt_houses_s${n}`]);
  assert.equal(DICT.ru['eco.b.stone_stilt_houses_s1'], DICT.ru['eco.b.stilt_houses_s1']);
  assert.ok(buildingFace('stone_stilt_houses_s3').includes('r347'));
  assert.match(buildingArticle('stone_stilt_houses_s1') ?? '', /residences\/stilt-houses/);
});

test('журнал гекса: отмена, остановка, возобновление, рубка — на трёх языках', async () => {
  const { MORE_KINDS, logKey } = await import('../js/celllogmore.js');
  const { logHtml } = await import('../js/cellactions.js');
  for (const k of MORE_KINDS) for (const l of ['en', 'uk', 'ru']) assert.ok(DICT[l][`log.${k}`], `${l} ${k}`);
  for (const k of ['cancel', 'pause', 'resume']) for (const l of ['en', 'uk', 'ru']) assert.ok(DICT[l][`log.${k}.fell`]);
  assert.equal(logKey({ kind: 'cancel', building: null }), 'log.cancel.fell');
  const html = logHtml([{ at: new Date().toISOString(), kind: 'cancel', lord: 1, name: 'Helga', building: 'stilt_hut_s1' }]);
  assert.ok(html.includes('<li>') && html.toLowerCase().includes(DICT.en['eco.b.stilt_hut_s1'].toLowerCase()));
});
