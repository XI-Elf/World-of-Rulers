import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fieldPhotoUrl } from '../js/fieldart.js';
import { TERRAIN, terrainOf } from '../js/cellinfo.js';

test('большое поле: каждому типу поверхности соответствует отдельный WebP', () => {
  // сухое русло своей фотографии не имеет — берёт песок; побережье и берег показываются фото своей
  // поверхности (js/cell.js), поэтому своих адресов у них нет
  const REUSE = { coast: null, bank: null, drybed: 'sand' };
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
  assert.equal(new Set(urls).size, 15); // 9 прежних + 5 пород + глина
});

test('море и озеро различаются; за краем карты море, река остаётся процедурной', () => {
  assert.notEqual(fieldPhotoUrl(terrainOf({ water: 'sea' })), fieldPhotoUrl(terrainOf({ water: 'lake' })));
  assert.equal(fieldPhotoUrl('outside'), fieldPhotoUrl('sea'));
  assert.equal(fieldPhotoUrl('river'), null);
  assert.equal(fieldPhotoUrl('unknown'), null);
  assert.equal(fieldPhotoUrl('constructor'), null);
});

test('побережье и берег: пока своих рисунков нет, показывается их поверхность; потом — свои', async () => {
  const { AWAITED, hasOwnArt, miniTextureUrl } = await import('../js/textures.js');
  for (const k of ['coast', 'bank']) {
    if (AWAITED.has(k)) {
      assert.equal(hasOwnArt(k), false);
      assert.equal(fieldPhotoUrl(k), null);
    } else {
      assert.equal(hasOwnArt(k), true);
      assert.equal(fieldPhotoUrl(k), `/field-photos/${k}.webp`);
      assert.equal(miniTextureUrl(k), `/textures/mini/${k}.webp`);
      for (const f of [`../textures/${k}.webp`, `../textures/mini/${k}.webp`, `../field-photos/${k}.webp`]) {
        assert.equal(readFileSync(new URL(f, import.meta.url)).toString('ascii', 8, 12), 'WEBP');
      }
    }
  }
});
