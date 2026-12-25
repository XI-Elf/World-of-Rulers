import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, STRINGS, BEFORE, AFTER } from '../js/firststeps.js';

test('first steps: every text in EN, UK and RU', () => {
  const keys = Object.keys(STRINGS.en).sort();
  for (const l of ['uk', 'ru']) assert.deepEqual(Object.keys(STRINGS[l]).sort(), keys, l);
  for (const k of [...BEFORE, ...AFTER]) assert.ok(keys.includes(k));
});

test('before the first settlement: letter once, hints 1–3 one by one, can be hidden', () => {
  assert.deepEqual(plan({}, []), { letter: true, stage: 'before', step: 0, hints: BEFORE });
  assert.equal(plan({ letter: true }, []).letter, false);
  assert.equal(plan({ letter: true, before: 2 }, []).step, 2);
  assert.equal(plan({ letter: true, before: 9 }, []).step, 2);
  assert.deepEqual(plan({ letter: true, hidden: true }, []).hints, []);
});

test('after founding: hints 4–5 only for players who started with the hints, then nothing', () => {
  const mine = [{ id: 1, name: 'Arvelstead' }];
  assert.deepEqual(plan({ started: true }, mine).hints, AFTER);
  assert.equal(plan({ started: true, after: 1 }, mine).step, 1);
  assert.deepEqual(plan({ started: true, after: 2 }, mine).hints, []);
  assert.deepEqual(plan({}, mine).hints, [], 'old players with domains see nothing');
  assert.equal(plan({}, mine).letter, false);
});
