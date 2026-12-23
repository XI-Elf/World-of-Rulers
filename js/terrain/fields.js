// Визуальный слой: поля, которые вычисляются из данных гексов (js/terrain/hexstore.js) и
// исходной геометрии воды, и уходят в текстуры WebGL (js/terrain/glterrain.js).
// Это производные данные только для отрисовки: игровые данные из них не берутся.
//
// Все поля заданы в единых мировых координатах (инях) на всю карту, а не по чанкам, поэтому
// значение в точке не зависит от того, каким куском его пересчитывали: швов между чанками нет.
// Каждое поле умеет пересчитать любой прямоугольник своих текселей; для этого функция сама
// читает соседей за краем прямоугольника (запас — halo) и пишет только сам прямоугольник.
// Тест tests/terrain.test.mjs сверяет: пересчёт кусками == пересчёт всей карты.
//
// Поля:
//   h2    — высота, инь (сетка 2 иня): поле генератора + интерполяция Шепарда изменений гексов;
//   light — RGBA8 (2 иня): градиент высоты (R, G), затенение впадин AO (B), расстояние до воды (A);
//   wd    — знаковое расстояние до воды, инь (2 иня, ±64): > 0 — суша, < 0 — вода;
//   sdf   — R8 (1 инь): точное знаковое расстояние до кромки воды (±8 иней): море, озёра, реки;
//   fracA/fracB — RGBA8 (2 иня): доли типов поверхности (для дальнего плана) и «озёрность» воды;
//   fracA = равнина, луг, степь, болото; fracB = песок, скалы, озёрность, глина.

import { ROW_H } from '../coords.js';
import { scanRings, cellSurf, cellWater, shepardDelta, HEIGHT_RADIUS, hash32 } from './hexstore.js';

export const DOMAIN = { x0: -64, y0: -64, w: 5932, h: 2196 }; // инь; за пределами — открытое море
export const C1 = 1, C2 = 2;                                   // размер текселя полей, инь
export const NX1 = DOMAIN.w / C1, NY1 = DOMAIN.h / C1;
export const NX2 = DOMAIN.w / C2, NY2 = DOMAIN.h / C2;
export const SDF_RANGE = 8;     // ± инь в точном поле воды
export const WD_RANGE = 64;     // ± инь в грубом поле расстояния до воды
export const AO_RADIUS = 4;     // тексели (8 иней) — размытие высоты для затенения впадин
export const DILATE = 6;        // тексели — сколько тянуть цвет суши под воду и «озёрность»
export const HEX_DISC = 0.62;   // радиус пятна воды/суши у изменённого игроком гекса, инь

export const texelCenter = (i, cell) => DOMAIN.x0 + (i + 0.5) * cell;
export const texelRow = (j, cell) => DOMAIN.y0 + (j + 0.5) * cell;
/** Тексели сетки (nx, ny, cell), чьи центры лежат в мировом прямоугольнике [X0, X1) × [Y0, Y1). */
export function texelRect(X0, Y0, X1, Y1, cell, nx, ny) {
  const a = (v, o, n) => Math.max(0, Math.min(n, Math.ceil((v - o) / cell - 0.5)));
  return [a(X0, DOMAIN.x0, nx), a(Y0, DOMAIN.y0, ny), a(X1, DOMAIN.x0, nx), a(Y1, DOMAIN.y0, ny)];
}

// ---------- геометрия воды ----------

const SEG_CELL = 8; // инь, ячейка индекса отрезков

// Плотная сетка ячеек по всей области карты (и с запасом): у каждой — отрезки ближе reach.
const IDX_X0 = DOMAIN.x0 - 64, IDX_Y0 = DOMAIN.y0 - 64;
const IDX_W = Math.ceil((DOMAIN.w + 128) / SEG_CELL), IDX_H = Math.ceil((DOMAIN.h + 128) / SEG_CELL);
class SegIndex {
  constructor(reach) { this.reach = reach; this.cells = new Array(IDX_W * IDX_H).fill(null); }
  #cell(i, j) { return i >= 0 && j >= 0 && i < IDX_W && j < IDX_H ? j * IDX_W + i : -1; }
  add(ax, ay, bx, by, extra = 0) {
    const r = this.reach + extra;
    const i0 = Math.floor((Math.min(ax, bx) - r - IDX_X0) / SEG_CELL), i1 = Math.floor((Math.max(ax, bx) + r - IDX_X0) / SEG_CELL);
    const j0 = Math.floor((Math.min(ay, by) - r - IDX_Y0) / SEG_CELL), j1 = Math.floor((Math.max(ay, by) + r - IDX_Y0) / SEG_CELL);
    const seg = [ax, ay, bx, by, extra];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = this.#cell(i, j);
      if (k < 0) continue;
      (this.cells[k] ||= []).push(seg);
    }
  }
  near(X, Y) {
    const k = this.#cell(Math.floor((X - IDX_X0) / SEG_CELL), Math.floor((Y - IDX_Y0) / SEG_CELL));
    return k < 0 ? null : this.cells[k];
  }
}

