import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ownPath, inlineParts, textBlocks, withoutQuotes, quoteOf, detectLang, relWhen } from '../js/forumtext.js';
import { FORUM_STRINGS } from '../js/forumstrings.js';

test('форум: живые только ссылки на свой сайт, энциклопедия помечена', () => {
  assert.equal(ownPath('https://world-of-rulers.vercel.app/map?x=1#a'), '/map?x=1#a');
  for (const u of ['https://pornhub.com/', 'https://world-of-rulers.vercel.app.evil.test/', 'https://u:p@world-of-rulers.vercel.app/', 'javascript:alert(1)', 'https://world-of-rulers.vercel.app:8080/'])
    assert.equal(ownPath(u), null, u);
  const s = 'Тест\nhttps://world-of-rulers.vercel.app/encyclopedia/organizations/power/hamlet.\nhttps://pornhub.com/02900E01000N 02900E01000N';
  const parts = inlineParts(s);
  assert.equal(parts.map((p) => p.text).join(''), s);
  assert.deepEqual(parts.filter((p) => p.href).map((p) => [p.href, p.enc]), [
    ['/encyclopedia/organizations/power/hamlet', '/encyclopedia/organizations/power/hamlet'], ['/map/02900E01000N', undefined]]);
  assert.equal(inlineParts('https://preview.test/forum', ['preview.test'])[0].href, '/forum');
});

test('форум: цитаты блоками, цитата для ответа', () => {
  assert.deepEqual(textBlocks('> Bars #12:\n> a\n>b\nтекст\n> c'), [
    { quote: true, text: 'a\nb', cite: { name: 'Bars', post: 12 } }, { quote: false, text: 'текст' }, { quote: true, text: 'c', cite: null }]);
  assert.equal(quoteOf('Bars', 3, 'один\n> два\n'), '> Bars #3:\n> один\n> два');
  assert.equal(withoutQuotes('> Bars #1:\n> старое\nновое'), 'новое');
  const [q] = textBlocks(quoteOf('Bars', 3, 'x'));
  assert.deepEqual(q.cite, { name: 'Bars', post: 3 });
});

test('форум: язык темы по тексту', () => {
  assert.equal(detectLang('Привіт, як справи у вашому домі?'), 'uk');
  assert.equal(detectLang('Привет, как дела? Вы где?'), 'ru');
  assert.equal(detectLang('Hello, lords of the realm'), 'en');
  assert.equal(detectLang('Как дела'), null); // общих для двух языков букв не хватает
  assert.equal(detectLang('ок https://world-of-rulers.vercel.app/encyclopedia'), null);
});

test('форум: «только что», минуты, сегодня, вчера, дата', () => {
  const now = new Date(2026, 11, 31, 17, 30).getTime();
  const at = (h, m, d = 31) => new Date(2026, 11, d, h, m).toISOString();
  assert.deepEqual(relWhen(at(17, 29, 31).replace(/:00\.000Z$/, ':30.000Z'), now).kind, 'now');
  assert.deepEqual(relWhen(at(17, 27), now), { kind: 'min', minutes: 3 });
  assert.deepEqual(relWhen(at(14, 17), now), { kind: 'today', time: '14:17' });
  assert.deepEqual(relWhen(at(14, 17, 30), now), { kind: 'yesterday', time: '14:17' });
  assert.deepEqual(relWhen(at(14, 17, 29), now), { kind: 'date' });
  assert.deepEqual(relWhen('nonsense', now), { kind: 'date' });
});

test('форум: новые подписи на трёх языках и используются', async () => {
  const js = await readFile(new URL('../js/forum.js', import.meta.url), 'utf8');
  for (const k of ['forum.newIn', 'forum.crumbs', 'forum.justNow', 'forum.quote', 'forum.quote.tip', 'forum.wrote']) {
    for (const l of ['en', 'uk', 'ru']) assert.ok(FORUM_STRINGS[l][k], `${l} ${k}`);
    assert.ok(js.includes(`'${k}'`), k);
  }
  assert.ok(js.includes('forum.${r.kind}'));
});

test('форум: в forum.js нет своих имён, закрывающих window.history и location', async () => {
  const js = await readFile(new URL('../js/forum.js', import.meta.url), 'utf8');
  for (const name of ['history', 'location', 'navigator'])
    assert.ok(!new RegExp(`(?:function|const|let|var)\\s+${name}\\b`).test(js), name);
});

test('форум: жирный и курсив, кнопки панели', async () => {
  const { emphasis, applyFormat } = await import('../js/forumtext.js');
  assert.equal(emphasis('a **b c** d *e* f'), 'a <b>b c</b> d <i>e</i> f');
  for (const s of ['2*3*4', '** x**', '**', 'a*b']) assert.equal(emphasis(s), s, s);
  assert.deepEqual(applyFormat('b', 'hello world', 6, 11), { value: 'hello **world**', start: 8, end: 13 });
  assert.deepEqual(applyFormat('i', 'ab', 1, 1), { value: 'a**b', start: 2, end: 2 });
  assert.equal(applyFormat('q', 'a\nb\nc', 2, 3).value, 'a\n> b\nc');
  assert.equal(applyFormat('link', 'see ', 4, 4).value, 'see https://world-of-rulers.vercel.app/');
  assert.equal(applyFormat('link', 'see /map', 4, 8).value, 'see https://world-of-rulers.vercel.app/map');
});
