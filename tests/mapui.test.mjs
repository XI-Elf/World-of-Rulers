// Оформление карты (js/mapui.js, theme.css): фильтр слоёв, место карточки, подписи, подключение стилей.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { LAYERS, layerState, cardPlace } from '../js/mapui.js';
import { STRINGS } from '../js/mapuistrings.js';
import { LANGS } from '../js/i18n.js';

const root = new URL('../', import.meta.url);

test('фильтр: по умолчанию всё, кроме геологии; испорченное сохранение не мешает', () => {
  const def = { domains: true, buildings: true, lords: true, forest: true, geology: false };
  for (const bad of [null, undefined, 'x', 5, [], { domains: 'no' }]) assert.deepEqual(layerState(bad), def);
  assert.deepEqual(layerState({ forest: false, geology: true, old: true }), { ...def, forest: false, geology: true });
});

test('карточка: справа от гекса, у правого края — слева, всегда целиком на карте', () => {
  assert.deepEqual(cardPlace(400, 300, 300, 200, 1300, 700), { left: 438, top: 240 });
  assert.equal(cardPlace(1200, 300, 300, 200, 1300, 700).left, 1200 - 38 - 300);
  for (const [x, y] of [[0, 0], [1300, 700], [650, 699], [10, 350]]) {
    const p = cardPlace(x, y, 300, 200, 1300, 700);
    assert.ok(p.left >= 12 && p.left + 300 <= 1288 && p.top >= 12 && p.top + 200 <= 688, `${x},${y}`);
  }
});

test('подписи на всех языках', () => {
  for (const { code } of LANGS) {
    assert.deepEqual(Object.keys(STRINGS[code]), Object.keys(STRINGS.en), code);
    for (const { key } of LAYERS) assert.ok(STRINGS[code][`mu.${key}`], `${code} ${key}`);
  }
});

test('theme.css: на каждой странице до её собственных стилей, шрифты на месте', () => {
  for (const f of readdirSync(root).filter((n) => n.endsWith('.html'))) {
    const css = [...readFileSync(new URL(f, root), 'utf8').matchAll(/rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(css.slice(0, 3), ['/style.css', '/sitenav.css', '/theme.css'], f);
  }
  const fonts = [...readFileSync(new URL('theme.css', root), 'utf8').matchAll(/url\((\/assets\/fonts\/[^)]+)\)/g)].map((m) => m[1]);
  assert.equal(fonts.length, 3);
  for (const p of fonts) assert.ok(existsSync(new URL(`.${p}`, root)), p);
});
