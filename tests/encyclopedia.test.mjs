import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, SECTIONS, sectionFromPath } from '../js/encsections.js';
import { DICT, LANGS } from '../js/i18n.js';

test('энциклопедия: разделы без хронологии', () => {
  assert.deepEqual(SECTIONS, ['organizations', 'units', 'buildings', 'items', 'resources', 'geology', 'cults', 'skills', 'actions']);
  assert.ok(!ALL.some((k) => /chron/.test(k)));
});

test('энциклопедия: подписи на всех языках', () => {
  for (const { code } of LANGS) {
    for (const k of [...ALL, 'title', 'pageTitle', 'sections', 'back', 'toMap', 'empty']) assert.ok(DICT[code][`enc.${k}`], `${code} enc.${k}`);
  }
});

test('энциклопедия: раздел из адреса', () => {
  assert.equal(sectionFromPath('/encyclopedia'), null);
  assert.equal(sectionFromPath('/encyclopedia/units'), 'units');
  assert.equal(sectionFromPath('/encyclopedia/units/'), 'units');
  assert.equal(sectionFromPath('/encyclopedia/chronology'), null);
  assert.equal(sectionFromPath('/encyclopedia/units/x'), null);
});

test('энциклопедия: статьи о шести рудах на всех языках', async () => {
  const { ARTICLES, ORES } = await import('../js/encarticles.js');
  assert.deepEqual(ORES, ['iron', 'copper', 'tin', 'lead', 'silver', 'gold']);
  for (const { code } of LANGS) for (const k of ARTICLES.resources) {
    assert.ok(DICT[code][k], `${code} ${k}`);
    assert.ok(DICT[code][`${k}.text`]?.length > 80, `${code} ${k}.text`);
  }
  assert.match(DICT.ru['ore.iron.text'], /рыжими ржавыми пятнами/);
});

test('энциклопедия: дерево разделов, адреса и тексты на всех языках', async () => {
  const { TREE, parsePath, firstSentence } = await import('../js/enctree.js');
  assert.deepEqual(TREE.geology.subs.map((s) => s.key), ['plains', 'mountains', 'water', 'shores']);
  const terrains = TREE.geology.subs.flatMap((s) => s.items.map((i) => i.key));
  assert.equal(new Set(terrains).size, 17);
  for (const { code } of LANGS) {
    for (const [sec, node] of Object.entries(TREE)) {
      assert.ok(DICT[code][node.intro], `${code} ${sec} intro`);
      for (const s of node.subs) {
        assert.ok(DICT[code][`enc.sub.${s.key}`], `${code} sub ${s.key}`);
        for (const i of s.items) { assert.ok(DICT[code][i.title], `${code} ${i.title}`); assert.ok(DICT[code][i.text], `${code} ${i.text}`); }
      }
    }
  }
  assert.equal(parsePath('/encyclopedia/geology/mountains/granite').item.key, 'granite');
  assert.equal(parsePath('/encyclopedia/geology/mountains/xyz').path, '/encyclopedia/geology/mountains');
  assert.equal(parsePath('/encyclopedia/units/x').path, '/encyclopedia/units');
  assert.equal(parsePath('/encyclopedia/chronology').path, '/encyclopedia');
  assert.equal(firstSentence('Flat land. More text.'), 'Flat land.');
  assert.equal(firstSentence('Гранитные горы: твёрдая порода. Ещё.', 'Гранитные горы'), 'Твёрдая порода.');
});

test('энциклопедия: картинки предметов существуют', async () => {
  const { existsSync } = await import('node:fs');
  const { TREE } = await import('../js/enctree.js');
  for (const node of Object.values(TREE)) for (const s of node.subs) for (const i of s.items) {
    for (const u of [i.img, i.thumb]) if (u) assert.ok(existsSync(new URL(`..${u}`, import.meta.url)), u);
  }
});

test('энциклопедия: ссылки «[…]» со страницы клетки находят статью для окна', async () => {
  const { encUrl, parsePath } = await import('../js/enctree.js');
  for (const [k, kind] of [['square'], ['meadow'], ['granite'], ['oak', 'trees']]) {
    const url = encUrl(k, kind);
    if (!url) continue; // породы деревьев зависят от данных
    assert.equal(parsePath(url).item.key, k, url);
  }
  assert.ok(encUrl('square'));
});

test('энциклопедия: у каждой статьи с кодом картинки есть значок в enc-img', async () => {
  const { readFileSync, readdirSync, existsSync } = await import('node:fs');
  const dir = new URL('../enc/ru/', import.meta.url);
  let n = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'meta.json')) {
    for (const x of JSON.parse(readFileSync(new URL(f, dir)))) if (x.c) {
      n++;
      assert.ok(existsSync(new URL(`../enc-img/icon/${x.c}.webp`, import.meta.url)), x.c);
      if (x.p) assert.ok(existsSync(new URL(`../enc-img/photo/${x.c}.${x.p}`, import.meta.url)), x.c);
    }
  }
  assert.ok(n > 1300, `значков в списках: ${n}`);
});

test('энциклопедия: правила под гексы — шесть соседей, без «участка» вместо клетки (tools/enc50/hexgrid.py)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const words = { ru: [/с севера, востока, юга или запада/, /свободный участок/, /развитие участка/], en: [/north, east, south or west/, /free plot/, /plot development/], uk: [/півночі, сходу, півдня або заходу/, /вільна ділянка/, /розвиток ділянки/] };
  const road = { ru: 'шести соседних гексов', en: 'six neighbouring hexes', uk: 'шести сусідніх гексів' };
  for (const lang of ['en', 'uk', 'ru']) {
    const dir = new URL(`../enc/${lang}/a/`, import.meta.url);
    let roads = 0;
    for (const f of readdirSync(dir)) {
      const s = readFileSync(new URL(f, dir), 'utf8');
      for (const w of words[lang]) assert.ok(!w.test(s), `${lang}/${f}: ${w}`);
      if (s.includes(road[lang])) roads++;
    }
    assert.ok(roads >= 20, `${lang}: статей с дорогой на соседнем гексе ${roads}`);
    assert.match(readFileSync(new URL('notation-units.json', dir), 'utf8'), lang === 'en' ? /six neighbours/ : lang === 'uk' ? /Сусідів у гекса шість/ : /Соседей у гекса шесть/);
  }
});

test('энциклопедия: статей со сторонами север и юг нет, повёрнутые — на месте (автор, 01.01.2027)', async () => {
  const { existsSync } = await import('node:fs');
  const a = (lang, k) => existsSync(new URL(`../enc/${lang}/a/${k}.json`, import.meta.url));
  for (const lang of ['en', 'uk', 'ru']) {
    for (const k of ['north-gate', 'north-quarter', 'south-fork', 'north-south-street', 'north-to-southwest-street', 'south-to-northeast-street', 'north-south-boom', 'north-wall', 'south-arcades'])
      assert.ok(!a(lang, k), `${lang}: ${k}`);
    for (const k of ['northeast-wall', 'southeast-arcades', 'northeast-arcades-with-passage', 'southwest-arcades-with-passage', 'northeast-to-southeast-street', 'northwest-to-southwest-street', 'northeast-southwest-dormitory', 'northeast-southwest-backyards'])
      assert.ok(a(lang, k), `${lang}: ${k}`);
  }
});
