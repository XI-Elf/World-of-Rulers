import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TREES, fieldTreeUrl } from '../js/trees.js';

test('у каждой породы есть фото большого гекса для всех семи возрастов', () => {
  for (const k of Object.keys(TREES)) for (let s = 1; s <= 7; s++) {
    assert.ok(existsSync(new URL(`..${fieldTreeUrl(k, s)}`, import.meta.url)), `${k} ${s}`);
  }
});