function segDist(s, X, Y) {
  const [ax, ay, bx, by] = s, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / l2)) : 0;
  return Math.hypot(X - ax - t * dx, Y - ay - t * dy);
}

/** Исходная геометрия воды из GeoJSON поверхности: контур суши (море и озёра — вне его) и реки. */
export class WaterGeometry {
  constructor(fc) {
    this.landRings = [];
    this.coast = new SegIndex(SDF_RANGE + 1);
    this.rivers = new SegIndex(SDF_RANGE + 1);
    for (const f of fc.features) {
      const p = f.properties, g = f.geometry;
      if (p.layer === 'land') {
        this.landRings = g.type === 'Polygon' ? g.coordinates : g.coordinates.flat(1);
        for (const ring of this.landRings) for (let i = 1; i < ring.length; i++) this.coast.add(...ring[i - 1], ...ring[i]);
      } else if (p.layer === 'water' && p.kind === 'river' && !p.dry) { // сухое русло — не вода
        const c = g.coordinates;
        for (let i = 1; i < c.length; i++) this.rivers.add(...c[i - 1], ...c[i], p.width_yin / 2);
      }
    }
  }
}

/**
 * Знаковое расстояние до воды (инь, ±range) в центрах текселей прямоугольника сетки.
 * Вода = вне контура суши (море, озёра) ∪ полосы рек ∪ гексы, превращённые игроком в воду;
 * минус гексы, превращённые в сушу. Знак: < 0 — вода.
 */
export function waterSD(geo, store, cell, i0, j0, i1, j1, range) {
  const w = i1 - i0, out = new Float32Array(w * (j1 - j0));
  if (w <= 0 || j1 <= j0) return out;
  const inside = new Uint8Array(w * (j1 - j0));
  const offX = DOMAIN.x0 + 0.5 * cell;
  // Y строки j — тем же выражением, что texelRow, иначе пересечения посчитаются чуть иначе
  const grid = { origin: DOMAIN.y0 + 0.5 * cell, step: cell, off: () => offX };
  scanRings(geo.landRings, grid, (j, a, b) => {
    a = Math.max(a, i0); b = Math.min(b, i1);
    if (b > a) inside.fill(1, (j - j0) * w + a - i0, (j - j0) * w + b - i0);
  }, j0, j1);
  const discs = changedWaterHexes(store);
  for (let j = j0; j < j1; j++) {
    const Y = DOMAIN.y0 + (j + 0.5) * cell, row = (j - j0) * w;
    const cj = Math.floor((Y - IDX_Y0) / SEG_CELL);
    for (let i = i0; i < i1;) {
      // отрезки и пятна ячейки индекса, в которую попадают тексели [i, iEnd)
      const X0 = DOMAIN.x0 + (i + 0.5) * cell, ci = Math.floor((X0 - IDX_X0) / SEG_CELL);
      let iEnd = Math.min(i1, Math.ceil((IDX_X0 + (ci + 1) * SEG_CELL - DOMAIN.x0) / cell - 0.5));
      if (iEnd <= i) iEnd = i + 1;
      const k0 = cj >= 0 && cj < IDX_H && ci >= 0 && ci < IDX_W ? cj * IDX_W + ci : -1;
      const cs = k0 < 0 ? null : geo.coast.cells[k0], rs = k0 < 0 ? null : geo.rivers.cells[k0];
      const ds = discs ? discs.near(X0, Y) : null;
      if (!cs && !rs && !ds) {
        for (let q = i; q < iEnd; q++) out[row + q - i0] = inside[row + q - i0] ? range : -range;
        i = iEnd;
        continue;
      }
      for (; i < iEnd; i++) {
        const X = DOMAIN.x0 + (i + 0.5) * cell, k = row + i - i0;
        let dl = range;
        if (cs) for (const sg of cs) { const d = segDist(sg, X, Y); if (d < dl) dl = d; }
        let D = inside[k] ? dl : -dl;
        if (rs) for (const sg of rs) { const d = segDist(sg, X, Y) - sg[4]; if (d < D) D = d; }
        if (ds) {
          for (const sg of ds) if (sg[2] > 0) { const d = Math.hypot(X - sg[0], Y - sg[1]) - HEX_DISC; if (d < D) D = d; }
          for (const sg of ds) if (sg[2] < 0) { const d = HEX_DISC - Math.hypot(X - sg[0], Y - sg[1]); if (d > D) D = d; }
        }
        out[k] = D < -range ? -range : D > range ? range : D;
      }
    }
  }
  return out;
}

