// Правило имён (латиница, пробелы и апострофы): js/namerule.js и supabase/functions/_shared/http.ts должны совпадать.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LATIN_NAME_RE, cleanName, latinNameOk } from '../js/namerule.js';
import { checkRegistration } from '../js/auth.js';

const server = fs.readFileSync(new URL('../supabase/functions/_shared/http.ts', import.meta.url), 'utf8');

test('the server uses the same name rule as the site', () => {
  assert.ok(server.includes(`export const LATIN_NAME_RE = ${LATIN_NAME_RE};`));
  assert.ok(server.includes('s.length >= 2 && s.length <= 40'));
});

test('Latin letters with single spaces and apostrophes pass', () => {
  for (const ok of ['Bars', "O'Neil", 'Van der Berg', 'Al', "D'Arcy Hall", 'x'.repeat(40)]) assert.ok(latinNameOk(cleanName(ok)), ok);
  assert.equal(cleanName('  O’Neil   Hall '), "O'Neil Hall"); // typographic apostrophe and extra spaces
  assert.equal(cleanName('Ｂａｒｓ'), 'Bars'); // fullwidth letters become plain
});

test('Cyrillic, digits, other signs and bad spacing are refused', () => {
  for (const bad of ['Барс', 'Бaрс', 'Bars92', 'Bars-Hall', 'Bars.', 'St. Ives', "'Bars", "Bars'", "O''Neil", "O' Neil", 'Élan', 'B', 'x'.repeat(41), 'Bars@']) {
    assert.ok(!latinNameOk(cleanName(bad)), bad);
  }
});

test('the registration form checks the lord and house names before sending', () => {
  const base = { password: '12345678', password2: '12345678' };
  assert.equal(checkRegistration({ ...base, charName: 'Барс', house: 'Stark' }), 'acc.err.bad_char_name');
  assert.equal(checkRegistration({ ...base, charName: 'Bars', house: 'Stark 2' }), 'acc.err.bad_house');
  assert.equal(checkRegistration({ ...base, charName: 'Bars', house: "O’Neil" }), null);
  assert.equal(checkRegistration(base), null); // the new password form has no names
});

test('renaming in the database checks the same rule', () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/0007_rename.sql', import.meta.url), 'utf8');
  const re = LATIN_NAME_RE.source.replace(/'/g, "''");
  assert.ok(sql.includes(`char_length(p) between 2 and 40 and p ~ '${re}'`));
  for (const fn of ['lord_rename(text, text)', 'settlement_rename(bigint, text)']) assert.ok(sql.includes(`grant execute on function public.${fn}`) || sql.includes(`public.${fn}`), fn);
});

test('the rename screen has its texts in three languages', async () => {
  const { ACCOUNT_STRINGS } = await import('../js/accountstrings.js');
  for (const lang of ['en', 'uk', 'ru']) for (const k of ['acc.rename.h', 'acc.rename.p', 'acc.rename.settlement', 'acc.rename.btn', 'acc.rename.done']) assert.ok(ACCOUNT_STRINGS[lang][k], `${lang} ${k}`);
});

test('house names are unique between players: database, signup and texts', async () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/0009_unique_house.sql', import.meta.url), 'utf8');
  assert.match(sql, /lower\(c\.house\) = lower\(btrim\(p_house\)\)/);
  assert.match(sql, /rename_fail\('house_taken'\)/);
  const signup = fs.readFileSync(new URL('../supabase/functions/signup/index.ts', import.meta.url), 'utf8');
  assert.ok(signup.includes('"house_free"') && signup.includes('code: "house_taken"'));
  const { ACCOUNT_STRINGS } = await import('../js/accountstrings.js');
  for (const lang of ['en', 'uk', 'ru']) assert.ok(ACCOUNT_STRINGS[lang]['acc.err.house_taken'], lang);
});

test('namesake settlements: random title in the database, texts in three languages', async () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/0010_twin_cities.sql', import.meta.url), 'utf8');
  assert.match(sql, /random\(\) < 0\.5 then 'brother' else 'frenemy'/);
  assert.match(sql, /c\.user_id is distinct from v_user/); // only settlements of other players
  await import('../js/settlestrings.js');
  const { DICT } = await import('../js/i18n.js');
  for (const lang of ['en', 'uk', 'ru']) for (const k of ['settle.twin.brother', 'settle.twin.frenemy']) assert.match(DICT[lang][k], /\{name\}.*\{house\}/);
});

