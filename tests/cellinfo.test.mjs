import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hexArea, quality, weather, terrainOf, domainOf, TERRAIN, hash01 } from '../js/cellinfo.js';
import { stepDistance } from '../js/coords.js';
import { Surface } from '../js/surface.js';

test('мини-карта: центр и два кольца = 19 клеток на расстоянии 0..2', () => {
  for (const [x, y] of [[2901, 1000], [2901, 1001], [0, 0]]) {
    const a = hexArea(x, y, 2);
    assert.equal(a.length, 19);
    assert.deepEqual(a.map((h) => h.ring).sort().join(''), '0111111222222222222');
    for (const h of a) assert.equal(stepDistance({ x, y }, h), h.ring);
  }
});

test('качество 1–5, море не оценивается, детерминировано', () => {
  const a = { elevation: [0, 2], deposits: [] };
  for (const t of Object.keys(TERRAIN)) {
    const q = quality(t, a, 10, 20);
    if (t === 'sea') assert.equal(q, 0); else assert.ok(q >= 1 && q <= 5, `${t} ${q}`);
    assert.equal(q, quality(t, a, 10, 20));
  }
});

test('погода: одна на район в течение дня, разумная температура', () => {
  const d = new Date(2026, 11, 19, 12), s = new Date(2026, 6, 20, 12);
  const w1 = weather(2901, 1000, d), w2 = weather(2902, 1000, d);
  assert.equal(w1.key, w2.key);
  assert.ok(w1.name && w1.icon);
  for (let i = 0; i < 200; i++) {
    const w = weather(i * 37, i * 11, d), ws = weather(i * 37, i * 11, s);
    assert.ok(w.temp > -15 && w.temp < 15, `зима ${w.temp}`);
    assert.ok(ws.temp > 10 && ws.temp < 32, `лето ${ws.temp}`);
    if (w.key === 'snow') assert.ok(w.temp <= 0);
  }
});

test('тип клетки из данных поверхности и домены', () => {
  const s = new Surface(JSON.parse(readFileSync(new URL('../data/surface.geojson', import.meta.url))));
  assert.equal(terrainOf(s.at(-100, -100)), 'sea');
  assert.ok(TERRAIN[terrainOf(s.at(2900, 1000))]);
  const doms = JSON.parse(readFileSync(new URL('../data/domains.json', import.meta.url)));
  assert.ok(Array.isArray(doms.domains));
  assert.equal(domainOf(doms, 2901, 1000), null);
  const one = { domains: [{ id: 'd1', name: 'Тест', cells: ['02901E01000N'] }] };
  assert.equal(domainOf(one, 2901, 1000).name, 'Тест');
  assert.ok(hash01(1, 2) >= 0 && hash01(1, 2) < 1);
});
