// Поверхность карты из data/surface.geojson: море, суша, типы поверхности, пояса высот, озёра, реки.
// Все координаты — в инях. Здания и другие объекты сюда не входят (data/objects/).
import { named } from './i18n.js';
import { hexCenter } from './coords.js';

// названия на текущем языке интерфейса (js/i18n.js)
// камень — пять пород (2026-12-21); сланца и общего «камня» в данных больше нет (их ключи в i18n оставлены)
export const GEOLOGY_NAMES = named('geo', ['granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay']); // аллювия и торфа в геологии нет (2026-12-21)
export const RESOURCE_NAMES = named('res', ['granite', 'basalt', 'limestone', 'sandstone', 'marble', 'iron', 'copper', 'tin', 'lead', 'silver', 'gold', 'coal', 'salt', 'clay', 'peat', 'guano']); // гравия в игре нет; песок — свойство поверхности (2026-12-21)
export const SURFACE_NAMES = named('surface', ['plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'coast', 'bank', 'drybed', 'granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay']);

function bboxOf(rings) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const r of rings) for (const [x, y] of r) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
}

function ringsOf(geom) {
  if (geom.type === 'Polygon') return [geom.coordinates];
  if (geom.type === 'MultiPolygon') return geom.coordinates;
  return [];
}

// Рёбра многоугольников слоя, разложенные по полосам высотой BAND иней: луч вдоль строки y пересекает только
// рёбра своей полосы. Без этого каждая точка перебирала все вершины слоя (до 17 тысяч), и страница клетки на
// телефоне стояла секундами.
const BAND = 2;
function indexEdges(polys, y0) {
  const bands = [];
  for (const poly of polys) for (const ring of poly) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi === yj) continue; // горизонтальное ребро луч не пересекает
      const from = Math.floor((Math.min(yi, yj) - y0) / BAND), to = Math.floor((Math.max(yi, yj) - y0) / BAND);
      for (let k = from; k <= to; k++) (bands[k] ||= []).push(xi, yi, xj, yj);
    }
  }
  return bands;
}

// чётно-нечётное правило по всем кольцам многоугольников слоя
function inside(l, x, y) {
  const y0 = l.bbox[1], e = (l.edges ||= indexEdges(l.polys, y0))[Math.floor((y - y0) / BAND)];
  let hit = false;
  if (e) for (let i = 0; i < e.length; i += 4) {
    const yi = e[i + 1], yj = e[i + 3];
    if ((yi > y) !== (yj > y) && x < ((e[i + 2] - e[i]) * (y - yi)) / (yj - yi) + e[i]) hit = !hit;
  }
  return hit;
}

function distToLine(coords, x, y) {
  let best = Infinity;
  for (let i = 1; i < coords.length; i++) {
    const [ax, ay] = coords[i - 1], [bx, by] = coords[i];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

export class Surface {
  constructor(fc) {
    this.fc = fc;
    this.memo = new Map(); // клетка → ответ at (cell)
    this.bands = fc.relief_bands_yin;
    this.layers = fc.features.map((f) => {
      const polys = ringsOf(f.geometry);
      const bbox = f.geometry.type === 'LineString' ? bboxOf([f.geometry.coordinates]) : bboxOf(polys.flat(1));
      return { ...f.properties, geometry: f.geometry, polys, bbox };
    });
  }

  #hit(l, x, y, pad = 0) {
    const [a, b, c, d] = l.bbox;
    return x >= a - pad && x <= c + pad && y >= b - pad && y <= d + pad;
  }

  /**
   * Клетка (x, y): то же, что at в её центре, но посчитанное один раз. Страница клетки спрашивает 19 клеток и по шесть
   * соседей каждой, и не один раз: вместо 37 разных клеток считалось больше двухсот точек. Каждому — своя копия.
   */
  cell(x, y) {
    const k = `${x},${y}`;
    let v = this.memo.get(k);
    if (!v) {
      if (this.memo.size >= 4096) this.memo.clear();
      const c = hexCenter(x, y);
      this.memo.set(k, v = this.at(c.X, c.Y));
    }
    return { ...v, elevation: v.elevation && [...v.elevation], deposits: [...v.deposits] };
  }

  /** Посчитать клетки [{ x, y }] заранее: генератор для inParts (js/breath.js), чтобы страница не стояла. */
  *prepare(cells) {
    const at = cells.map(({ x, y }) => hexCenter(x, y));
    for (const l of this.layers) {
      if (l.edges || !l.polys.length || !at.some((c) => this.#hit(l, c.X, c.Y))) continue;
      l.edges = indexEdges(l.polys, l.bbox[1]);
      yield;
    }
    for (const { x, y } of cells) { this.cell(x, y); yield; }
  }

  /** Что находится в точке (центр поля): {water, surface, elevation, geology, deposits} */
  at(x, y) {
    let water = null, surface = null, elevMin = 0, geology = null, dry = false;
    const deposits = [];
    for (const l of this.layers) {
      if (l.layer === 'water' && l.kind === 'river') {
        if (this.#hit(l, x, y, l.width_yin) && distToLine(l.geometry.coordinates, x, y) <= l.width_yin / 2) {
          if (l.dry) dry = true; else water = water || 'river'; // сухое русло — суша
        }
        continue;
      }
      if (!this.#hit(l, x, y) || !l.polys.length || !inside(l, x, y)) continue;
      if (l.layer === 'water' && l.kind !== 'river') water = l.kind;
      else if (l.layer === 'land') surface = surface || 'plain'; // суша без другого типа — равнина
      else if (l.layer === 'surface') surface = l.kind;
      else if (l.layer === 'relief') elevMin = Math.max(elevMin, l.min_yin);
      else if (l.layer === 'geology') geology = l.kind;
      else if (l.layer === 'deposit') deposits.push({ resources: l.resources, rock: l.rock, origin: l.origin, richness: l.richness, center: l.center });
    }
    if (water === 'sea' || water === 'lake') surface = null;
    else if (dry && surface && !water) surface = 'drybed';
    const next = this.bands.find((b) => b > elevMin) ?? null;
    return { water, surface, elevation: surface ? [elevMin, next] : null, geology: surface ? geology : null, deposits: surface ? deposits : [] };
  }
}
