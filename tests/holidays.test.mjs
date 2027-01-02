// Праздники альманаха по обычному календарю (js/holidays.js, data/holidays.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { easter, datesIn, isToday, nextDate, dateText } from '../js/holidays.js';

const iso = (d) => d.toISOString().slice(0, 10);
const RULES = JSON.parse(readFileSync(new URL('../data/holidays.json', import.meta.url)));

test('Пасха', () => {
  assert.equal(iso(easter(2027)), '2027-03-28');
  assert.equal(iso(easter(2025)), '2025-04-20');
  assert.equal(iso(easter(2024)), '2024-03-31');
});

test('правила дат', () => {
  assert.deepEqual(datesIn('12-25', 2027).map(iso), ['2027-12-25']);
  assert.deepEqual(datesIn('easter-47', 2027).map(iso), ['2027-02-09']); // Жирный вторник
  assert.deepEqual(datesIn('nth:4:3:11', 2027).map(iso), ['2027-11-25']); // 4-й четверг ноября
  assert.deepEqual(datesIn('nth:-1:4:05', 2027).map(iso), ['2027-05-28']); // последняя пятница мая
  assert.deepEqual(datesIn('friday13', 2027).map(iso), ['2027-08-13']);
  assert.deepEqual(datesIn('чепуха', 2027), []);
});

test('сегодня и ближайший день — по игровому дню (UTC)', () => {
  const now = new Date('2027-01-06T23:30:00Z');
  assert.ok(isToday('01-06', now));
  assert.ok(!isToday('01-06', new Date('2027-01-07T00:10:00Z')));
  assert.equal(iso(nextDate('01-01', now)), '2028-01-01');
  assert.equal(dateText('12-25', (k) => k, 'ru-RU', now), '25 декабря');
});

test('у каждого праздника альманаха понятное правило и есть статья', () => {
  const list = JSON.parse(readFileSync(new URL('../enc/ru/almanac.json', import.meta.url))).filter((x) => x.s === 'holidays');
  for (const [k, r] of Object.entries(RULES)) {
    assert.ok(datesIn(r, 2027).length, `${k}: ${r}`);
    assert.ok(list.some((x) => x.k === k), `нет статьи ${k}`);
  }
  assert.ok(existsSync(new URL('../docs/holidays-sources.json', import.meta.url)));
  assert.ok(list.length - Object.keys(RULES).length <= 2); // без даты только День молитвы и День открытых дверей
});