import { nameBanned, banKey, BANNED_RE } from '../js/namerule.js';

test('Putin in any spelling is banned; ordinary names are not', () => {
  for (const bad of ['Putin', 'putyn', 'PUTTIN', 'pootyn', 'pootin', 'pooteen', 'Poutine', 'Poetin', 'Puttyn', 'Phutin', 'Pu Tin', "Pu'tin", 'Vladimir Putin', 'Putina', 'Putinov', 'Pooooteeen', 'Putn'])
    assert.ok(nameBanned(bad), bad);
  for (const ok of ['Bars', 'Helga', 'Bauglir', 'Kalar de Delaam', 'Igg', 'Pitt', 'Austin', 'Petra', 'Tina', 'Putnam'.slice(0, 3)])
    assert.ok(!nameBanned(ok), ok);
});

test('the server and the database ban the same way', () => {
  assert.ok(server.includes(`export const BANNED_RE = ${BANNED_RE};`));
  for (const piece of ['.replace(/ph/g, "p").replace(/th/g, "t")', '.replace(/o{2,}|ou|oe|w/g, "u").replace(/e{2,}|ea|ie|y/g, "i")', '.replace(/(.)\\1+/g, "$1")'])
    assert.ok(server.includes(piece), piece);
  const sql = fs.readFileSync(new URL('../supabase/migrations/0012_banned_names.sql', import.meta.url), 'utf8');
  for (const piece of ["'o{2,}|ou|oe|w', 'u'", "'e{2,}|ea|ie|y', 'i'", `k ~ '${BANNED_RE.source}'`]) assert.ok(sql.includes(piece), piece);
  assert.equal(banKey('Pooteen'), 'putin');
});

test('the banned-name error has texts in three languages', async () => {
  const { ACCOUNT_STRINGS } = await import('../js/accountstrings.js');
  await import('../js/settlestrings.js');
  const { DICT } = await import('../js/i18n.js');
  for (const lang of ['en', 'uk', 'ru']) { assert.ok(ACCOUNT_STRINGS[lang]['acc.err.banned_name']); assert.ok(DICT[lang]['settle.err.banned_name']); }
  const { checkRegistration } = await import('../js/auth.js');
  assert.equal(checkRegistration({ password: '12345678', password2: '12345678', charName: 'Bars', house: 'Pootin' }), 'acc.err.banned_name');
});

test('until names are fixed, the game is closed on the server and on the site', async () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/0020_names_gate.sql', import.meta.url), 'utf8');
  for (const table of ['public.world_actions', 'public.forum_topics', 'public.forum_posts', 'public.settlements', 'public.mail', 'economy.commands'])
    assert.match(sql, new RegExp(`create trigger names_gate[^;]* on ${table.replace('.', '\\.')}`), table);
  assert.match(sql, /raise exception 'rename: required'/);
  const menu = fs.readFileSync(new URL('../js/usermenu.js', import.meta.url), 'utf8');
  assert.match(menu, /namesFine\(\)/);
  for (const f of ['settle', 'march']) assert.match(fs.readFileSync(new URL(`../supabase/functions/${f}/index.ts`, import.meta.url), 'utf8'), /\|rename\): \(\\w\+\)/, f);
  const { ACCOUNT_STRINGS } = await import('../js/accountstrings.js');
  for (const lang of ['en', 'uk', 'ru']) for (const k of ['acc.err.required', 'acc.rename.why']) assert.ok(ACCOUNT_STRINGS[lang][k], lang + k);
});

test('форма переименования: после частичного отказа список перечитывается, после успеха поля и кнопка убраны', () => {
  const src = fs.readFileSync(new URL('../js/start.js', import.meta.url), 'utf8');
  const caught = /\} catch \(err\) \{([\s\S]*?)return;/.exec(src.slice(src.indexOf('account.settlements.rename(')))[1];
  assert.match(caught, /await loadRename\(\)/, 'сохранённое имя сервер второй раз не примет (rename: not_needed)');
  assert.match(src, /data-key="\$\{r\.kind\}\$\{r\.id \?\? ''\}"/, 'введённое хранится по предмету, а не по номеру поля');
  assert.match(src, /setRenamed\(!renameList\.length\)/);
});
