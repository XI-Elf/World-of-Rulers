// Страница: язык из куки страны, пока игрок сам не выбрал; выбор игрока запоминается и важнее страны.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.document = { cookie: 'x=1; wor-cc=UA' };
const i18n = await import('../js/i18n.js');
delete globalThis.document; // setLang без DOM: только словарь и хранилище

test('кука UA и нет выбора — украинский', () => assert.equal(i18n.getLang(), 'uk'));

test('выбор игрока запоминается, даже если совпал с языком по стране', () => {
  i18n.setLang('uk');
  assert.equal(store.get('wor-lang'), 'uk');
  i18n.setLang('en');
  assert.equal(i18n.getLang(), 'en');
  assert.equal(store.get('wor-lang'), 'en');
});
