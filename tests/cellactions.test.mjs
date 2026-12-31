// Вкладки действий и журнал на странице клетки (js/cellactions.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_TABS, ACT_STRINGS, tabsHtml, logHtml, logTime } from '../js/cellactions.js';
import '../js/unitstrings.js';
import '../js/pawnstrings.js'; // time.today
import { setLang } from '../js/i18n.js';

test('шесть вкладок автора по порядку, выбрана одна', () => {
  setLang('ru');
  const html = tabsHtml('train');
  assert.deepEqual([...html.matchAll(/data-tip="([^"]+)"/g)].map((m) => m[1]),
    ['Различные действия', 'Строительство', 'Производство ресурсов', 'Обучение', 'Титулы и организации', 'Публичные выступления']);
  assert.equal(html.match(/aria-selected="true"/g).length, 1);
  assert.match(html, /data-act="train"[^>]*aria-selected="true"/);
  assert.equal(html.match(/<svg/g).length, ACT_TABS.length);
});

test('тексты есть на всех языках', () => {
  const keys = Object.keys(ACT_STRINGS.en).sort();
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(ACT_STRINGS[l]).sort(), keys, l);
  for (const k of ACT_TABS.slice(1)) assert.ok(ACT_STRINGS.en[`acts.${k}.none`], k);
});

test('время записи: сегодня, вчера, дата с годом', () => {
  setLang('ru');
  const now = new Date(2026, 11, 25, 11, 0, 0);
  assert.equal(logTime(new Date(2026, 11, 25, 9, 6, 13), now), 'Сегодня 09:06:13');
  assert.equal(logTime(new Date(2026, 11, 24, 23, 59, 59), now), 'Вчера 23:59:59');
  assert.match(logTime(new Date(2026, 11, 14, 17, 23, 41), now), /^14 дек\. 2026.* 17:23:41$/);
});

test('журнал: события, пустой, недоступный; имена экранируются', () => {
  setLang('ru');
  const at = '2026-12-25T07:06:13Z';
  const html = logHtml([{ at, kind: 'arrive', lord: 7, name: 'Ada<b>' }, { at, kind: 'found', lord: 7, name: 'Ada', settlement: 3, title: 'Reedstead' }, { at, kind: 'later', lord: 1, name: 'X' }]);
  assert.match(html, /Прибытие: <a href="\/lord\/7">Ада&lt;б&gt;<\/a>\./); // имя на русском сайте — кириллицей (js/translit.js)
  assert.match(html, /Основано поселение <a href="\/settlement\/3">Ридстед<\/a>/);
  assert.equal(html.match(/<li>/g).length, 2, 'неизвестный вид события пропускается');
  assert.match(logHtml([]), /ничего не произошло/);
  assert.match(logHtml('away'), /пока на нём стоит ваш персонаж/);
});

test('журнал: отбытие и законченная постройка, на трёх языках; пустой — за неделю', () => {
  const at = '2026-12-31T07:06:13Z', ev = [{ at, kind: 'depart', lord: 7, name: 'Ada' }, { at, kind: 'built', lord: 7, name: 'Ada', settlement: 3, title: 'Reed', building: 'market' }];
  for (const [lang, depart, built] of [['ru', /Отбытие: /, /Здание построено: /], ['uk', /Відбуття: /, /Споруду збудовано: /], ['en', /Departure of /, /Building completed: /]]) {
    setLang(lang);
    const html = logHtml(ev);
    assert.match(html, depart); assert.match(html, built);
    assert.equal(html.match(/<li>/g).length, 2);
  }
  setLang('ru');
  assert.match(logHtml([]), /За последнюю неделю/);
});
