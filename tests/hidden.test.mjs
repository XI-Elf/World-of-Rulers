import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { visibleDeposits, visibleResourceKeys, isHidden, HIDDEN_RESOURCES } from '../js/hidden.js';
import { quality } from '../js/cellinfo.js';

const deps = [
  { resources: ['basalt', 'iron'], richness: 3 },
  { resources: ['gold'], richness: 2 },
  { resources: ['clay'], richness: 1 },
];

test('без домена руды и уголь скрыты, камень и прочее видно', () => {
  const v = visibleDeposits(deps);
  assert.deepEqual(v.map((d) => d.resources), [['basalt'], ['clay']]);
  assert.deepEqual(deps[0].resources, ['basalt', 'iron'], 'исходные данные не меняются');
  for (const r of ['iron', 'copper', 'tin', 'lead', 'silver', 'gold', 'coal']) assert.ok(isHidden(r), r);
  for (const r of ['granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay', 'sand', 'peat', 'guano', 'salt']) assert.ok(!isHidden(r), r);
});

test('в домене всё открыто', () => {
  assert.equal(visibleDeposits(deps, true), deps);
});

test('легенда без скрытых ресурсов', () => {
  assert.deepEqual(visibleResourceKeys(['granite', 'iron', 'coal', 'salt']), ['granite', 'salt']);
});

test('качество клетки не выдаёт скрытую руду', () => {
  // месторождение только из золота: без домена его как будто нет — качество как у пустой клетки
  const ore = { elevation: [0, 2], deposits: [{ resources: ['gold'], richness: 3 }] };
  const none = { elevation: [0, 2], deposits: [] };
  for (let i = 0; i < 50; i++) {
    const hiddenA = { ...ore, deposits: visibleDeposits(ore.deposits) };
    assert.equal(quality('plain', hiddenA, i, 3 * i), quality('plain', none, i, 3 * i));
  }
});

test('ни одна страница не рисует месторождения мимо фильтра', () => {
  // каждый, кто берёт месторождения из данных, должен пропускать их через visibleDeposits
  for (const f of ['../js/terrainat.js', '../js/common.js', '../js/mapview.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    if (/deposits/.test(src)) assert.match(src, /visibleDeposits/, f);
  }
  // страница клетки и карточка гекса на карте берут клетку уже отфильтрованной — из terrainAt (js/terrainat.js)
  for (const f of ['../js/cell.js', '../js/mapui.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.match(src, /import \{ terrainAt \} from '\.\/terrainat\.js'/, f);
    assert.doesNotMatch(src, /surface\.(?:cell|at)\([^)]*\)\.deposits/, f);
  }
  assert.equal(HIDDEN_RESOURCES.size, 7);
});

test('рисунок руды на месторождении', async () => {
  const { oreOf } = await import('../js/hidden.js');
  const { textureUrl, miniTextureUrl, ORE_TEXTURES } = await import('../js/textures.js');
  assert.equal(oreOf({ resources: ['basalt', 'iron', 'copper'] }), 'iron');
  assert.equal(oreOf({ resources: ['granite'] }), null);
  assert.equal(oreOf({ resources: ['sandstone', 'coal'] }), null, 'у угля рисунка пока нет');
  assert.equal(oreOf({ resources: ['limestone', 'lead', 'silver'] }), 'lead');
  // свинцово-серебряной руды больше нет: в данных свинец и серебро — отдельные руды
  const fc = JSON.parse(readFileSync(new URL('../data/surface.geojson', import.meta.url)));
  const res = fc.features.filter((f) => f.properties.layer === 'deposit').flatMap((f) => f.properties.resources);
  assert.ok(!res.includes('lead_silver'));
  assert.ok(res.includes('lead') && res.includes('silver'));
  for (const k of ORE_TEXTURES) {
    const ore = k.slice(4);
    assert.equal(textureUrl(k), `/textures/ore/${ore}.webp`);
    assert.equal(miniTextureUrl(k), `/textures/ore/mini/${ore}.webp`);
    for (const f of [`textures/ore/${ore}.webp`, `textures/ore/mini/${ore}.webp`, `field-photos/ore/${ore}.webp`, `field-photos/thumb/ore-${ore}.webp`]) {
      assert.ok(readFileSync(new URL(`../${f}`, import.meta.url)).length > 1000, f);
    }
  }
});

test('на каменной клетке с рудой добывается и камень', async () => {
  // просьба автора (2026-12-22): где руда лежит в горах любой породы, клетка даёт и руду, и камень
  const { Surface } = await import('../js/surface.js');
  const { hexAt, hexCenter } = await import('../js/coords.js');
  const fc = JSON.parse(readFileSync(new URL('../data/surface.geojson', import.meta.url)));
  const s = new Surface(fc);
  const STONE = ['granite', 'basalt', 'limestone', 'sandstone', 'marble'];
  let checked = 0;
  for (const f of fc.features) {
    const p = f.properties;
    if (p.layer !== 'deposit' || !p.resources.some(isHidden)) continue;
    const h = hexAt(...p.center), c = hexCenter(h.x, h.y), a = s.at(c.X, c.Y);
    if (!STONE.includes(a.surface) || !a.deposits.some((d) => d.resources.some(isHidden))) continue;
    checked++;
    assert.ok(a.deposits.some((d) => d.resources.some((r) => STONE.includes(r))), `${p.center}: ${JSON.stringify(a.deposits.map((d) => d.resources))}`);
  }
  assert.ok(checked > 50, String(checked));
});

test('руды видны только вблизи: наибольшее приближение и три шага от него', () => {
  const src = readFileSync(new URL('../js/mapview.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../map.html', import.meta.url), 'utf8');
  const step = Number(/data-zoom="([\d.]+)"/.exec(html)[1]);
  assert.match(src, /MAX_SCALE = 120, ZOOM_STEP = 1\.6/);
  assert.equal(step, 1.6, 'кнопка «+» приближает в ZOOM_STEP раз');
  assert.match(src, /ORE_MIN_SCALE = MAX_SCALE \/ ZOOM_STEP \*\* 3/);
  assert.match(src, /ORE_TEX_SCALE = 1 \/ 64/, 'масштаб узора руды постоянный');
});