const isOpenWater = (b) => { const w = cellWater(b); return w === 1 || w === 2 || w === 3; };

// гексы, у которых вода отличается от исходной: [X, Y, +1] — стал водой, [X, Y, −1] — стал сушей
function changedWaterHexes(store) {
  if (!store.overrides.size) return null;
  const R = SDF_RANGE + HEX_DISC + 1;
  let cells = null;
  for (const i of store.overrides.keys()) {
    const a = isOpenWater(store.base[i]), b = isOpenWater(store.cells[i]);
    if (a === b) continue;
    const x = i % store.w, y = Math.floor(i / store.w), X = x + ((y & 1) ? 0.5 : 0), Y = y * ROW_H;
    cells ||= new Map();
    for (let cj = Math.floor((Y - R - IDX_Y0) / SEG_CELL); cj <= Math.floor((Y + R - IDX_Y0) / SEG_CELL); cj++)
      for (let ci = Math.floor((X - R - IDX_X0) / SEG_CELL); ci <= Math.floor((X + R - IDX_X0) / SEG_CELL); ci++) {
        const k = ci + cj * 100003;
        let l = cells.get(k);
        if (!l) cells.set(k, (l = []));
        l.push([X, Y, b ? 1 : -1]);
      }
  }
  return cells && { near: (X, Y) => cells.get(Math.floor((X - IDX_X0) / SEG_CELL) + Math.floor((Y - IDX_Y0) / SEG_CELL) * 100003) };
}

// ---------- поля ----------

export class VisualFields {
  constructor(store, geo) {
    this.store = store;
    this.geo = geo;
    this.h2 = new Float32Array(NX2 * NY2);
    this.wd = new Float32Array(NX2 * NY2);
    this.light = new Uint8Array(NX2 * NY2 * 4);
    this.sdf = new Uint8Array(NX1 * NY1);
    this.fracA = new Uint8Array(NX2 * NY2 * 4);
    this.fracB = new Uint8Array(NX2 * NY2 * 4);
  }

  computeAll() {
    this.heights(0, 0, NX2, NY2);
    this.water(0, 0, NX1, NY1);
    this.waterDist(0, 0, NX2, NY2);
    this.lighting(0, 0, NX2, NY2);
    this.fractions(0, 0, NX2, NY2);
    return this;
  }

  /** Высоты в центрах текселей 2 иня: поле генератора + Шепард изменений гексов. */
  heights(i0, j0, i1, j1) {
    const { store } = this, el = store.elevation, any = [...store.overrides.values()].some((o) => o.height != null);
    for (let j = j0; j < j1; j++) {
      const Y = texelRow(j, C2);
      for (let i = i0; i < i1; i++) {
        const X = texelCenter(i, C2);
        this.h2[j * NX2 + i] = el.at(X, Y) + (any ? shepardDelta(store, X, Y, HEIGHT_RADIUS) : 0);
      }
    }
  }

