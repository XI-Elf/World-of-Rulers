// Геология на карте — только для администратора (js/geomode.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mountGeoMode } from '../js/geomode.js';

function setup(id, me) {
  let click, change;
  const view = { showGeology: false, setGeology(on) { this.showGeology = on; } };
  const button = { hidden: true, classList: { toggle() {} }, addEventListener: (_, f) => { click = f; } };
  const account = { user: id && { id }, forum: { me: () => me(account) }, onChange: (f) => { change = f; } };
  return { view, button, account, click: () => click(), change: () => change(), ready: mountGeoMode({ view, button, account }) };
}

test('в разметке кнопка геологии скрыта', () => {
  assert.match(readFileSync(new URL('../map.html', import.meta.url), 'utf8'), /<button data-geology hidden /);
});

test('игрок, гость и ошибка сервера: кнопки нет, слой не включается', async () => {
  for (const s of [setup('a', async () => ({ moderator: false })), setup(null, async () => ({ moderator: true })), setup('a', async () => { throw new Error('offline'); }), setup('a', async () => null)]) {
    await s.ready; s.click();
    assert.equal(s.button.hidden, true); assert.equal(s.view.showGeology, false);
  }
});

test('администратор включает слой; вошёл другой игрок — слой гаснет', async () => {
  const s = setup('admin', async (a) => ({ moderator: a.user.id === 'admin' }));
  await s.ready;
  assert.equal(s.button.hidden, false);
  s.click(); assert.equal(s.view.showGeology, true);
  await s.change(); assert.equal(s.view.showGeology, true, 'обновление токена слой не гасит');
  s.account.user = { id: 'other' }; await s.change();
  assert.equal(s.view.showGeology, false); assert.equal(s.button.hidden, true);
});
