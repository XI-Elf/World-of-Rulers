// Всё, что есть на территории домена: деревья (js/trees.js) и места добычи (слой deposit в data/surface.geojson).
// Для страницы поселения (js/settlement.js), раздел «Постройки» → «Территория домена». Модуль без DOM (тесты в node).
// В домене руды открыты (js/hidden.js), поэтому месторождения показываются со всеми ресурсами.
import { hexCenter, neighbors } from './coords.js';
import { Surface } from './surface.js';
import { shoreKind } from './shore.js';
import { treeAt } from './trees.js';
import { boundsOf } from './settlements.js';
import { clipFeatures } from './topomap.js';

/** Земля домена в квадратных инях (автор, 25.12.2026): клетка — √3/2 кв. иня; в цинах — 1 цин = 60 кв. иней. */
export const HEX_AREA_YIN2 = Math.sqrt(3) / 2;
export const sqYinOf = (land) => land * HEX_AREA_YIN2;
export const qingOf = (land) => sqYinOf(land) / 60;

// Кольцо многоугольника, обрезанное прямоугольником (Сазерленд — Ходжмен). Для точек внутри прямоугольника
// чётность пересечений та же, что у целого кольца, а вершин в разы меньше: у материка их десятки тысяч.
function clipRing(ring, [x0, y0, x1, y1]) {
  let pts = ring;
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]]];
  for (const [inside, cut] of edges) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) out.push(cut(a, b));
    }
    pts = out;
    if (!pts.length) break;
  }
  if (pts.length) pts.push(pts[0]);
  return pts;
}
const clipPolys = (features, box) => features.map((f) => (f.geometry.type !== 'MultiPolygon' ? f : { ...f, geometry: { type: 'MultiPolygon',
  coordinates: f.geometry.coordinates.map((p) => p.map((r) => clipRing(r, box))).filter((p) => p[0].length >= 4).map((p) => p.filter((r) => r.length >= 4)) } }));

/** Поверхность только внутри прямоугольника box (инь): для разовых подсчётов по тысячам клеток во много раз быстрее целой. */
export const localSurface = (sfc, box) => new Surface({ ...sfc, features: clipPolys(clipFeatures(sfc.features, box), box) });

/**
 * Объекты домена s ({ runs }) по поверхности sfc (GeoJSON). Ответ:
 * { trees: [{ species, stage, dead, row, trees, cells: [{ x, y, count }] }], deposits: [{ origin, rock, resources, richness, cells: [{ x, y }] }],
 *   treeTotal, forestCells, landCells }. Деревья сгруппированы по породе и возрасту, месторождение — одно на всю гору (карьер).
 */
export function domainObjects(sfc, s) {
  const [x0, y0, x1, y1] = boundsOf(s.runs), pad = 3, box = [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  const surf = localSurface(sfc, box);
  const memo = new Map(); // соседи у клеток общие: каждая клетка считается один раз
  const at = (x, y) => {
    const k = `${x},${y}`;
    let v = memo.get(k);
    if (!v) { const c = hexCenter(x, y); v = surf.at(c.X, c.Y); memo.set(k, v); }
    return v;
  };
  const trees = new Map(), deposits = new Map();
  let landCells = 0, forestCells = 0, treeTotal = 0;
  for (const [y, a, b, w] of s.runs) {
    if (w) continue;
    for (let x = a; x <= b; x++) {
      landCells++;
      const here = at(x, y);
      if (treeAt(x, y, 'plain')) { // сначала дешёвая проверка слоя лесов, побережье и берег считаются только там
        const shore = shoreKind(here, neighbors(x, y).map((n) => at(n.x, n.y).water));
        const tr = treeAt(x, y, here.surface, here.water, shore);
        if (tr) {
          const k = `${tr.species}|${tr.row}`;
          if (!trees.has(k)) trees.set(k, { species: tr.species, stage: tr.stage, dead: tr.dead, row: tr.row, trees: 0, cells: [] });
          const g = trees.get(k);
          g.trees += tr.count; g.cells.push({ x, y, count: tr.count });
          forestCells++; treeTotal += tr.count;
        }
      }
      for (const d of here.deposits) {
        const k = `${d.origin}|${d.rock}|${(d.center || []).join(',')}|${d.resources.join(',')}`;
        if (!deposits.has(k)) deposits.set(k, { origin: d.origin, rock: d.rock, resources: d.resources, richness: d.richness, cells: [] });
        deposits.get(k).cells.push({ x, y });
      }
    }
  }
  const byCells = (p, q) => q.cells.length - p.cells.length;
  return {
    trees: [...trees.values()].sort((p, q) => q.trees - p.trees || p.species.localeCompare(q.species) || p.row - q.row),
    deposits: [...deposits.values()].sort(byCells),
    treeTotal, forestCells, landCells,
  };
}
