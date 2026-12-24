// Сохранённый выбор игрока важнее страны.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: (k) => (k === 'wor-lang' ? 'en' : null), setItem() {} };
globalThis.document = { cookie: 'wor-cc=RU' };
const { getLang } = await import('../js/i18n.js');
delete globalThis.document;

test('выбран английский, страна RU — остаётся английский', () => assert.equal(getLang(), 'en'));
