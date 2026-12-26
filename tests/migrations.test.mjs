import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { MIGRATIONS } from './sqlfile.mjs';

const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();

test('миграции: имя файла — время UTC из 14 цифр и имя, как в журнале базы', () => {
  for (const f of files) {
    const m = f.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)_[a-z0-9_]+\.sql$/);
    assert.ok(m, `${f}: нужно ГГГГММДДЧЧММСС_имя.sql`);
    const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z`;
    assert.equal(new Date(iso).toISOString(), iso, `${f}: такого времени нет`);
  }
});

test('миграции: одна версия — один файл', () => {
  const versions = files.map((f) => f.split('_')[0]);
  assert.deepEqual(versions.filter((v, i) => versions.indexOf(v) !== i), []);
});
