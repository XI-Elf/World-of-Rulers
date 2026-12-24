// Все строки интерфейса есть на трёх языках: английском, украинском, русском.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT, LANGS } from '../js/i18n.js';
import { TERRAIN } from '../js/cellinfo.js';

test('языки — EN, UK, RU по порядку', () => {
  assert.deepEqual(LANGS.map((l) => l.code), ['en', 'uk', 'ru']);
});

test('у каждого языка одни и те же ключи, без пустых строк', () => {
  const all = new Set(LANGS.flatMap((l) => Object.keys(DICT[l.code])));
  for (const { code } of LANGS) {
    for (const k of all) {
      const v = DICT[code][k];
      assert.ok(v !== undefined, `${code}: нет ключа ${k}`);
      if (typeof v === 'string') assert.ok(v.trim(), `${code}: пустая строка ${k}`);
    }
  }
});

test('у каждого типа поверхности есть название и описание на всех языках', () => {
  for (const { code } of LANGS) {
    for (const key of Object.keys(TERRAIN)) {
      assert.ok(DICT[code][`terrain.${key}`], `${code}: terrain.${key}`);
      assert.ok(DICT[code][`text.${key}`], `${code}: text.${key}`);
    }
  }
});
