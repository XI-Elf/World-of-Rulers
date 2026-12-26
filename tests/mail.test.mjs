// Почта между персонажами и особые портреты (миграция 0018): разбор адреса, язык писем игры, коды ошибок, рисунок портрета.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccount } from '../js/account.js';
import { letterText, mailView, guessOf, markExact } from '../js/mailpage.js';
import { MAIL_STRINGS, mailError } from '../js/mailstrings.js';
import { specialLook, decodeLook, LOOK_RE } from '../js/lordlook.js';
import { lordMiniature, lordPortrait } from '../js/lordart.js';

test('почта: раздел по адресу', () => {
  assert.deepEqual(mailView(''), { box: 'in' });
  assert.deepEqual(mailView('#in'), { box: 'in' });
  assert.deepEqual(mailView('#out'), { box: 'out' });
  assert.deepEqual(mailView('#new'), { compose: true });
  assert.deepEqual(mailView('#new=12'), { compose: true, to: 12 });
  assert.deepEqual(mailView('#m7'), { letter: 7 });
  assert.deepEqual(mailView('#m7x'), { box: 'in' });
});

test('почта: письмо игры на языке игрока, письмо игрока как написано', () => {
  const game = { from_game: true, subject: 'S', body: 'B', i18n: { en: { subject: 'E', body: 'eb' }, uk: { subject: 'У', body: 'уб' }, ru: { subject: 'Р', body: 'рб' } } };
  assert.deepEqual(letterText(game, 'ru'), { subject: 'Р', body: 'рб' });
  assert.deepEqual(letterText(game, 'uk'), { subject: 'У', body: 'уб' });
  assert.deepEqual(letterText({ from_game: false, subject: 'Hi', preview: 'p' }, 'ru'), { subject: 'Hi', body: 'p' });
});

test('почта: все подписи на трёх языках, коды ошибок сервера', () => {
  const keys = Object.keys(MAIL_STRINGS.en).sort();
  assert.deepEqual(Object.keys(MAIL_STRINGS.uk).sort(), keys);
  assert.deepEqual(Object.keys(MAIL_STRINGS.ru).sort(), keys);
  assert.equal(mailError('mail_rate'), 'mail.err.rate');
  assert.equal(mailError('mail_whatever'), 'mail.err.server');
});

test('почта: ошибка сервера «mail: код» → AccountError mail_код', async () => {
  const storage = new Map([['wor.session', JSON.stringify({ access_token: 't', refresh_token: 'r', expires_at: Date.now() + 1e7, user: { id: 'u' } })]]);
  const fetch = async () => new Response(JSON.stringify({ message: 'mail: self' }), { status: 400 });
  const acc = createAccount({ url: 'https://x.supabase.co', key: 'k', fetch, storage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) } });
  await assert.rejects(acc.mail.send(1, 's', 'b'), (e) => e.code === 'mail_self');
});

test('особые портреты: код x.., картинки assets/portraits, игрок не выбирает их при регистрации', () => {
  assert.ok(specialLook('x01') && specialLook('x02'));
  assert.equal(specialLook('x99'), null);
  assert.equal(decodeLook('x01'), null);
  assert.equal(LOOK_RE.test('x01'), false);
  assert.match(lordPortrait('x01', 'm'), /assets\/portraits\/x01\.webp/);
  assert.match(lordMiniature('x02', 'f'), /assets\/portraits\/x02-mini\.webp/);
  assert.match(lordMiniature('x02', 'm'), /clip-path/);
  assert.equal(lordMiniature('x99', 'm'), '');
});

test('почта: адресат по фамилии дома — только единственное точное совпадение', () => {
  assert.equal(guessOf([{ id: 1, exact: true }, { id: 2, exact: false }]).id, 1);
  assert.equal(guessOf([{ id: 1, exact: true }, { id: 2, exact: true }]), null);
  assert.equal(guessOf([{ id: 2, exact: false }]), null);
  assert.equal(guessOf([]), null);
});

test('почта: без отметки сервера точное совпадение по дому находит страница', () => {
  const rows = [{ id: 9, name: 'Oakes', house: 'Oakley' }, { id: 7, name: 'Aldric', house: 'Oak' }];
  const m = markExact(rows, '  OAK ');
  assert.equal(m[0].id, 7); assert.equal(m[0].exact, true); assert.equal(m[1].exact, false);
  assert.equal(guessOf(markExact(rows, 'aldric   oak')).id, 7);
  const server = [{ id: 1, house: 'X', name: 'Y', exact: false }];
  assert.equal(markExact(server, 'x'), server); // отметка сервера главнее
});
