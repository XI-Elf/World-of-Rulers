import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BAD_WORDS, BAD_TLDS, OK_PARTS, badHost, badLinks, hideBadLinks } from '../js/forumlinks.js';

test('сайты для взрослых, казино и ставки узнаются', () => {
  for (const h of ['pornhub.com', 'www.xvideos.com', 'XHamster.com', 'onlyfans.com', 'm.chaturbate.com', 'joycasino.ru',
    'casino-royal.net', '1xbet.com', 'bet365.com', 'pin-up.casino', 'site.xxx', 'any.bet', 'top-slots.online', 'parimatch.ua']) {
    assert.ok(badHost(h), h);
  }
});

test('обычные сайты не трогаем', () => {
  for (const h of ['world-of-rulers.vercel.app', 'discord.gg', 'en.wikipedia.org', 'youtube.com', 'github.com', 'alphabet.com',
    'essex.ac.uk', 'sussex.gov.uk', 'middlesex.edu', 'better.com', 'example.com']) {
    assert.ok(!badHost(h), h);
  }
});

test('ссылки в тексте: со схемой и без, с путём', () => {
  assert.deepEqual(badLinks('Тест\nhttps://pornhub.com/\nЭнциклопедия'), ['pornhub.com']);
  assert.deepEqual(badLinks('заходите на www.joycasino.ru/bonus?x=1, там весело'), ['www.joycasino.ru']);
  assert.deepEqual(badLinks('Привет. Карта на https://world-of-rulers.vercel.app/map и discord.gg/abc'), []);
  assert.deepEqual(badLinks('15.Нужна возможность, т.е. файл forum.js'), []);
  assert.deepEqual(badLinks('pornhub.com и PornHub.com'), ['pornhub.com']);
  assert.deepEqual(badLinks(''), []);
  assert.deepEqual(badLinks(null), []);
});

test('почта и часть слова — не ссылка', () => {
  assert.deepEqual(badLinks('пишите me@casino.com'), []);
  assert.deepEqual(badLinks('абвpornhub.com'), []);
});

test('в показе запретная ссылка заменяется целиком, остальное как было', () => {
  assert.equal(hideBadLinks('Тест\nhttps://pornhub.com/video?x=1.\nдалее', '[убрано]'), 'Тест\n[убрано].\nдалее');
  assert.equal(hideBadLinks('см. https://world-of-rulers.vercel.app/map', '[убрано]'), 'см. https://world-of-rulers.vercel.app/map');
});

test('списки в базе совпадают со списками страницы', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const name = readdirSync(dir).filter((f) => f.endsWith('_forum_links.sql')).sort().pop(); // последняя редакция списка
  assert.ok(name, 'миграция forum_links');
  const sql = readFileSync(new URL(name, dir), 'utf8');
  assert.ok(sql.includes(`'${BAD_WORDS.join('|')}'`), 'слова');
  assert.ok(sql.includes(`(${BAD_TLDS.join('|')})$'`), 'окончания');
  assert.ok(sql.includes(`'${OK_PARTS.join('|')}'`), 'исключения');
  for (const w of BAD_WORDS) assert.match(w, /^[a-z0-9-]+$/, w);
});