  /** Точное поле воды, R8: 128 + 16·D (D в инях, ±8). */
  water(i0, j0, i1, j1) {
    const D = waterSD(this.geo, this.store, C1, i0, j0, i1, j1, SDF_RANGE), w = i1 - i0;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      this.sdf[j * NX1 + i] = Math.max(0, Math.min(255, Math.round(128 + 16 * D[(j - j0) * w + i - i0])));
    }
  }

  /** Грубое знаковое расстояние до воды/суши до ±64 иней (евклидово преобразование расстояний). */
  waterDist(i0, j0, i1, j1) {
    const H = Math.ceil(WD_RANGE / C2) + 1;
    const a0 = Math.max(0, i0 - H), b0 = Math.max(0, j0 - H), a1 = Math.min(NX2, i1 + H), b1 = Math.min(NY2, j1 + H);
    const w = a1 - a0, h = b1 - b0;
    if (w <= 0 || h <= 0) return;
    const D = waterSD(this.geo, this.store, C2, a0, b0, a1, b1, 1);
    const toWater = edt(w, h, (k) => D[k] < 0), toLand = edt(w, h, (k) => D[k] >= 0);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const k = (j - b0) * w + i - a0;
      const v = D[k] < 0 ? -Math.sqrt(toLand[k]) * C2 : Math.sqrt(toWater[k]) * C2;
      this.wd[j * NX2 + i] = Math.max(-WD_RANGE, Math.min(WD_RANGE, v));
    }
  }

  /**
   * Градиент высоты, затенение впадин и расстояние до воды в RGBA8.
   * Для света берётся высота с рельефной детализацией (reliefDetail): гребни и промоины
   * на склонах гор. Это только вид освещения — высоты гексов, горизонтали и форма гор
   * в данных не меняются.
   */
  lighting(i0, j0, i1, j1) {
    const { h2 } = this, R = AO_RADIUS, seed = this.store.seed | 0;
    const ci = (i) => Math.min(NX2 - 1, Math.max(0, i)), cj = (j) => Math.min(NY2 - 1, Math.max(0, j));
    // окно с запасом R + 1 (размытие и разности); за краем сетки — значения крайних текселей
    const a0 = i0 - R - 1, b0 = j0 - R - 1, w = i1 - i0 + 2 * R + 2, h = j1 - j0 + 2 * R + 2;
    const hd = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const ii = ci(a0 + i), jj = cj(b0 + j), base = h2[jj * NX2 + ii];
      const sl = Math.hypot(h2[jj * NX2 + ci(ii + 1)] - h2[jj * NX2 + ci(ii - 1)], h2[cj(jj + 1) * NX2 + ii] - h2[cj(jj - 1) * NX2 + ii]) / (2 * C2);
      hd[j * w + i] = base + reliefDetail(texelCenter(ii, C2), texelRow(jj, C2), base, sl, seed);
    }
    const H = (i, j) => hd[(j - b0) * w + (i - a0)];
    // размытие квадратом (2R+1)²: суммы по строкам, затем по столбцам
    const rows = new Float32Array(w * h);
    for (let j = 0; j < h; j++) {
      let sum = 0;
      for (let d = 0; d <= 2 * R && d < w; d++) sum += hd[j * w + d];
      for (let i = R; i + R < w; i++) {
        rows[j * w + i] = sum;
        if (i + R + 1 < w) sum += hd[j * w + i + R + 1] - hd[j * w + i - R];
      }
    }
    const n = (2 * R + 1) ** 2;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const gx = (H(i + 1, j) - H(i - 1, j)) / (2 * C2), gy = (H(i, j + 1) - H(i, j - 1)) / (2 * C2);
      let sum = 0;
      for (let d = -R; d <= R; d++) sum += rows[(j - b0 + d) * w + (i - a0)];
      const blur = sum / n, here = H(i, j);
      const ao = Math.max(0, Math.min(1, 1 - 0.07 * Math.max(0, blur - here)));
      const o = (j * NX2 + i) * 4;
      this.light[o] = encGrad(gx); this.light[o + 1] = encGrad(gy);
      this.light[o + 2] = Math.round(ao * 255);
      this.light[o + 3] = Math.max(0, Math.min(255, Math.round(128 + 2 * this.wd[j * NX2 + i])));
    }
  }

  /**
   * Доли типов поверхности в текселе 2 иня (4 отсчёта по гексам) и «озёрность» воды.
   * Под водой у берега доли тянутся с соседней суши (цвет дна на мелководье); дальше от
   * берега, чем видно дно, — не нужны.
   */
  fractions(i0, j0, i1, j1) {
    const { store } = this, H = DILATE;
    const a0 = Math.max(0, i0 - H), b0 = Math.max(0, j0 - H), a1 = Math.min(NX2, i1 + H), b1 = Math.min(NY2, j1 + H);
    const w = a1 - a0, h = b1 - b0;
    if (w <= 0 || h <= 0) return;
    const fr = new Float32Array(w * h * NF), lake = new Float32Array(w * h), has = new Uint8Array(w * h), hasW = new Uint8Array(w * h);
    const need = new Uint8Array(w * h); // нужно ли тянуть сюда цвет суши / озёрность
    // доли считаются по центрам гексов, попавших в тексель (в текселе 2×2 иня их 4–5)
    const { cells, w: sw, h: sh } = store, cnt = new Uint8Array(w * h), nw = new Uint8Array(w * h), nl = new Uint8Array(w * h);
    const Ya = DOMAIN.y0 + b0 * C2, Yb = DOMAIN.y0 + b1 * C2, Xa = DOMAIN.x0 + a0 * C2, Xb = DOMAIN.x0 + a1 * C2;
    for (let y = Math.max(0, Math.floor(Ya / ROW_H)); y < sh && y * ROW_H < Yb; y++) {
      const Y = y * ROW_H;
      if (Y < Ya) continue;
      const jj = Math.floor((Y - DOMAIN.y0) / C2) - b0;
      if (jj < 0 || jj >= h) continue;
      const off = (y & 1) ? 0.5 : 0;
      for (let x = Math.max(0, Math.floor(Xa - off)); x < sw; x++) {
        const X = x + off;
        if (X < Xa) continue;
        if (X >= Xb) break;
        const ii = Math.floor((X - DOMAIN.x0) / C2) - a0;
        if (ii < 0 || ii >= w) continue;
        const k = jj * w + ii, b = cells[y * sw + x], sf = b & 15, wt = (b >> 4) & 3;
        if (sf) { fr[k * NF + (sf === 7 ? 4 : sf === 13 ? 6 : sf >= 8 ? 5 : sf - 1)]++; cnt[k]++; } // сухое русло — в долю песка, породы — в долю скал, глина — своя доля
        if (wt === 1 || wt === 2) { nw[k]++; if (wt === 2) nl[k]++; }
      }
    }
    for (let j = b0; j < b1; j++) for (let i = a0; i < a1; i++) {
      const k = (j - b0) * w + i - a0;
      if (cnt[k]) { for (let m = 0; m < NF; m++) fr[k * NF + m] /= cnt[k]; has[k] = 1; }
      if (nw[k]) { lake[k] = nl[k] / nw[k]; hasW[k] = 1; }
      else if (!cnt[k]) hasW[k] = 1; // за краем сетки гексов — море
      need[k] = this.wd[j * NX2 + i] > -(DILATE + 1) * C2 ? 1 : 0;
    }
    dilate(fr, has, need, w, h, NF, H);
    dilate(lake, hasW, need, w, h, 1, 2);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const k = (j - b0) * w + i - a0, o = (j * NX2 + i) * 4;
      if (!has[k]) { fr.fill(0, k * NF, k * NF + NF); fr[k * NF] = 1; }
      for (let m = 0; m < 4; m++) this.fracA[o + m] = Math.round(fr[k * NF + m] * 255);
      this.fracB[o] = Math.round(fr[k * NF + 4] * 255); this.fracB[o + 1] = Math.round(fr[k * NF + 5] * 255);
      this.fracB[o + 2] = Math.round((hasW[k] ? lake[k] : 0) * 255); this.fracB[o + 3] = Math.round(fr[k * NF + 6] * 255);
    }
  }
}

