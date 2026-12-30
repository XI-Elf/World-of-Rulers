// Статьи справочника автора в энциклопедии: файлы enc/ (tools/enc50/build.py) и js/encdata.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const json = (f) => JSON.parse(readFileSync(`${root}/enc/${f}`, 'utf8'));
const LANGS = ['en', 'uk', 'ru'];

test('справочник: те же статьи на трёх языках, у каждой есть файл', async () => {
  const { DATA_SUBS } = await import('../js/encdata.js');
  const total = {};
  for (const lang of LANGS) {
    let n = 0;
    for (const [sec, subs] of Object.entries(DATA_SUBS)) {
      const list = json(`${lang}/${sec}.json`);
      for (const x of list) {
        assert.ok(subs.includes(x.s), `${lang} ${sec} ${x.k}: подраздел ${x.s}`);
        assert.ok(x.t, `${lang} ${x.k}: название`);
        assert.ok(existsSync(`${root}/enc/${lang}/a/${x.k}.json`), `${lang} ${x.k}: файл статьи`);
      }
      n += list.length;
    }
    total[lang] = n;
  }
  assert.equal(total.en, total.ru); assert.equal(total.uk, total.ru);
  assert.ok(total.ru > 1400, `статей ${total.ru}`);
  assert.deepEqual(readdirSync(`${root}/enc/ru/a`).sort(), readdirSync(`${root}/enc/en/a`).sort());
});

test('справочник: переводы без русского текста, ссылки ведут на существующие статьи', async () => {
  const { TREE } = await import('../js/enctree.js');
  await import('../js/encdata.js');
  const known = new Set();
  for (const [sec, node] of Object.entries(TREE)) for (const s of node.subs) for (const i of s.items) known.add(`/encyclopedia/${sec}/${s.key}/${i.key}`);
  for (const sec of Object.keys(TREE)) {
    try { for (const x of json(`ru/${sec}.json`)) known.add(`/encyclopedia/${sec}/${x.s}/${x.k}`); } catch { /* раздела нет */ }
  }
  known.add('/encyclopedia/skills/skills');
  for (const lang of LANGS) {
    for (const f of readdirSync(`${root}/enc/${lang}/a`)) {
      const { h } = json(`${lang}/a/${f}`);
      for (const [, href] of h.matchAll(/href="([^"]+)"/g)) assert.ok(known.has(href), `${lang} ${f}: ${href}`);
      const plain = h.replace(/<[^>]+>/g, '');
      if (lang === 'en') assert.doesNotMatch(plain, /[А-Яа-яЁё]/, `${lang} ${f}`);
      if (lang === 'uk') assert.doesNotMatch(plain, /[ЫыЭэЪъЁё]/, `${lang} ${f}`);
      assert.doesNotMatch(h, /⟦|\x00|\x01/, `${lang} ${f}: метки`);
    }
  }
});

test('справочник: нет богов другой игры и фэнтези (решение автора 29.12.2026)', () => {
  for (const lang of LANGS) for (const f of readdirSync(`${root}/enc/${lang}/a`)) {
    const { h, t } = json(`${lang}/a/${f}`);
    assert.doesNotMatch(`${t} ${h}`, /Байгон|Ургос|Финдус|Baighon|Urgos|Fyndus|Дракон|Зомби|Dragon|Zombie|Палантир|Palantir|Эндшпил|Endgame|токен|token|премиум|premium|Телепати|Telepath/i, `${lang} ${f}`);
  }
});

test('справочник: у каждого подраздела есть подпись на трёх языках', async () => {
  const { DATA_SUBS } = await import('../js/encdata.js');
  const { DICT } = await import('../js/i18n.js');
  for (const lang of LANGS) for (const subs of Object.values(DATA_SUBS)) for (const k of subs) assert.ok(DICT[lang][`enc.sub.${k}`], `${lang} ${k}`);
});

test('справочник: адрес статьи разбирается как статья подраздела', async () => {
  const { parsePath } = await import('../js/enctree.js');
  await import('../js/encdata.js');
  const p = parsePath('/encyclopedia/items/tools/axes');
  assert.equal(p.sub.key, 'tools'); assert.equal(p.slug, 'axes'); assert.equal(p.path, '/encyclopedia/items/tools/axes');
  assert.equal(parsePath('/encyclopedia/items/tools/<x>').path, '/encyclopedia/items/tools');
});
