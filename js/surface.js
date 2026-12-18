// Поверхность карты из data/surface.geojson: море, суша, типы поверхности, пояса высот, озёра, реки.
// Все координаты — в инях. Деревья и здания сюда не входят (data/objects.json).

export const SURFACE_NAMES = { meadow: 'луг', steppe: 'степь', forest: 'лесная почва', marsh: 'болото', sand: 'песок', rock: 'скалы' };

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

// чётно-нечётное правило по всем кольцам многоугольника
function inPolys(polys, x, y) {
  let inside = false;
  for (const poly of polys) for (const ring of poly) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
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

  /** Что находится в точке (центр поля): {water, surface, elevation:[min,max|null]} */
  at(x, y) {
    let water = null, surface = null, elevMin = 0;
    for (const l of this.layers) {
      if (l.layer === 'water' && l.kind === 'river') {
        if (this.#hit(l, x, y, l.width_yin) && distToLine(l.geometry.coordinates, x, y) <= l.width_yin / 2) water = water || 'river';
        continue;
      }
      if (!this.#hit(l, x, y) || !l.polys.length || !inPolys(l.polys, x, y)) continue;
      if (l.layer === 'water' && l.kind !== 'river') water = l.kind;
      else if (l.layer === 'land') surface = surface || 'meadow';
      else if (l.layer === 'surface') surface = l.kind;
      else if (l.layer === 'relief') elevMin = Math.max(elevMin, l.min_yin);
    }
    if (water === 'sea' || water === 'lake') surface = null;
    const next = this.bands.find((b) => b > elevMin) ?? null;
    return { water, surface, elevation: surface ? [elevMin, next] : null };
  }
}
