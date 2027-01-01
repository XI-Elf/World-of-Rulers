import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fitRows, fitHtml, nearestRoad, GAME } from '../js/encfit.js';
import { ENCFIT_STRINGS } from '../js/encfitstrings.js';
import { setLang } from '../js/i18n.js';

const sites = JSON.parse(readFileSync(new URL('../enc/sites/ru.json', import.meta.url)));
const bake = sites.list.find((b) => b.u.endsWith('/bakehouse'));
const dom = { name: 'Bauglirstead', x: 0, y: 0 };

test('табличка: строки на трёх языках', () => {
  const keys = Object.keys(ENCFIT_STRINGS.ru);
  for (const lang of ['en', 'uk']) assert.deepEqual(Object.keys(ENCFIT_STRINGS[lang]).sort(), [...keys].sort(), lang);
});

test('табличка: дорога на соседнем гексе, местность, свой домен; чего нет в игре — крестик', () => {
  setLang("ru");
  const eco = { mine: true, terrain: ['plain'], places: [], why: {} };
  const near = fitRows({ site: bake, code: null, eco, dom, land: sites.land, x: 1, y: 0 });
  assert.deepEqual(near.map((r) => r.ok), [true, true, true, true, true, false]);
  const far = fitRows({ site: bake, code: null, eco, dom, land: sites.land, x: 3, y: 0 });
  assert.equal(far[2].ok, false);
  assert.equal(nearestRoad(eco, dom, 3, 0), 3);
  const html = fitHtml({ rows: far, x: 3, y: 0, dom });
  assert.match(html, /00003E00000N/);
  assert.match(html, /fit-no/);
});

test('табличка: чужой домен и ничей гекс', () => {
  const other = fitRows({ site: bake, code: null, eco: { mine: false, terrain: ['plain'], places: [] }, dom, land: sites.land, x: 1, y: 0 });
  assert.equal(other.at(-2).ok, false);
  const none = fitRows({ site: bake, code: null, eco: null, dom: null, land: sites.land, x: 50, y: 50 });
  assert.ok(none.every((r) => !r.ok));
});

test('табличка: постройки игры проверяет сервер (economy.why)', () => {
  const barn = sites.list.find((b) => b.u === '/encyclopedia/buildings/storage/barn');
  assert.equal(GAME[barn.u], 'barn');
  const ok = fitRows({ site: barn, code: 'barn', eco: { mine: true, terrain: ['plain'], places: [], why: {} }, dom, land: sites.land, x: 2, y: 0 });
  assert.ok(ok.every((r) => r.ok));
  const bad = fitRows({ site: barn, code: 'barn', eco: { mine: true, terrain: ['sea'], places: [], why: { barn: 'terrain' } }, dom, land: sites.land, x: 2, y: 0 });
  assert.equal(bad[0].ok, false);
});
