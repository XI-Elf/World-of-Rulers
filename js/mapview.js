// Отрисовка карты сверху: векторная поверхность из GeoJSON + отмывка рельефа + слой объектов.
// Всё рисуется в мировых координатах (инях) на одном canvas, поэтому при любом масштабе
// нет тайлов, швов и пустых участков: за пределами данных — тот же цвет моря.

import { hexCenter, hexAt, ROW_H } from './coords.js';

const SEA = '#2f6585';
const HEX_R = 1 / Math.sqrt(3); // радиус описанной окружности гекса, инь
const HEX_V = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(Math.PI / 6 + k * Math.PI / 3) * HEX_R, Math.sin(Math.PI / 6 + k * Math.PI / 3) * HEX_R]);
const STYLE = {
  land: '#cfc48a',
  meadow: '#cfc48a', steppe: '#d9c58f', forest: '#93a86a', marsh: '#8f9c84', sand: '#e8dcae', rock: '#a49d92',
  lake: '#3a7093', river: '#3a7093',
};
export const GEOLOGY_COLORS = { granite: '#c98a7a', basalt: '#6f6f7d', limestone: '#e6dfc2', sandstone: '#e0a86a', slate: '#7d8fa3', marble: '#f2eee8', clay: '#b9744f', alluvium: '#d8c99a', peat: '#6b5a44' };
export const RESOURCE_COLORS = { stone: '#8c8577', iron: '#8e3b2b', copper: '#c26b2e', tin: '#9aa3ad', lead_silver: '#5f6b7a', gold: '#d9a514', coal: '#222222', salt: '#f4f4f4', clay: '#b9744f', sand: '#e8d79b', gravel: '#a39f94', peat: '#5a4632', guano: '#e9e4cf' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function pathOf(geom) {
  const p = new Path2D();
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  for (const poly of polys) for (const ring of poly) {
    if (!ring.length) continue;
    p.moveTo(ring[0][0], ring[0][1]);
    for (let i = 1; i < ring.length; i++) p.lineTo(ring[i][0], ring[i][1]);
    p.closePath();
  }
  if (geom.type === 'LineString') {
    const c = geom.coordinates;
    p.moveTo(c[0][0], c[0][1]);
    for (let i = 1; i < c.length; i++) p.lineTo(c[i][0], c[i][1]);
  }
  return p;
}

export class MapView {
  constructor(canvas, { grid, surface, objects, relief }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.grid = grid;
    this.cam = { x: grid.maxX / 2, y: (grid.maxY * ROW_H) / 2, s: 0.2 };
    this.target = null; // плавная анимация камеры
    this.selected = null;
    this.hover = null;
    this.onHover = () => {};
    this.onPick = () => {};
    this.#prepare(surface, objects);
    this.relief = new Image();
    this.relief.onload = () => this.invalidate();
    this.relief.src = relief;
    this.#bind();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  #prepare(fc, objects) {
    this.bbox = fc.bbox;
    this.layers = [];
    this.bands = [];
    this.rivers = [];
    this.geology = [];
    this.deposits = [];
    this.showGeology = false;
    for (const f of fc.features) {
      const p = f.properties, path = pathOf(f.geometry);
      if (p.layer === 'water' && p.kind === 'sea') continue; // море — фон
      if (p.layer === 'land') this.land = path;
      else if (p.layer === 'surface') this.layers.push({ kind: p.kind, path });
      else if (p.layer === 'relief') this.bands.push({ min: p.min_yin, path });
      else if (p.kind === 'lake') this.layers.push({ kind: 'lake', path, water: true });
      else if (p.kind === 'river') this.rivers.push({ width: p.width_yin, path });
      else if (p.layer === 'geology') this.geology.push({ kind: p.kind, path });
      else if (p.layer === 'deposit') this.deposits.push({ ...p, path });
    }
    // объекты (деревья, здания…) — отдельный слой, грузится кусками по мере приближения
    this.objIndex = objects;
    this.objBase = objects.base;
    this.chunks = new Map(); // "i,j" -> {state, list, cells}
  }

  #chunkKey(x, y) { const C = this.objIndex.chunk_size_yin; return `${Math.floor(x / C)},${Math.floor(y / C)}`; }

  #loadChunk(key) {
    let c = this.chunks.get(key);
    if (c) return c.promise;
    const meta = this.objIndex.chunks[key];
    c = { list: [], cells: new Map() };
    c.promise = !meta ? Promise.resolve(c) : fetch(`${this.objBase}/${meta.file}`).then((r) => r.json()).then((d) => {
      for (const [type, variant, x, y, size] of d.objects) {
        c.list.push({ type, variant, x, y, size });
        const h = hexAt(x, y), k = `${h.x},${h.y}`;
        c.cells.set(k, (c.cells.get(k) || 0) + 1);
      }
      this.invalidate();
      return c;
    }).catch(() => { this.chunks.delete(key); return c; });
    this.chunks.set(key, c);
    return c.promise;
  }

  /** Число объектов на поле (x, y). */
  async objectsInCell(x, y) {
    const { X, Y } = hexCenter(x, y);
    const c = await this.#loadChunk(this.#chunkKey(X, Y));
    return c.cells.get(`${x},${y}`) || 0;
  }

  // ---------- камера ----------
  // W/H — размер области отрисовки в css-пикселях; при рендере кэша подменяются на его размер
  get W() { return this._vw ?? this.canvas.clientWidth; }
  get H() { return this._vh ?? this.canvas.clientHeight; }
  toWorld(sx, sy) { return [this.cam.x + (sx - this.W / 2) / this.cam.s, this.cam.y - (sy - this.H / 2) / this.cam.s]; }
  toScreen(x, y) { return [(x - this.cam.x) * this.cam.s + this.W / 2, this.H / 2 - (y - this.cam.y) * this.cam.s]; }
  get minScale() { return Math.min(this.W / (this.grid.maxX + 400), this.H / (this.grid.maxY * ROW_H + 400)) * 0.6; }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.invalidate(true);
  }

  fitScale() { return Math.min((this.W - 40) / (this.grid.maxX + 1), (this.H - 40) / (this.grid.maxY * ROW_H + 1)); }

  fit(instant = false) { this.flyTo(this.grid.maxX / 2, (this.grid.maxY * ROW_H) / 2, this.fitScale(), instant); }

  flyTo(x, y, s, instant = false) {
    s = clamp(s, this.minScale, 120);
    if (instant || !this.W) { Object.assign(this.cam, { x, y, s }); this.target = null; this.draw(); return; }
    this.target = { x, y, s, from: { ...this.cam }, t0: performance.now(), dur: 650, anchor: null };
    this.draw();
  }

  /** Плавный зум относительно точки экрана (по умолчанию — центр). */
  zoomBy(k, sx = this.W / 2, sy = this.H / 2) {
    const base = this.target && this.target.anchor ? this.target : { s: this.cam.s };
    const s = clamp(base.s * k, this.minScale, 120);
    const [wx, wy] = this.toWorld(sx, sy);
    this.target = { s, anchor: { wx, wy, sx, sy } };
    this.draw();
  }

  setSelected(f) { this.selected = f; this.draw(); }

  /** Сцена (всё, кроме наведения/выделения) устарела: перерисовать кэш (сразу или в простое). */
  invalidate(now = false) {
    if (this.cache) this.cache.dirty = true;
    if (now) this.cache = null;
    this.draw();
  }

  #step(now) {
    const t = this.target;
    if (!t) return false;
    if (t.anchor) { // экспоненциальное приближение масштаба, точка под курсором остаётся на месте
      const ls = Math.log(this.cam.s), lt = Math.log(t.s);
      const ns = Math.abs(lt - ls) < 0.002 ? t.s : Math.exp(ls + (lt - ls) * 0.22);
      this.cam.s = ns;
      this.cam.x = t.anchor.wx - (t.anchor.sx - this.W / 2) / ns;
      this.cam.y = t.anchor.wy + (t.anchor.sy - this.H / 2) / ns;
      if (ns === t.s) this.target = null;
      return true;
    }
    const u = clamp((now - t.t0) / t.dur, 0, 1), e = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
    const ls = Math.log(t.from.s) + (Math.log(t.s) - Math.log(t.from.s)) * e;
    this.cam.s = Math.exp(ls);
    this.cam.x = t.from.x + (t.x - t.from.x) * e;
    this.cam.y = t.from.y + (t.y - t.from.y) * e;
    if (u >= 1) this.target = null;
    return true;
  }

  draw() {
    if (this.raf) return;
    this.raf = requestAnimationFrame((now) => {
      this.raf = 0;
      const moving = this.#step(now) || this.#inertia();
      this.#paint(moving || this.pointers.size > 0);
      if (moving) this.draw();
    });
  }

  // ---------- отрисовка ----------
  // Векторная сцена (суша, поверхность, рельеф, реки, деревья, сетка) дорогая: сотни тысяч
  // вершин. Поэтому она рисуется в закадровый холст с запасом 25% по краям, а каждый кадр
  // только переносит/масштабирует этот снимок и рисует поверх наведение и выделение.
  // Полная перерисовка — когда камера остановилась (~120 мс простоя) или снимок уже
  // не покрывает экран / слишком растянут.
  #paint(moving) {
    const { ctx, cam } = this, dpr = window.devicePixelRatio || 1;
    const W = this.W, H = this.H;
    let c = this.cache;
    const place = () => {
      const k = cam.s / c.cam.s;
      const ox = (c.cam.x - cam.x) * cam.s - (c.w / 2) * k + W / 2;
      const oy = H / 2 + (c.cam.y - cam.y) * cam.s - (c.h / 2) * k;
      return { k, ox, oy, covers: ox <= 0.5 && oy <= 0.5 && ox + c.w * k >= W - 0.5 && oy + c.h * k >= H - 0.5 };
    };
    let pl = c && place();
    if (!c || !pl.covers || pl.k < 0.55 || pl.k > 2.2 || (!moving && c.dirty)) { this.#renderCache(); c = this.cache; pl = place(); }
    clearTimeout(this.idleTimer);
    const exact = c.cam.x === cam.x && c.cam.y === cam.y && c.cam.s === cam.s;
    if (!exact || c.dirty) this.idleTimer = setTimeout(() => { if (!this.target && !this.vel) this.invalidate(); }, 120);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
    ctx.fillStyle = SEA; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(c.canvas, pl.ox, pl.oy, c.w * pl.k, c.h * pl.k);
    this.#paintMarks(cam.s);
  }

  #renderCache() {
    const dpr = window.devicePixelRatio || 1, M = 0.25;
    const vw = this.canvas.clientWidth, vh = this.canvas.clientHeight;
    // запас целый и одинаковый с двух сторон — снимок ложится на экран без полупиксельного сдвига
    const w = vw + 2 * Math.ceil(vw * M), h = vh + 2 * Math.ceil(vh * M);
    const old = this.cache;
    const canvas = old && old.canvas.width === Math.round(w * dpr) && old.canvas.height === Math.round(h * dpr)
      ? old.canvas : Object.assign(document.createElement('canvas'), { width: Math.round(w * dpr), height: Math.round(h * dpr) });
    const main = this.ctx;
    this.ctx = canvas.getContext('2d'); this._vw = w; this._vh = h;
    try { this.#paintScene(); } finally { this.ctx = main; this._vw = this._vh = undefined; }
    this.cache = { canvas, w, h, cam: { ...this.cam }, dirty: false };
    this.stats = (this.stats || 0) + 1; // число полных перерисовок (для замеров)
  }

  #paintScene() {
    const { ctx, cam } = this, dpr = window.devicePixelRatio || 1, s = cam.s;
    const W = this.W, H = this.H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = SEA; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (W / 2 - cam.x * s), dpr * (H / 2 + cam.y * s));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!this.land) return;
    // мелководье вдоль берега — ширина в инях, поэтому одинакова при любом масштабе
    ctx.strokeStyle = 'rgba(120,180,200,.16)'; ctx.lineWidth = 40; ctx.stroke(this.land);
    ctx.strokeStyle = 'rgba(150,200,215,.22)'; ctx.lineWidth = 14; ctx.stroke(this.land);
    // суша (луг) и типы поверхности
    ctx.fillStyle = STYLE.land; ctx.fill(this.land, 'evenodd');
    for (const l of this.layers) if (!l.water) { ctx.fillStyle = STYLE[l.kind]; ctx.fill(l.path, 'evenodd'); }
    // пояса высот: чем выше, тем светлее и теплее
    for (const b of this.bands) {
      ctx.fillStyle = `rgba(120,95,60,${0.035 + b.min * 0.0016})`;
      ctx.fill(b.path, 'evenodd');
    }
    // отмывка рельефа — одна гладкая растровая подложка на всю карту
    if (this.relief.complete && this.relief.naturalWidth) {
      const [x0, y0, x1, y1] = this.bbox;
      ctx.save();
      ctx.clip(this.land, 'evenodd');
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.translate(x0, y1); ctx.scale(1, -1);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(this.relief, 0, 0, x1 - x0, y1 - y0);
      ctx.restore();
    }
    // горизонтали
    const ca = smooth(0.35, 1.2, s) * 0.5;
    if (ca > 0.01) {
      ctx.lineWidth = 1 / s;
      for (const b of this.bands) { ctx.strokeStyle = `rgba(90,70,40,${ca})`; ctx.stroke(b.path); }
    }
    // водоёмы
    for (const l of this.layers) if (l.water) {
      ctx.fillStyle = STYLE.lake; ctx.fill(l.path, 'evenodd');
      ctx.strokeStyle = 'rgba(160,205,220,.5)'; ctx.lineWidth = 1.5 / s; ctx.stroke(l.path);
    }
    ctx.strokeStyle = STYLE.river;
    for (const r of this.rivers) { ctx.lineWidth = Math.max(r.width, 1.4 / s); ctx.stroke(r.path); }
    // береговая линия
    ctx.strokeStyle = 'rgba(95,82,45,.7)'; ctx.lineWidth = 1.2 / s; ctx.stroke(this.land);

    if (this.showGeology) {
      ctx.globalAlpha = 0.62;
      for (const g of this.geology) { ctx.fillStyle = GEOLOGY_COLORS[g.kind]; ctx.fill(g.path, 'evenodd'); }
      ctx.globalAlpha = 1;
    }
    this.#paintObjects(s);
    this.#paintDeposits(s);
    this.#paintGrid(s);
  }

  setGeology(on) { this.showGeology = on; this.invalidate(true); }

  #paintDeposits(s) {
    const { ctx } = this, dpr = window.devicePixelRatio || 1;
    const [ax, ay, bx, by] = this.#visible(40);
    const outline = smooth(0.6, 1.5, s);
    if (outline > 0.01) { // границы месторождений
      // у гор и скал зона совпадает с серым пятном скал; у прочих (глина, песок, торф…)
      // своего пятна на карте нет — заливаем зону цветом ресурса
      for (const d of this.deposits) {
        if (d.origin === 'гора' || d.origin === 'скалы') continue;
        const [cx, cy] = d.center;
        if (cx < ax || cx > bx || cy < ay || cy > by) continue;
        ctx.globalAlpha = 0.45 * outline; ctx.fillStyle = RESOURCE_COLORS[d.resources[0]]; ctx.fill(d.path, 'evenodd');
      }
      ctx.globalAlpha = 1;
      ctx.setLineDash([4 / s, 3 / s]); ctx.lineWidth = 1.4 / s;
      for (const d of this.deposits) {
        const [cx, cy] = d.center;
        if (cx < ax || cx > bx || cy < ay || cy > by) continue;
        ctx.strokeStyle = `rgba(60,40,20,${0.7 * outline})`; ctx.stroke(d.path);
      }
      ctx.setLineDash([]);
    }
    const ma = smooth(0.3, 0.6, s);
    if (ma <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = ma;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const size = clamp(2 + s * 6, 3, 7), labels = s >= 1.2;
    ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
    for (const d of this.deposits) {
      const [cx, cy] = d.center;
      if (cx < ax || cx > bx || cy < ay || cy > by) continue;
      const [sx, sy] = this.toScreen(cx, cy);
      const res = d.resources;
      // главный ресурс — заливка, руда поверх камня — кольцо
      const main = res.length > 1 ? res[1] : res[0];
      ctx.beginPath(); ctx.moveTo(sx, sy - size); ctx.lineTo(sx + size, sy); ctx.lineTo(sx, sy + size); ctx.lineTo(sx - size, sy); ctx.closePath();
      ctx.fillStyle = RESOURCE_COLORS[main]; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2; ctx.stroke();
      if (labels) {
        const t = d.name;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.strokeText(t, sx + size + 4, sy);
        ctx.fillStyle = '#2b2418'; ctx.fillText(t, sx + size + 4, sy);
      }
    }
    ctx.restore();
  }

  #visible(pad = 0) {
    const [ax, by] = this.toWorld(0, 0), [bx, ay] = this.toWorld(this.W, this.H);
    return [ax - pad, ay - pad, bx + pad, by + pad];
  }

  #paintObjects(s) {
    const alpha = smooth(3, 6, s);
    // рисуются только здания; пока их нет — куски объектов для карты даже не грузим
    if (alpha <= 0.01 || !(this.objIndex.variants?.building || []).length) return;
    const { ctx } = this, [ax, ay, bx, by] = this.#visible(1), C = this.objIndex.chunk_size_yin;
    ctx.globalAlpha = alpha;
    for (let j = Math.floor(ay / C); j <= Math.floor(by / C); j++) for (let i = Math.floor(ax / C); i <= Math.floor(bx / C); i++) {
      const key = `${i},${j}`;
      if (!this.objIndex.chunks[key]) continue;
      const c = this.chunks.get(key);
      if (!c) { this.#loadChunk(key); continue; }
      for (const o of c.list) {
        if (o.x < ax || o.x > bx || o.y < ay || o.y > by) continue;
        const r = Math.max(o.size, 0.8 / s);
        // деревья остаются в данных (счёт в карточке поля), но кружками на карте не рисуются
        if (o.type === 'building') {
          ctx.fillStyle = '#7a4b33'; ctx.fillRect(o.x - r, o.y - r, 2 * r, 2 * r);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  #hexPath(ctx, x, y) {
    const { X, Y } = hexCenter(x, y);
    ctx.moveTo(X + HEX_V[0][0], Y + HEX_V[0][1]);
    for (let k = 1; k < 6; k++) ctx.lineTo(X + HEX_V[k][0], Y + HEX_V[k][1]);
    ctx.closePath();
  }

  #gridPattern(ctx, s, dpr, alpha) {
    const P = 2 * ROW_H; // период по y
    const tw = Math.max(2, Math.round(s * dpr)), th = Math.max(2, Math.round(s * dpr * P));
    const key = `${tw},${th},${alpha.toFixed(3)}`;
    if (this.gridTile && this.gridTile.key === key && this.gridTile.ctx === ctx) return this.gridTile.pattern;
    const tile = Object.assign(document.createElement('canvas'), { width: tw, height: th });
    const t = tile.getContext('2d');
    t.setTransform(tw, 0, 0, th / P, 0, 0); // плитка в мировых единицах: 1 × √3
    t.strokeStyle = `rgba(40,40,30,${alpha})`; t.lineWidth = 1 / s; t.lineJoin = 'miter'; t.lineCap = 'butt';
    t.beginPath();
    // у каждого гекса только З, СЗ и СВ стороны — остальные принадлежат соседям
    for (let y = -1; y <= 2; y++) for (let x = -1; x <= 1; x++) {
      const X = x + 0.5 * (y & 1), Y = y * ROW_H, v = HEX_V;
      t.moveTo(X + v[3][0], Y + v[3][1]); t.lineTo(X + v[2][0], Y + v[2][1]);
      t.lineTo(X + v[1][0], Y + v[1][1]); t.lineTo(X + v[0][0], Y + v[0][1]);
    }
    t.stroke();
    const pattern = ctx.createPattern(tile, 'repeat');
    pattern.setTransform(new DOMMatrix([1 / tw, 0, 0, P / th, 0, 0]));
    this.gridTile = { key, ctx, pattern };
    return pattern;
  }

  #paintGrid(s) {
    const { ctx, grid } = this;
    const ga = smooth(6, 14, s);
    const dpr = window.devicePixelRatio || 1;
    if (ga > 0.01) {
      const [vx0, vy0, vx1, vy1] = this.#visible(1);
      const ax = Math.max(0, Math.floor(vx0) - 1), bx = Math.min(grid.maxX, Math.ceil(vx1) + 1);
      const ay = Math.max(0, Math.floor(vy0 / ROW_H) - 1), by = Math.min(grid.maxY, Math.ceil(vy1 / ROW_H) + 1);
      if (ax <= bx && ay <= by) {
        // Сетка периодична: период 1 инь по x и √3 по y (два ряда). Рисуем одну плитку
        // в масштабе экрана и заливаем ею видимую область — одна заливка вместо десятков
        // тысяч отрезков.
        ctx.fillStyle = this.#gridPattern(ctx, s, dpr, 0.24 * ga);
        const gx0 = Math.max(vx0, -1), gx1 = Math.min(vx1, grid.maxX + 1.5);
        const gy0 = Math.max(vy0, -ROW_H), gy1 = Math.min(vy1, (grid.maxY + 1) * ROW_H);
        if (gx1 > gx0 && gy1 > gy0) ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
        const la = smooth(40, 64, s);
        if (la > 0.01) { // связи между соседними гексами суши, 1 инь между центрами
          ctx.strokeStyle = `rgba(70,50,20,${0.45 * la})`; ctx.lineWidth = 2 / s;
          ctx.beginPath();
          for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
            if (!grid.isLand(x, y)) continue;
            const c = hexCenter(x, y);
            const nbs = [[x + 1, y], ...(y % 2 ? [[x, y + 1], [x + 1, y + 1]] : [[x - 1, y + 1], [x, y + 1]])];
            for (const [nx, ny] of nbs) if (grid.isLand(nx, ny)) { // связка через общую сторону
              const d = hexCenter(nx, ny);
              ctx.moveTo(c.X + (d.X - c.X) * 0.32, c.Y + (d.Y - c.Y) * 0.32); ctx.lineTo(c.X + (d.X - c.X) * 0.68, c.Y + (d.Y - c.Y) * 0.68);
            }
          }
          ctx.stroke();
        }
      }
    }
  }

  /** Наведение и выделение — рисуются каждый кадр поверх снимка сцены, это дёшево. */
  #paintMarks(s) {
    const { ctx } = this, dpr = window.devicePixelRatio || 1, cam = this.cam;
    ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (this.W / 2 - cam.x * s), dpr * (this.H / 2 + cam.y * s));
    const mark = (f, color, width) => {
      ctx.save();
      ctx.beginPath(); this.#hexPath(ctx, f.x, f.y);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
      ctx.restore();
    };
    if (this.hover && s >= 6) mark(this.hover, 'rgba(255,255,255,.9)', 1.5);
    if (this.selected) {
      if (s >= 6) mark(this.selected, '#b0412e', 3);
      else {
        const c = hexCenter(this.selected.x, this.selected.y), [sx, sy] = this.toScreen(c.X, c.Y);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#b0412e'; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
  }

  // ---------- ввод: перетаскивание с инерцией, колесо, щипок ----------
  #inertia() {
    const v = this.vel;
    if (!v || this.pointers.size) return false;
    this.cam.x -= v.x; this.cam.y += v.y;
    v.x *= 0.9; v.y *= 0.9;
    if (Math.hypot(v.x, v.y) * this.cam.s < 0.2) { this.vel = null; return false; }
    return true;
  }

  #bind() {
    const c = this.canvas;
    this.pointers = new Map();
    let drag = null, pinch = null;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, pos(e));
      this.target = null; this.vel = null;
      if (this.pointers.size === 1) drag = { p: pos(e), moved: false, last: pos(e), t: performance.now() };
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: this.cam.s };
        drag = null;
      }
    });
    c.addEventListener('pointermove', (e) => {
      const p = pos(e);
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p);
      if (pinch && this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const [wx, wy] = this.toWorld(...mid);
        this.cam.s = clamp(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, this.minScale, 120);
        this.cam.x = wx - (mid[0] - this.W / 2) / this.cam.s; this.cam.y = wy + (mid[1] - this.H / 2) / this.cam.s;
        this.draw();
        return;
      }
      if (drag) {
        const dx = p[0] - drag.last[0], dy = p[1] - drag.last[1];
        if (Math.abs(p[0] - drag.p[0]) + Math.abs(p[1] - drag.p[1]) > 4) { drag.moved = true; c.classList.add('dragging'); }
        if (drag.moved) {
          this.cam.x -= dx / this.cam.s; this.cam.y += dy / this.cam.s;
          this.vel = { x: dx / this.cam.s, y: dy / this.cam.s };
        }
        drag.last = p; drag.t = performance.now();
      }
      const [wx, wy] = this.toWorld(...p);
      this.hover = hexAt(wx, wy);
      this.onHover(this.hover);
      this.draw();
    });
    const end = (e) => {
      this.pointers.delete(e.pointerId);
      c.classList.remove('dragging');
      if (pinch) { if (this.pointers.size < 2) pinch = null; drag = null; return; }
      if (drag && !drag.moved && e.type === 'pointerup' && this.hover) { this.vel = null; this.onPick(this.hover); }
      if (drag && performance.now() - drag.t > 80) this.vel = null; // отпустили без движения — без инерции
      drag = null;
      this.draw();
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => { if (!this.pointers.size) { this.hover = null; this.onHover(null); this.draw(); } });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [sx, sy] = pos(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      this.zoomBy(Math.exp(-dy * 0.0018), sx, sy);
    }, { passive: false });
  }
}
