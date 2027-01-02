// Улицы альманаха (docs/streets.md): сервер — supabase/tests/streets_test.sql; здесь тексты, значки, статьи и правка справочника.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { DICT } from '../js/i18n.js';
import { STREETS, STREET_URLS, isStreet, STREET_GOODS } from '../js/streets.js';
import { STREETS_STRINGS } from '../js/streetsstrings.js';
import { buildingFace, buildingArticle, goodFace } from '../js/goods.js';
import { besideRoad } from '../js/almanac.js';
import { buildingGives } from '../js/cellbuild.js';

const sql = fs.readFileSync(new URL('../supabase/migrations/20270102055947_streets.sql', import.meta.url), 'utf8');

test('девять улиц со всеми стадиями альманаха, как в миграции', () => {
  const recipes = Object.fromEntries([...sql.matchAll(/^ {2}\((\d+), '([^']*)'\)/gm)].map((m) => [m[1], m[2]]));
  const rows = [...sql.matchAll(/\('(street_[a-z]+)(\d)', \d+, [^,]+, \d+, \d+, (?:true|false), (\d+)\)/g)].map((m) => [m[0], m[1], m[2], recipes[m[3]]]), codes = rows.map((m) => m[1] + m[2]);
  assert.ok(rows.every((m) => m[3]), 'every stage has its recipe');
  assert.deepEqual([...new Set(rows.map((m) => m[1]))], STREETS.map(([k]) => k));
  assert.equal(codes.length, 43, 'five stages, or four where the article has four');
  for (const m of rows) if (m[2] <= 3) assert.equal(/glazing|furnishing/.test(m[3]), m[2] === '3', `${m[1]}${m[2]}: no glass and no furniture in the first two stages; two houses as the almanac says`);
  for (const l of ['en', 'uk', 'ru']) for (const c of codes) assert.ok(DICT[l][`eco.b.${c}`], `${l} ${c}`);
  assert.ok(codes.every(isStreet) && !isStreet('square') && !isStreet('street') && !isStreet('hut1'));
});

test('названия на трёх языках, значки и статьи есть', () => {
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(STREETS_STRINGS[l]), Object.keys(STREETS_STRINGS.en));
  for (const [k, c, u] of STREETS) {
    for (const l of ['en', 'uk', 'ru']) for (const s of [1, 2]) assert.ok(DICT[l][`eco.b.${k}${s}`], `${l} ${k}${s}`);
    assert.ok(fs.existsSync(`enc-img/icon/${c}.webp`) && buildingFace(`${k}2`).includes(`${c}.webp`), k);
    assert.equal(buildingArticle(`${k}1`), `/encyclopedia/buildings/${u}`);
    for (const l of ['en', 'uk', 'ru']) assert.ok(fs.existsSync(`enc/${l}/a/${u.split('/').pop()}.json`), `${l} ${u}`);
  }
  for (const [g, c] of Object.entries(STREET_GOODS)) { assert.ok(goodFace(g).includes(`${c}.webp`) && fs.existsSync(`enc-img/icon/${c}.webp`)); for (const l of ['en', 'uk', 'ru']) assert.ok(DICT[l][`eco.r.${g}`]); }
  for (const l of ['en', 'uk', 'ru']) for (const j of ['roofing', 'parquet', 'glazing', 'furnishing']) assert.ok(DICT[l][`eco.job.${j}`] && DICT[l][`works.trade.${j}`], `${l} ${j}`);
  assert.match(buildingGives({ code: 'street_ew1', housing: 20, store: 10 }), /road/i);
  assert.equal(STREET_URLS.length, 9);
});

test('улица — дорога для соседнего гекса; недостроенная — нет', () => {
  assert.ok(besideRoad({ places: [[53, 50, 'street_nwse1', null]] }, null, 52, 50) && !besideRoad({ places: [[53, 50, 'street_nwse1', 4]] }, null, 52, 50));
});

test('в энциклопедии у улиц стадии «Улица» и «Дом» без остекления и меблировки, дальше — как у автора', () => {
  for (const [, , u] of STREETS) {
    const h = JSON.parse(fs.readFileSync(`enc/en/a/${u.split('/').pop()}.json`, 'utf8')).h;
    const st = h.split('<li><b>Variant ').slice(1);
    assert.ok(st.length >= 3, u);
    for (const s of st.slice(0, 2)) assert.ok(!/Glazing|Furnishing/.test(s) && /Masonry/.test(s), u);
    assert.ok(/Glazing/.test(st[2]) && /Furnishing/.test(st[2]), `${u}: from two houses on, as the author has it`);
  }
  const src = zlib.gunzipSync(fs.readFileSync('tools/enc50/source.md.gz')).toString();
  assert.ok(src.includes('[Остекление](#r1462) x10: Стекло 40'), 'the file of the author is as it was');
});
