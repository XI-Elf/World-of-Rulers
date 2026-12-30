// Порядок организаций в энциклопедии: от простой к высокой (js/encorder.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORDER } from '../js/encorder.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../enc/${f}`, import.meta.url), 'utf8'));

test('порядок организаций: названа каждая и по одному разу', () => {
  const list = json('ru/organizations.json');
  for (const [sub, keys] of Object.entries(ORDER)) {
    assert.deepEqual([...keys].sort(), list.filter((x) => x.s === sub).map((x) => x.k).sort(), sub);
  }
});

test('порядок организаций: повышение ведёт только вверх по списку', () => {
  let checked = 0;
  for (const [sub, keys] of Object.entries(ORDER)) for (const to of keys) {
    const { h } = json(`ru/a/${to}.json`);
    for (const [, part] of h.matchAll(/улучшение возможно в следующих типах организаций: (.*?)\./g)) {
      for (const [, from] of part.matchAll(new RegExp(`/organizations/${sub}/([a-z0-9-]+)"`, 'g'))) {
        if (from === 'grand-temple' && to === 'diocese') continue; // епархия и Великий храм повышаются друг в друга
        assert.ok(keys.indexOf(from) < keys.indexOf(to), `${from} → ${to}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 50, `проверено повышений: ${checked}`);
});

test('порядок организаций: список на странице одинаков на всех языках', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => ({ ok: true, json: async () => json(u.replace('/enc/', '')) });
  try {
    const { dataItems } = await import('../js/encdata.js');
    for (const lang of ['ru', 'uk', 'en']) for (const [sub, keys] of Object.entries(ORDER)) {
      assert.deepEqual((await dataItems('organizations', sub, lang)).map((x) => x.key), keys, `${lang} ${sub}`);
    }
  } finally { globalThis.fetch = real; }
});
