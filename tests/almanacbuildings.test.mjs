// Постройки альманаха в игре (docs/almanac-buildings.md): сервер — supabase/tests/almanac_buildings_test.sql; здесь — самопроверки
// миграций под гексы (шесть соседей, шесть направлений), основания стадий, местность, названия на трёх языках и значки.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DICT } from '../js/i18n.js';
import { ALMANAC_BUILDINGS, ALMANAC_ROADS, ALMANAC_GOODS, ALMANAC_JOBS, ALMANAC_URLS, ALMANAC_SPECS, isMarket, isSpec } from '../js/almanacbuildings.js';
import { besideRoad } from '../js/almanac.js';
import { buildingFace, buildingArticle } from '../js/goods.js';

const dir = new URL('../supabase/migrations/', import.meta.url);
const files = fs.readdirSync(dir).filter((f) => /_almanac_[a-z_]+\.sql$/.test(f) && !/_almanac_(places|specialties)\.sql$/.test(f)).sort();
const specSql = fs.readFileSync(new URL(fs.readdirSync(dir).find((f) => f.endsWith('_almanac_specialties.sql')), dir), 'utf8');
const parts = files.map((f) => fs.readFileSync(new URL(f, dir), 'utf8'));
// ('code', n, base, store, housing, needs_road, apart, kind, tk, k, carries)
const ROW = /\('([a-z0-9_]+)', (\d+), (null|'[a-z0-9_]+'), (\d+), (\d+), (true|false), (\d+), (null|'[a-z]+'), (\d+), (\d+), (true|false)\)/g;
const rows = parts.flatMap((sql, p) => [...sql.matchAll(ROW)].map((m) => ({ part: p, code: m[1], base: m[3] === 'null' ? null : m[3].slice(1, -1), store: +m[4], road: m[6] === 'true', apart: +m[7], tk: m[9], carries: m[11] === 'true' })));
const OLD = new Set(['market', 'square', 'yard', 'hut1', 'hut2', 'hut3', 'hut4', 'hut5', 'hut6', 'barn1', 'barn2', 'barn3', 'barn4',
  ...['ew', 'enw', 'esw', 'wne', 'wse', 'nese', 'nesw', 'nwse', 'nwsw'].flatMap((d) => [1, 2, 3, 4, 5].map((i) => `street_${d}${i}`))]);
const LAND = new Set(Object.values(JSON.parse(fs.readFileSync(new URL('../tools/enc50/sites.json', import.meta.url), 'utf8'))).flatMap((r) => r.land ?? []));

test('пять частей по алфавиту и то, что перенесено после них (склад, пшеничное поле, шесть полей без рецепта), все стадии всех построек, каждая стадия — на уже построенном основании', () => {
  assert.equal(files.length, 7);
  const codes = rows.map((r) => r.code), seen = new Set(OLD);
  assert.equal(new Set(codes).size, codes.length, 'codes are unique');
  assert.deepEqual([...new Set(ALMANAC_BUILDINGS.flatMap(([, , , s]) => s))].sort(), [...codes].sort(), 'the page knows every stage of the server');
  for (const r of rows) { assert.ok(!r.base || seen.has(r.base), `${r.code}: the base ${r.base} comes before it`); seen.add(r.code); }
});

test('гексы: шесть направлений, расстояние в гексах, дорога — на одном из шести соседних', () => {
  const six = /^(east|west|northeast|northwest|southeast|southwest)$/;
  for (const [kind] of ALMANAC_BUILDINGS) for (const w of kind.match(/(north|south)(east|west)?|east|west/g) ?? []) assert.match(w, six, `${kind}: ${w} is a side of a hex`);
  for (const l of ['en', 'uk', 'ru']) for (const c of rows.map((r) => r.code)) {
    const name = DICT[l][`eco.b.${c}`];
    assert.ok(name, `${l} ${c}`);
    assert.doesNotMatch(name, /\b(north|south)(?!-?(east|west))\b|(^|[^-а-яіїє])(север|пiвн|південн|юж|південь)(?![оа]-|о-)/i, `${l} ${c}: ${name}: no side without east or west`);
  }
  for (const r of rows) {
    assert.ok(Number.isInteger(r.apart) && [0, 1, 2, 4, 8, 12, 16, 32, 64].includes(r.apart), `${r.code}: yins of the almanac, a hex is a yin`);
    if (r.base && !OLD.has(r.base)) assert.ok(!r.road && r.apart === 0, `${r.code}: only the first stage keeps the road and the distance`);
  }
  const roads = rows.filter((r) => r.carries).map((r) => r.code);
  assert.deepEqual([...ALMANAC_ROADS].sort(), roads.sort(), 'the page and the server know the same roads');
  const fork = roads.find((c) => c.startsWith('east_fork'));
  assert.ok(besideRoad({ places: [[53, 50, fork, null]] }, null, 52, 50) && besideRoad({ places: [[53, 50, fork, null]] }, null, 53, 51)
    && !besideRoad({ places: [[53, 50, fork, null]] }, null, 55, 50) && !besideRoad({ places: [[53, 50, fork, 3]] }, null, 52, 50), 'a fork is a road for its six neighbours, not while it is built');
});

