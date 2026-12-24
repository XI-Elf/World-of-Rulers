// Логический слой карты: данные каждого гекса (клетки). Здесь только игровые данные —
// визуальные поля (смешивание текстур, освещение, вода) считаются из них в js/terrain/fields.js
// и никогда не становятся источником игровых данных.
//
// Откуда берутся данные. Отдельного хранилища гексов в мире не было: тип клетки определялся
// тем, что лежит в центре её гекса на полигонах data/surface.geojson (js/surface.js, Surface.at).
// HexStore растеризует те же полигоны по центрам гексов по тому же правилу (чёт-нечет, тот же
// порядок слоёв), поэтому география и тип каждой клетки не меняются — это проверяется тестом.
// Высота гекса — значение поля высот генератора (data/elevation.bin.gz) в центре гекса.
//
// Изменения игроков хранятся отдельно (overrides) и сериализуются в формат с номером версии.
// Изменение одного гекса меняет только его данные; соседи меняются лишь визуально.

import { ROW_H, hexCenter, formatCode } from '../coords.js';
import { shoreKind } from '../shore.js';

// drybed — сухое русло: суша по руслу реки, где воды нет (вода бывает только в паводок).
// granite, basalt, limestone, sandstone — горы и скалы по породе камня; marble — мраморный карьер
// (решение автора игры, 2026-12-21); clay — глина (тоже место добычи). rock — прежние скалы без породы: на карте их больше нет,
// номер оставлен, чтобы старые сохранения читались.
export const SURFACES = [null, 'plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'drybed', 'granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay'];
/** Горы и скалы по породе (и карьер мрамора): на дальнем плане карты — в доле скал. */
export const STONE = ['granite', 'basalt', 'limestone', 'sandstone', 'marble'];
export const WATERS = [null, 'sea', 'lake', 'river'];
export const SURF_ID = Object.fromEntries(SURFACES.map((s, i) => [s, i]).filter(([s]) => s));
export const WATER_ID = Object.fromEntries(WATERS.map((s, i) => [s, i]).filter(([s]) => s));
export const SHORE = [null, 'coast', 'bank'];
// Байт клетки: младшие 4 бита — тип поверхности, биты 4–5 — вода, биты 6–7 — побережье/берег
// (выводятся из соседей правилом js/shore.js, в сохранения не пишутся).
export const packCell = (surf, water) => (surf & 15) | ((water & 3) << 4);
export const cellSurf = (b) => b & 15;
export const cellWater = (b) => (b >> 4) & 3;
export const cellShore = (b) => (b >> 6) & 3;
const LOGIC = 63; // биты, которые задают данные клетки (без побережья)

/** Пересчитывает побережье/берег в прямоугольнике [x0, x1) × [y0, y1) по соседям. */
export function applyShore(cells, w, h, x0 = 0, y0 = 0, x1 = w, y1 = h) {
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1);
  const around = new Array(6);
  for (let y = y0; y < y1; y++) {
    const odd = y & 1;
    for (let x = x0; x < x1; x++) {
      const i = y * w + x, c = cells[i];
      const surf = SURFACES[c & 15], wt = (c >> 4) & 3;
      let sh = 0;
      if (surf && !wt) {
        // соседи в смещённых рядах (нечётные ряды сдвинуты на полгекса вправо, как в hexCenter)
        const dx = odd ? 0 : -1;
        const nb = [[x - 1, y], [x + 1, y], [x + dx, y - 1], [x + dx + 1, y - 1], [x + dx, y + 1], [x + dx + 1, y + 1]];
        for (let k = 0; k < 6; k++) {
          const [nx, ny] = nb[k];
          around[k] = nx < 0 || ny < 0 || nx >= w || ny >= h ? 'sea' : WATERS[(cells[ny * w + nx] >> 4) & 3];
        }
        sh = SHORE.indexOf(shoreKind({ surface: surf, water: null }, around));
        if (sh < 0) sh = 0;
      }
      cells[i] = (c & LOGIC) | (sh << 6);
    }
  }
}

export const SAVE_FORMAT = 'world-of-rulers/hex-overrides';
export const SAVE_VERSION = 1;