// доли поверхности в текселе: равнина, луг, степь, болото, песок, скалы, глина (аудит карты 2026-12-22:
// глина раньше шла в долю песка и издали выглядела песком)
const NF = 7;
const SUB = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];

/** Гекс, в который попадает точка: [x, y] (как coords.hexAt, без создания объекта). */
export function hexIndexAt(X, Y) {
  const r = Y / ROW_H, q = X - r / 2;
  let rq = Math.round(q), rr = Math.round(r), rs = Math.round(-q - r);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs + q + r);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  const odd = ((rr % 2) + 2) % 2;
  return [rq + (rr - odd) / 2, rr];
}

// градиент → байт: e = sign·√(|g|/(1+|g|)), чтобы пологие склоны не теряли точность
export function encGrad(g) { const e = Math.sign(g) * Math.sqrt(Math.abs(g) / (1 + Math.abs(g))); return Math.round(127.5 + 127.5 * e); }
export function decGrad(b) { const e = (b - 127.5) / 127.5, a = e * e; return Math.sign(e) * a / Math.max(1e-6, 1 - a); }

// Заполнение пустых текселей средним заполненных соседей, steps проходов (каждый проход — на 1 тексель).
function dilate(v, has, need, w, h, c, steps) {
  let empty = [];
  for (let k = 0; k < w * h; k++) if (!has[k] && need[k]) empty.push(k);
  let vals = new Float32Array(empty.length * c), done = new Int32Array(empty.length);
  for (let s = 0; s < steps && empty.length; s++) {
    const still = [];
    let nd = 0;
    for (const k of empty) {
      const i = k % w, j = (k - i) / w;
      let n = 0;
      const o = nd * c;
      for (let m = 0; m < c; m++) vals[o + m] = 0;
      for (let dj = -1; dj <= 1; dj++) {
        const jj = j + dj;
        if (jj < 0 || jj >= h) continue;
        for (let di = -1; di <= 1; di++) {
          const ii = i + di;
          if (ii < 0 || ii >= w || !(di || dj)) continue;
          const kk = jj * w + ii;
          if (!has[kk]) continue;
          n++;
          for (let m = 0; m < c; m++) vals[o + m] += v[kk * c + m];
        }
      }
      if (n) { for (let m = 0; m < c; m++) vals[o + m] /= n; done[nd++] = k; }
      else still.push(k);
    }
    for (let q = 0; q < nd; q++) { const k = done[q]; for (let m = 0; m < c; m++) v[k * c + m] = vals[q * c + m]; has[k] = 1; }
    empty = still;
  }
}

