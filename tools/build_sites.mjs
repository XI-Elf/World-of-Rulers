// Местность каждой клетки словами альманаха: node tools/build_sites.mjs → data/sites.bin.gz и data/sites.json (js/almanacland.js).
// Байт на клетку, ряды с юга на север; функция `economy` передаёт по нему базе, что можно строить на гексах домена.
// Пересобирать после изменения data/surface.geojson (сверяет tests/almanac.test.mjs).
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { siteBytes } from '../js/almanacland.js';
import { gridSize } from '../js/mapcheck.js';

const root = new URL('../data/', import.meta.url), read = (f) => JSON.parse(readFileSync(new URL(f, root)));
const { w, h } = gridSize(read('continent.geojson').features[0].properties);
const { kinds, bytes } = siteBytes(read('surface.geojson'), w, h);
writeFileSync(new URL('sites.bin.gz', root), gzipSync(bytes, { level: 9 }));
writeFileSync(new URL('sites.json', root), JSON.stringify({ w, h, kinds }) + '\n');
console.log(w, h, kinds.length);
