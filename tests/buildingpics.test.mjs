// Картинка постройки — ссылка на её гекс (js/buildingpics.js), строки «Где стоят» больше нет.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../js/economystrings.js';
import { DICT } from '../js/i18n.js';
import { fieldPath } from '../js/coords.js';
import { buildingLinks } from '../js/buildingpics.js';

test('одна постройка: картинка из энциклопедии ведёт на её гекс, в подсказке гекс и состояние', () => {
  const h = buildingLinks('yard', [[5206, 927]], { care: [[5206, 927, 'yard', 5000, 9980]] });
  assert.match(h, new RegExp(`^<a class="stl-thumb stl-pic" href="${fieldPath(5206, 927)}"`));
  assert.match(h, /enc-img\/icon\/r545\.webp/);
  assert.match(h, /aria-label="[^"]*05206E00927N[^"]*99[.,]8/);
});

test('несколько одинаковых: у каждой своя картинка; без гексов — картинка без ссылки', () => {
  const h = buildingLinks('hut2', [[1, 2], [3, 4], [5, 6]]);
  for (const [x, y] of [[1, 2], [3, 4], [5, 6]]) assert.ok(h.includes(`href="${fieldPath(x, y)}"`));
  assert.doesNotMatch(buildingLinks('barn1'), /<a /);
});

test('строки «Где стоят» нет ни в словарях, ни на странице', () => {
  for (const l of Object.keys(DICT)) assert.equal(DICT[l]['eco.places'], undefined);
  assert.doesNotMatch(fs.readFileSync('js/economypage.js', 'utf8'), /eco\.places'/);
});