/** Устойчивый 32-битный хеш (тот же, что в шейдере: js/terrain/glterrain.js). */
export function hash32(x, y, seed) {
  let h = (Math.imul((x + 1048576) | 0, 0x27d4eb2d) ^ Math.imul((y + 1048576) | 0, 0x165667b1) ^ (seed | 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

// ---------- растеризация полигонов по центрам гексов ----------

function ringsOf(geom) {
  if (geom.type === 'Polygon') return geom.coordinates;
  if (geom.type === 'MultiPolygon') return geom.coordinates.flat(1);
  return [];
}

/**
 * Строки сетки: строка y лежит на Y = origin + y·step, её точки — X = x + off(y), x целое.
 * Для каждой строки из [yFrom, yTo) вызывает fill(y, x0, x1) по интервалам [x0, x1) точек
 * внутри многоугольника. Правило то же, что в Surface.at (inPolys): точка внутри, если число
 * пересечений рёбер справа от неё нечётно; пересечение считается той же формулой.
 */
export function scanRings(rings, grid, fill, yFrom, yTo) {
  const { origin, step, off } = grid;
  const rows = Array.from({ length: Math.max(0, yTo - yFrom) }, () => []);
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi === yj) continue;
      const lo = Math.min(yi, yj), hi = Math.max(yi, yj);
      const r0 = Math.max(yFrom, Math.floor((lo - origin) / step) - 1), r1 = Math.min(yTo - 1, Math.ceil((hi - origin) / step) + 1);
      for (let y = r0; y <= r1; y++) {
        const Y = origin + y * step;
        if ((yi > Y) !== (yj > Y)) rows[y - yFrom].push(((xj - xi) * (Y - yi)) / (yj - yi) + xi);
      }
    }
  }
  for (let y = yFrom; y < yTo; y++) {
    const c = rows[y - yFrom];
    if (c.length < 2) continue;
    c.sort((a, b) => a - b);
    const o = off(y);
    for (let k = 0; k + 1 < c.length; k += 2) {
      const a = firstAtLeast(c[k], o), b = firstAtLeast(c[k + 1], o);
      if (b > a) fill(y, a, b);
    }
  }
}

// наименьшее целое x, для которого x + off >= v (в той же арифметике, что hexCenter)
function firstAtLeast(v, off) {
  let x = Math.ceil(v - off);
  while (x + off < v) x++;
  while (x - 1 + off >= v) x--;
  return x;
}

const hexRowOff = (y) => (((y % 2) + 2) % 2) * 0.5;
// у гексов Y = y·ROW_H (так же, как в hexCenter)
export const HEX_ROWS = { origin: 0, step: ROW_H, off: hexRowOff };

/** Клетки сетки w×h из GeoJSON поверхности — по тому же правилу, что Surface.at в центре гекса. */
export function rasterizeCells(fc, w, h) {
  const surf = new Uint8Array(w * h), water = new Uint8Array(w * h), dry = new Uint8Array(w * h);
  const clampFill = (arr, v, only0) => (y, a, b) => {
    a = Math.max(0, a); b = Math.min(w, b);
    const row = y * w;
    if (only0) { for (let x = a; x < b; x++) if (!arr[row + x]) arr[row + x] = v; }
    else arr.fill(v, row + a, row + b);
  };
  const rivers = [];
  for (const f of fc.features) {
    const p = f.properties, g = f.geometry;
    if (p.layer === 'water' && p.kind === 'river') { rivers.push({ coords: g.coordinates, width: p.width_yin, dry: !!p.dry }); continue; }
    if (p.layer === 'land') scanRings(ringsOf(g), HEX_ROWS, clampFill(surf, SURF_ID.plain, true), 0, h);
    else if (p.layer === 'surface' && SURF_ID[p.kind]) scanRings(ringsOf(g), HEX_ROWS, clampFill(surf, SURF_ID[p.kind], false), 0, h);
  }
  // реки: water = 'river', если центр не дальше половины ширины от оси (как distToLine в Surface.at)
  for (const r of rivers) {
    const half = r.width / 2, c = r.coords;
    for (let i = 1; i < c.length; i++) {
      const [ax, ay] = c[i - 1], [bx, by] = c[i];
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const y0 = Math.max(0, Math.floor((Math.min(ay, by) - half) / ROW_H) - 1), y1 = Math.min(h - 1, Math.ceil((Math.max(ay, by) + half) / ROW_H) + 1);
      for (let y = y0; y <= y1; y++) {
        const Y = y * ROW_H, off = hexRowOff(y);
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - half - off) - 1), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + half - off) + 1);
        for (let x = x0; x <= x1; x++) {
          const X = x + off;
          const t = l2 ? Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / l2)) : 0;
          if (Math.hypot(X - ax - t * dx, Y - ay - t * dy) <= half) { if (r.dry) dry[y * w + x] = 1; else water[y * w + x] = WATER_ID.river; }
        }
      }
    }
  }
  // море и озёра перекрывают реку; у моря и озера нет типа поверхности
  for (const f of fc.features) {
    const p = f.properties;
    if (p.layer !== 'water' || (p.kind !== 'sea' && p.kind !== 'lake')) continue;
    scanRings(ringsOf(f.geometry), HEX_ROWS, clampFill(water, WATER_ID[p.kind], false), 0, h);
  }
  const cells = new Uint8Array(w * h);
  for (let i = 0; i < cells.length; i++) {
    const wt = water[i];
    cells[i] = packCell(wt === 1 || wt === 2 ? 0 : dry[i] && !wt && surf[i] ? SURF_ID.drybed : surf[i], wt);
  }
  applyShore(cells, w, h);
  return cells;
}

