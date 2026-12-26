// Язык по стране: Украина — украинский, СНГ — русский, остальные — английский; выбор игрока важнее.
import test from 'node:test';
import assert from 'node:assert/strict';
import { langForCountry } from '../js/i18n.js';
import middleware from '../middleware.js';

test('язык по стране', () => {
  assert.equal(langForCountry('UA'), 'uk');
  for (const c of ['RU', 'BY', 'KZ', 'KG', 'TJ', 'UZ', 'AM', 'AZ', 'ru']) assert.equal(langForCountry(c), 'ru', c);
  for (const c of ['GE', 'TM', 'MD', 'PL', 'US', 'DE', '', null, undefined, 'XX']) assert.equal(langForCountry(c), 'en', String(c));
});

const req = (cc, cookie = '') => ({ headers: new Map([['x-vercel-ip-country', cc], ['cookie', cookie]]) });

test('middleware: ставит куку страны и пропускает запрос дальше', () => {
  const r = middleware(req('UA'));
  assert.equal(r.headers.get('x-middleware-next'), '1');
  assert.match(r.headers.get('set-cookie'), /^wor-cc=UA; Path=\//);
});

test('middleware: та же страна в куке — куку не переписывает; без страны — ничего', () => {
  assert.equal(middleware(req('UA', 'a=1; wor-cc=UA')).headers.get('set-cookie'), null);
  assert.match(middleware(req('PL', 'wor-cc=UA')).headers.get('set-cookie'), /wor-cc=PL/);
  assert.equal(middleware(req('')).headers.get('set-cookie'), null);
});
