// Отчёт о согласованности карты: node tools/check_map.mjs [путь к surface.geojson]
// Считает по всем клеткам, где поверхность, геология, месторождения и значки расходятся (js/mapcheck.js).
import { readFileSync } from 'node:fs';
import { checkMap, gridSize } from '../js/mapcheck.js';
import { formatCode } from '../js/coords.js';

const root = new URL('../data/', import.meta.url);
const fc = JSON.parse(readFileSync(process.argv[2] || new URL('surface.geojson', root)));
const cont = JSON.parse(readFileSync(new URL('continent.geojson', root))).features[0].properties;
const { w, h } = gridSize(cont);
const r = checkMap(fc, w, h);
const codes = Object.fromEntries(Object.entries(r.examples).map(([k, v]) => [k, v.map(({ x, y }) => { try { return formatCode(x, y); } catch { return `${x},${y}`; } })]));
console.log(JSON.stringify({ ...r, examples: codes }, null, 1));
