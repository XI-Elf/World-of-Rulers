// «Что нового» (js/news.js): записи на трёх языках, что новое для игрока и что показать в окне после входа.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEWS, STRINGS, unseen, forPopup, markSeen, entryText, FRESH_DAYS } from '../js/news.js';
import { LANGS } from '../js/i18n.js';

const day = (iso) => Date.parse(`${iso}T12:00:00Z`);

test('записи: уникальные id, даты по убыванию, тексты на всех языках', () => {
  assert.equal(new Set(NEWS.map((n) => n.id)).size, NEWS.length);
  for (let i = 1; i < NEWS.length; i++) assert.ok(NEWS[i - 1].date >= NEWS[i].date, `${NEWS[i].id}: новые записи — в начале`);
  for (const n of NEWS) {
    assert.match(n.id, /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/);
    assert.ok(n.id.startsWith(n.date), n.id);
    assert.equal(typeof n.important, 'boolean');
    const parts = (x) => [!!x.why, !!x.todo, x.text.length].join();
    for (const { code } of LANGS) {
      const x = n[code];
      assert.ok(x?.title && x.text?.length, `${n.id} ${code}`);
      assert.equal(parts(x), parts(n.en), `${n.id} ${code}: те же части, что в английском`);
      for (const s of [x.title, ...x.text, x.why ?? '', x.todo ?? '']) assert.doesNotMatch(s, /[<>]/, `${n.id} ${code}: без разметки`);
    }
  }
});

test('подписи на всех языках', () => {
  for (const { code } of LANGS) for (const k of Object.keys(STRINGS.en)) assert.ok(STRINGS[code][k], `${code} ${k}`);
});

const N = [
  { id: '2026-12-25-b', date: '2026-12-25', important: false },
  { id: '2026-12-24-a', date: '2026-12-24', important: true },
  { id: '2026-11-01-old', date: '2026-11-01', important: true },
];

test('впервые на устройстве: новыми считаются записи за последние дни', () => {
  assert.deepEqual(unseen(null, day('2026-12-26'), N).map((n) => n.id), ['2026-12-25-b', '2026-12-24-a']);
  assert.deepEqual(unseen(null, day('2026-12-24') + FRESH_DAYS * 86_400_000, N).map((n) => n.id), ['2026-12-25-b']);
});

test('виденные записи больше не новые; окно показывает только важные', () => {
  assert.deepEqual(unseen(['2026-12-25-b'], 0, N).map((n) => n.id), ['2026-12-24-a', '2026-11-01-old']);
  assert.deepEqual(forPopup(null, day('2026-12-26'), N).map((n) => n.id), ['2026-12-24-a']);
  assert.deepEqual(forPopup(['2026-12-24-a', '2026-11-01-old'], day('2026-12-26'), N), []);
});

test('отметка прочитанного: без повторов, только существующие записи, старые остаются прочитанными', () => {
  assert.deepEqual(markSeen(['2026-12-25-b', 'gone'], ['2026-12-25-b', '2026-12-24-a'], N), ['2026-12-25-b', '2026-12-24-a']);
  const first = markSeen(null, ['2026-12-24-a'], N, day('2026-12-26'));
  assert.ok(first.includes('2026-12-24-a'));
  assert.ok(!first.includes('2026-12-25-b'), 'непрочитанная свежая запись остаётся новой');
  assert.ok(first.includes('2026-11-01-old'), 'старая запись считается прочитанной');
});

test('текст записи: нет перевода — английский', () => {
  assert.equal(entryText({ en: { title: 'A' } }, 'uk').title, 'A');
});

test('страницы не переводит переводчик браузера: у игры свои три языка', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.html'))) {
    const s = readFileSync(new URL(f, dir), 'utf8');
    assert.match(s, /<html [^>]*translate="no"/, f);
    assert.match(s, /<meta name="google" content="notranslate">/, f);
  }
});
