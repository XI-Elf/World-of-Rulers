// Список деревьев всей карты для запекания дальних слоёв леса (tools/trees_bake.py): ровно те же
// спрайты, что рисует карта вблизи (js/trees.js treeSprites), чтобы при отдалении деревья не менялись.
// Запуск: node --max-old-space-size=4096 tools/trees_bake_list.mjs <файл>
// Запись 20 байт: X, Y (float32, мировые координаты основания), size (float32),
// species (uint8, индекс в TREE_KEYS), stage (uint8), col (uint8), flip (uint8), count (uint8), 3 байта запаса.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterizeCells, cellSurf, cellWater, cellShore, SURFACES, WATERS, SHORE } from '../js/terrain/hexstore.js';
import { decodeTrees, setTreeLayer, treeAt, treeSprites, TREE_KEYS } from '../js/trees.js';
import { hexCenter } from '../js/coords.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const D = (f) => path.join(ROOT, 'data', f);
const meta = JSON.parse(fs.readFileSync(D('trees.json')));
const layer = await decodeTrees(meta, new Uint8Array(fs.readFileSync(D('trees.bin.gz'))));
setTreeLayer(layer);
const { w, h } = meta;
const cells = rasterizeCells(JSON.parse(fs.readFileSync(D('surface.geojson'))), w, h);
const out = [];
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const c = cells[y * w + x];
  const tr = treeAt(x, y, SURFACES[cellSurf(c)], WATERS[cellWater(c)], SHORE[cellShore(c)]);
  if (!tr) continue;
  const k = TREE_KEYS.indexOf(tr.species);
  if (k < 0) continue;
  const cc = hexCenter(x, y);
  for (const p of treeSprites(x, y, tr)) out.push([cc.X + p.dx, cc.Y + p.dy, p.size, k, p.stage, p.col, p.flip ? 1 : 0, tr.count, cc.X, cc.Y]);
}
const buf = Buffer.alloc(out.length * 28);
out.forEach((r, i) => {
  const o = i * 28;
  buf.writeFloatLE(r[0], o); buf.writeFloatLE(r[1], o + 4); buf.writeFloatLE(r[2], o + 8);
  buf.writeUInt8(r[3], o + 12); buf.writeUInt8(r[4], o + 13); buf.writeUInt8(r[5], o + 14); buf.writeUInt8(r[6], o + 15); buf.writeUInt8(r[7], o + 16);
  buf.writeFloatLE(r[8], o + 20); buf.writeFloatLE(r[9], o + 24);
});
fs.writeFileSync(process.argv[2], buf);
console.log(JSON.stringify({ trees: out.length, keys: TREE_KEYS, w, h }));