// ---------- поле высот ----------

/** Сетка высот генератора (data/elevation.json + .bin.gz): значения в центрах ячеек cell×cell инь. */
export class Elevation {
  constructor(meta, values) {
    this.nx = meta.nx; this.ny = meta.ny; this.cell = meta.cell;
    this.ox = meta.origin[0]; this.oy = meta.origin[1];
    this.scale = meta.scale;
    this.v = values; // Uint16Array, строка 0 — юг
  }

  #g(i, j) {
    i = i < 0 ? 0 : i >= this.nx ? this.nx - 1 : i;
    j = j < 0 ? 0 : j >= this.ny ? this.ny - 1 : j;
    return this.v[j * this.nx + i] * this.scale;
  }

  /** Высота в точке, инь: интерполяция Катмулла — Рома (проходит через узлы, гладкая). */
  at(X, Y) {
    const fx = (X - this.ox) / this.cell, fy = (Y - this.oy) / this.cell;
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
    // то же, что сумма по cr(tx) × cr(ty) в том же порядке, без массивов: вызывается миллионы раз
    const x2 = tx * tx, x3 = x2 * tx, y2 = ty * ty, y3 = y2 * ty;
    const wx0 = -0.5 * x3 + x2 - 0.5 * tx, wx1 = 1.5 * x3 - 2.5 * x2 + 1, wx2 = -1.5 * x3 + 2 * x2 + 0.5 * tx, wx3 = 0.5 * x3 - 0.5 * x2;
    const wy = [-0.5 * y3 + y2 - 0.5 * ty, 1.5 * y3 - 2.5 * y2 + 1, -1.5 * y3 + 2 * y2 + 0.5 * ty, 0.5 * y3 - 0.5 * y2];
    const { nx, ny, v, scale } = this, n1 = nx - 1;
    const c0 = i - 1 < 0 ? 0 : i - 1 > n1 ? n1 : i - 1, c1 = i < 0 ? 0 : i > n1 ? n1 : i;
    const c2 = i + 1 < 0 ? 0 : i + 1 > n1 ? n1 : i + 1, c3 = i + 2 < 0 ? 0 : i + 2 > n1 ? n1 : i + 2;
    let s = 0;
    for (let b = 0; b < 4; b++) {
      let jj = j - 1 + b;
      jj = jj < 0 ? 0 : jj >= ny ? ny - 1 : jj;
      const o = jj * nx;
      let r = 0;
      r += wx0 * (v[o + c0] * scale);
      r += wx1 * (v[o + c1] * scale);
      r += wx2 * (v[o + c2] * scale);
      r += wx3 * (v[o + c3] * scale);
      s += wy[b] * r;
    }
    return s < 0 ? 0 : s;
  }
}


/** Распаковка data/elevation.bin.gz (gzip или уже распакованные сервером байты). */
export async function decodeElevation(meta, buf) {
  let bytes = new Uint8Array(buf);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'function') {
      const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(s).arrayBuffer());
    } else {
      const { gunzipSync } = await import('node:zlib');
      bytes = new Uint8Array(gunzipSync(bytes));
    }
  }
  const v = new Uint16Array(meta.nx * meta.ny);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < v.length; i++) v[i] = dv.getUint16(i * 2, true);
  return new Elevation(meta, v);
}