// Квадрат евклидова расстояния (в текселях) до ближайшей клетки, где src(k) истинно
// (Felzenszwalb & Huttenlocher). Нет таких клеток — очень большое число.
function edt(w, h, src) {
  const INF = 1e20, f = new Float64Array(w * h);
  for (let k = 0; k < w * h; k++) f[k] = src(k) ? 0 : INF;
  const n = Math.max(w, h), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), line = new Float64Array(n);
  const pass = (len, base, stride) => {
    for (let q = 0; q < len; q++) line[q] = f[base + q * stride];
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let p = v[k], s = (line[q] + q * q - line[p] - p * p) / (2 * q - 2 * p);
      while (s <= z[k]) { k--; p = v[k]; s = (line[q] + q * q - line[p] - p * p) / (2 * q - 2 * p); }
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + line[p]; }
    for (let q = 0; q < len; q++) f[base + q * stride] = d[q];
  };
  for (let i = 0; i < w; i++) pass(h, i, w);
  for (let j = 0; j < h; j++) pass(w, j * w, 1);
  return f;
}

// ---------- рельефная детализация для освещения ----------

// гладкий шум на целочисленной решётке (значения в узлах — хеш координат и seed мира), 0…1
function vnoise(x, y, seed) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const v00 = hash32(i, j, seed) / 4294967296, v10 = hash32(i + 1, j, seed) / 4294967296;
  const v01 = hash32(i, j + 1, seed) / 4294967296, v11 = hash32(i + 1, j + 1, seed) / 4294967296;
  const top = v00 + (v10 - v00) * sx, bot = v01 + (v11 - v01) * sx;
  return top + (bot - top) * sy;
}

/**
 * Гребни и промоины на склонах (инь), детерминированно от мировых координат и seed:
 * гребневой шум (1 − |2n − 1|)², искажённый низкочастотным шумом. Амплитуда растёт с
 * крутизной склона (slope — уклон сглаженного поля высот) и с высотой: на ровных местах
 * детали нет, у гор склоны разбиваются на гребни и лощины, и гора не читается гладким шаром.
 */
const OCT_COS = [0, 1, 2].map((o) => Math.cos(o * 1.1)), OCT_SIN = [0, 1, 2].map((o) => Math.sin(o * 1.1));
export function reliefDetail(X, Y, h, slope, seed) {
  const amp = Math.min(7, 7 * slope + 0.08 * Math.max(0, h - 8)) * Math.min(1, Math.max(0, h - 0.5));
  if (amp <= 0.02) return 0;
  const wx = X + (vnoise(X / 47, Y / 47, seed + 11) - 0.5) * 30, wy = Y + (vnoise(X / 47, Y / 47, seed + 12) - 0.5) * 30;
  let r = 0, a = 1, norm = 0, lam = 12;
  for (let o = 0; o < 3; o++) {
    // поворот каждой октавы, чтобы гребни не шли по осям
    const c = OCT_COS[o], sn = OCT_SIN[o];
    const n = vnoise((wx * c - wy * sn) / lam, (wx * sn + wy * c) / lam, seed + 20 + o);
    const rr = 1 - Math.abs(2 * n - 1);
    r += a * rr * rr; norm += a;
    a *= 0.5; lam *= 0.47;
  }
  return amp * (r / norm - 0.45);
}
