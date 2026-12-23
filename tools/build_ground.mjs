// Местность для сервера: node tools/build_ground.mjs → data/ground.bin.gz и data/ground.json.
// По 2 бита на клетку (коды GROUND в supabase/functions/_shared/domainshape.js), ряды с юга на север.
// Функция `settle` по этому файлу проверяет, можно ли здесь основать поселение, и строит домен.
// Пересобирать после каждого изменения data/surface.geojson (сверяет tests/settlement.test.mjs).
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { groundBytes } from '../js/ground.js';
import { gridSize } from '../js/mapcheck.js';

const root = new URL('../data/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, root)));
const { w, h } = gridSize(read('continent.geojson').features[0].properties);
const bytes = groundBytes(read('surface.geojson'), w, h);
writeFileSync(new URL('ground.bin.gz', root), gzipSync(bytes, { level: 9 }));
writeFileSync(new URL('ground.json', root), JSON.stringify({ w, h, bits: 2 }) + '\n');
console.log(w, h, bytes.length);
