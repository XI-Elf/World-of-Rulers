// Угодья для хозяйства поселений: node tools/build_landuse.mjs → data/landuse.bin.gz и data/landuse.json.
// По 4 бита на клетку (коды LAND в supabase/functions/_shared/landuse.js), ряды с юга на север. Функция `economy`
// считает по этому файлу землю домена. Пересобирать после изменения data/surface.geojson или data/trees.* (сверяет tests/landuse.test.mjs).
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { landuseBytes } from '../js/landuse.js';
import { gridSize } from '../js/mapcheck.js';
import { decodeTrees, setTreeLayer } from '../js/trees.js';

const root = new URL('../data/', import.meta.url);
const file = (f) => readFileSync(new URL(f, root)), read = (f) => JSON.parse(file(f));
setTreeLayer(await decodeTrees(read('trees.json'), new Uint8Array(file('trees.bin.gz'))));
const { w, h } = gridSize(read('continent.geojson').features[0].properties);
const bytes = landuseBytes(read('surface.geojson'), w, h);
writeFileSync(new URL('landuse.bin.gz', root), gzipSync(bytes, { level: 9 }));
writeFileSync(new URL('landuse.json', root), JSON.stringify({ w, h, bits: 4 }) + '\n');
console.log(w, h, bytes.length);
