// Оформление карты (js/mapui.js, theme.css): подписи, подключение стилей.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { STRINGS } from '../js/mapuistrings.js';
import { LANGS } from '../js/i18n.js';

const root = new URL('../', import.meta.url);

test('подписи на всех языках', () => {
  for (const { code } of LANGS) {
    assert.deepEqual(Object.keys(STRINGS[code]), Object.keys(STRINGS.en), code);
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
