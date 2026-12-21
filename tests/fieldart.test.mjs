import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fieldPhotoUrl } from '../js/fieldart.js';
import { TERRAIN, terrainOf } from '../js/cellinfo.js';

test('большое поле: каждому типу поверхности соответствует отдельный WebP', () => {
  // сухое русло своей фотографии не имеет — берёт песок; побережье и берег показываются фото своей
  // поверхности (js/cell.js), поэтому своих адресов у них нет
  // горы по породам и мраморный карьер своих фото пока не имеют — фото скал (2026-12-21)
  const REUSE = { coast: null, bank: null, drybed: 'sand', granite: 'rock', basalt: 'rock', limestone: 'rock', sandstone: 'rock', marble: 'rock' };
  for (const [k, v] of Object.entries(REUSE)) if (v) assert.equal(fieldPhotoUrl(k), `/field-photos/${v}.webp`);
  const types = [...Object.keys(TERRAIN).filter(t => t !== 'river' && !(t in REUSE)), 'forest'];
  const urls = types.map(t => {
    const url = fieldPhotoUrl(t);
    assert.equal(url, `/field-photos/${t}.webp`);
    const bytes = readFileSync(new URL(`..${url}`, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
    return url;
  });
  assert.equal(new Set(urls).size, 9);
});

test('море и озеро различаются; за краем карты море, река остаётся процедурной', () => {
  assert.notEqual(fieldPhotoUrl(terrainOf({ water: 'sea' })), fieldPhotoUrl(terrainOf({ water: 'lake' })));
  assert.equal(fieldPhotoUrl('outside'), fieldPhotoUrl('sea'));
  assert.equal(fieldPhotoUrl('river'), null);
  assert.equal(fieldPhotoUrl('unknown'), null);
  assert.equal(fieldPhotoUrl('constructor'), null);
});