// ---------- хранилище ----------

export const HEIGHT_RADIUS = 2.0; // радиус влияния высоты гекса, инь (2 расстояния между центрами)

/**
 * Данные гексов. cells — байт на клетку (тип поверхности + вода), elevation — поле высот.
 * Изменения игроков — в this.overrides: ключ y*w+x → {surface?, water?, height?, owner?, objects?}.
 */
export class HexStore {
  constructor({ w, h, cells, elevation, seed = 0 }) {
    this.w = w; this.h = h;
    this.cells = cells;          // текущие (с изменениями)
    this.base = cells.slice();   // исходные, из GeoJSON — нужны для сохранений и воды
    this.elevation = elevation;
    this.seed = seed;
    this.overrides = new Map();
    this.listeners = new Set();
  }

  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  index(x, y) { return y * this.w + x; }

  /** Байт клетки; за краем сетки — море. */
  cell(x, y) { return this.inBounds(x, y) ? this.cells[y * this.w + x] : packCell(0, WATER_ID.sea); }
  surface(x, y) { return SURFACES[cellSurf(this.cell(x, y))]; }
  water(x, y) { return WATERS[cellWater(this.cell(x, y))]; }
  /** 'coast' (побережье), 'bank' (берег) или null — выводится из соседей. */
  shore(x, y) { return this.inBounds(x, y) ? SHORE[cellShore(this.cell(x, y))] : null; }

  /** Высота гекса над морем, инь: изменение игрока или поле высот в центре гекса. */
  height(x, y) {
    const o = this.inBounds(x, y) ? this.overrides.get(y * this.w + x) : null;
    if (o && o.height != null) return o.height;
    const c = hexCenter(x, y);
    return this.elevation.at(c.X, c.Y);
  }

  /** Вариант текстуры: детерминирован от координат и seed мира (смещение и отражение узора). */
  variant(x, y) { return hash32(x, y, this.seed) & 0xffff; }

