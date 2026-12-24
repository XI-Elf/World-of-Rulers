// Готовые поля ландшафта для общей карты: node tools/terrain_bake.mjs
// Считает клетки гексов, точное поле воды, грубое расстояние до воды и доли поверхности так же, как
// js/terrain/build.js, и пишет data/terrain.bin.gz + data/terrain.json (формат — js/terrain/baked.js).
// Запускать после каждого изменения data/surface.geojson или data/elevation.bin.gz: иначе карта не
// возьмёт старый файл (отпечатки не совпадут) и будет считать всё сама, медленно. Тест
// tests/terrain.test.mjs проверяет, что файл совпадает с расчётом.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { rasterizeCells, decodeElevation, HexStore } from '../js/terrain/hexstore.js';
import { VisualFields, WaterGeometry, NX1, NY1, NX2, NY2 } from '../js/terrain/fields.js';
import { FieldGrid } from '../js/land.js';
import { encodeBaked, surfaceKey, elevationKey, BAKED_FORMAT } from '../js/terrain/baked.js';

const D = (f) => new URL(`../data/${f}`, import.meta.url);
const t0 = performance.now();
const fc = JSON.parse(readFileSync(D('surface.geojson'), 'utf8'));
const cont = JSON.parse(readFileSync(D('continent.geojson'), 'utf8'));
const grid = new FieldGrid(cont.features[0]);
const { w, h } = grid;
const emeta = JSON.parse(readFileSync(D('elevation.json'), 'utf8'));
const elevation = await decodeElevation(emeta, readFileSync(D('elevation.bin.gz')));
const cells = rasterizeCells(fc, w, h);
const store = new HexStore({ w, h, cells, elevation, seed: fc.seed });
const f = new VisualFields(store, new WaterGeometry(fc));
f.water(0, 0, NX1, NY1);
f.waterDist(0, 0, NX2, NY2);
f.fractions(0, 0, NX2, NY2);
const { bytes, offsets } = encodeBaked(cells, f, w, h);
const gz = gzipSync(bytes, { level: 9 });
writeFileSync(D('terrain.bin.gz'), gz);
const meta = {
  format: BAKED_FORMAT, file: 'terrain.bin.gz', w, h, seed: fc.seed,
  surface: surfaceKey(fc), elevation: elevationKey(elevation.v), offsets,
  note: 'готовые клетки, вода и доли поверхности для js/terrain/build.js; пересобрать: node tools/terrain_bake.mjs',
};
writeFileSync(D('terrain.json'), JSON.stringify(meta, null, 1) + '\n');
console.log(`data/terrain.bin.gz: ${(gz.length / 1e6).toFixed(2)} МБ (без сжатия ${(bytes.length / 1e6).toFixed(1)} МБ), ${Math.round(performance.now() - t0)} мс`);