test('местность — из тех, что есть в игре; склад не меньше прежней стадии', () => {
  for (const sql of parts) {
    const t = sql.match(/^t\(tk, terrain\) as \(values\n([\s\S]*?)\n\),/m)[1];
    for (const m of t.matchAll(/\$\$\{([^}]*)\}\$\$/g)) for (const k of m[1].split(',')) assert.ok(LAND.has(k), `terrain ${k}`);
  }
  const by = Object.fromEntries(rows.map((r) => [r.code, r]));
  for (const r of rows) if (by[r.base]) assert.ok(r.store >= by[r.base].store, `${r.code}: holds as much as ${r.base}`);
});

test('значки, статьи, товары, работы и рынок', () => {
  for (const [kind, c, u, stages] of ALMANAC_BUILDINGS) {
    assert.ok(fs.existsSync(`enc-img/icon/${c}.webp`), `${kind}: icon ${c}`);
    if (!/^(square|market)\d/.test(stages[0])) assert.ok(buildingFace(stages[0]).includes(`${c}.webp`) && buildingArticle(stages[0]) === `/encyclopedia/buildings/${u}`, kind);
  }
  assert.ok(ALMANAC_URLS.length === ALMANAC_BUILDINGS.length);
  for (const c of Object.values(ALMANAC_GOODS)) assert.ok(fs.existsSync(`enc-img/icon/${c}.webp`), c);
  for (const l of ['en', 'uk', 'ru']) for (const j of ALMANAC_JOBS) assert.ok(DICT[l][`eco.job.${j}`] && DICT[l][`works.trade.${j}`], `${l} ${j}`);
  for (const c of rows.map((r) => r.code)) { assert.doesNotMatch(DICT.en[`eco.b.${c}`], /[а-яё]/i, c); assert.match(DICT.ru[`eco.b.${c}`], /[а-яё]/i, c); }
  assert.ok(isMarket('market') && isMarket('market3') && !isMarket('square') && !isMarket(null));
});

test('специализации: ремесло на постройках, которые есть в игре; названия, значки, статьи', () => {
  const known = new Set([...OLD, ...rows.map((r) => r.code)]);
  const specs = [...(specSql + parts.join('')).matchAll(/^ {2}\('([a-z_]+_sp)', \d+, '\{([^}]*)\}', \d+, \d+\)/gm)].map((m) => [m[1], m[2].split(',')]);
  assert.equal(specs.length, ALMANAC_SPECS.length);
  for (const [code, bases] of specs) {
    assert.ok(isSpec(code) && bases.length && bases.every((b) => known.has(b)), `${code}: ${bases.filter((b) => !known.has(b))}`);
    for (const l of ['en', 'uk', 'ru']) assert.ok(DICT[l][`eco.b.${code}`], `${l} ${code}`);
    const [, c, u] = ALMANAC_SPECS.find(([k]) => k === code);
    assert.ok(fs.existsSync(`enc-img/icon/${c}.webp`) && buildingFace(code).includes(`${c}.webp`) && buildingArticle(code) === `/encyclopedia/buildings/${u}`, code);
  }
  for (const l of ['en', 'uk', 'ru']) assert.ok(DICT[l]['spec.do'] && DICT[l]['spec.has'].includes('{name}'));
  assert.ok(!isSpec('hut1') && !isSpec('workshop_s1'));
});