  /** Все данные гекса. */
  get(x, y) {
    const o = (this.inBounds(x, y) && this.overrides.get(y * this.w + x)) || null;
    let code = null; try { code = formatCode(x, y); } catch { /* вне формата */ }
    return {
      id: this.inBounds(x, y) ? y * this.w + x : null, code, x, y,
      surface: this.surface(x, y), water: this.water(x, y), shore: this.shore(x, y), height: this.height(x, y),
      variant: this.variant(x, y), owner: o?.owner ?? null, objects: o?.objects ?? [],
      changed: !!o,
    };
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  /**
   * Изменяет один гекс. patch: {surface, water, height, owner, objects}. Значение null у height
   * возвращает исходную высоту. Возвращает набор изменившихся видов: 'surface' | 'water' |
   * 'height' | 'owner' | 'objects'. Соседние гексы не меняются.
   */
  set(x, y, patch) {
    if (!this.inBounds(x, y)) throw new RangeError(`Гекс ${x},${y} вне карты`);
    const i = y * this.w + x, prev = this.cells[i];
    const o = { ...(this.overrides.get(i) || {}) };
    const kinds = new Set();
    const heightBefore = 'height' in patch ? this.height(x, y) : 0;
    let surf = cellSurf(prev), water = cellWater(prev);
    if ('water' in patch) {
      const nw = patch.water == null ? 0 : WATER_ID[patch.water];
      if (nw === undefined) throw new TypeError(`Неизвестная вода: ${patch.water}`);
      if (nw !== water) { water = nw; kinds.add('water'); }
      if (water === 1 || water === 2) surf = 0;
      else if (!surf && !('surface' in patch)) surf = cellSurf(this.base[i]) || SURF_ID.plain;
    }
    if ('surface' in patch) {
      const ns = patch.surface == null ? 0 : SURF_ID[patch.surface];
      if (ns === undefined) throw new TypeError(`Неизвестная поверхность: ${patch.surface}`);
      if (ns && (water === 1 || water === 2)) throw new TypeError('У моря и озера нет типа поверхности');
      if (ns !== surf) { surf = ns; kinds.add('surface'); }
    }
    const cell = packCell(surf, water);
    this.cells[i] = cell;
    applyShore(this.cells, this.w, this.h, x - 1, y - 1, x + 2, y + 2); // побережье себя и соседей
    if (cell !== (this.base[i] & LOGIC)) { o.surface = SURFACES[surf]; o.water = WATERS[water]; }
    else { delete o.surface; delete o.water; }
    if ('height' in patch) {
      if (patch.height == null) delete o.height;
      else if (!Number.isFinite(+patch.height) || +patch.height < 0) throw new RangeError(`Неверная высота: ${patch.height}`);
      else o.height = +patch.height;
    }
    for (const k of ['owner', 'objects']) {
      if (!(k in patch)) continue;
      if (JSON.stringify(o[k] ?? null) !== JSON.stringify(patch[k] ?? null)) kinds.add(k);
      if (patch[k] == null) delete o[k]; else o[k] = structuredCloneSafe(patch[k]);
    }
    if (Object.keys(o).length) this.overrides.set(i, o); else this.overrides.delete(i);
    if ('height' in patch && Math.abs(this.height(x, y) - heightBefore) > 1e-9) kinds.add('height');
    if (kinds.size) for (const fn of this.listeners) fn([{ x, y, kinds }]);
    return kinds;
  }

  /** Сохранение изменений игроков (формат с номером версии). */
  serialize() {
    const hexes = [];
    for (const [i, o] of [...this.overrides].sort((a, b) => a[0] - b[0])) hexes.push([i % this.w, Math.floor(i / this.w), o]);
    return { format: SAVE_FORMAT, version: SAVE_VERSION, seed: this.seed, w: this.w, h: this.h, hexes };
  }

  /**
   * Загрузка сохранения. Принимает текущий формат, пустое/старое сохранение (нет поля format
   * или изменений — мир остаётся исходным) и не трогает мир при неизвестной будущей версии.
   * Возвращает список применённых изменений.
   */
  load(save) {
    if (!save || typeof save !== 'object') return [];
    if (save.format && save.format !== SAVE_FORMAT) throw new TypeError('Чужой формат сохранения');
    if ((save.version ?? 1) > SAVE_VERSION) throw new RangeError(`Сохранение версии ${save.version} новее игры`);
    const applied = [];
    const silent = this.listeners; this.listeners = new Set();
    try {
      for (const [x, y, o] of save.hexes || []) {
        if (!this.inBounds(x, y)) continue;
        const kinds = this.set(x, y, o);
        if (kinds.size) applied.push({ x, y, kinds });
      }
    } finally { this.listeners = silent; }
    if (applied.length) for (const fn of this.listeners) fn(applied);
    return applied;
  }
}

function structuredCloneSafe(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }

/** Высота в любой точке (инь): поле высот + интерполяция Шепарда изменений гексов рядом. */
export function heightAt(store, X, Y) {
  return store.elevation.at(X, Y) + shepardDelta(store, X, Y);
}

/**
 * Модифицированная интерполяция Шепарда отклонений высот гексов от поля в радиусе R:
 * w = max(0, 1 − d/R)³ / d²; в центре гекса — точное значение. Гексы без изменений
 * дают отклонение 0, поэтому поле без изменений совпадает с полем генератора.
 */
export function shepardDelta(store, X, Y, R = HEIGHT_RADIUS) {
  if (!store.overrides.size) return 0;
  const yc = Math.round(Y / ROW_H), dy = Math.ceil(R / ROW_H) + 1;
  let sw = 0, sv = 0, any = false;
  for (let y = yc - dy; y <= yc + dy; y++) {
    if (y < 0 || y >= store.h) continue;
    const off = hexRowOff(y), Yc = y * ROW_H;
    for (let x = Math.floor(X - R - off) - 1; x <= Math.ceil(X + R - off) + 1; x++) {
      if (x < 0 || x >= store.w) continue;
      const d = Math.hypot(X - (x + off), Y - Yc);
      if (d >= R) continue;
      const o = store.overrides.get(y * store.w + x);
      const delta = o && o.height != null ? o.height - store.elevation.at(x + off, Yc) : 0;
      if (d < 1e-9) return delta;
      const w = (1 - d / R) ** 3 / (d * d);
      sw += w; sv += w * delta;
      if (delta) any = true;
    }
  }
  return any && sw > 0 ? sv / sw : 0;
}
