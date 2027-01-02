// Отрисовка карты сверху: векторная поверхность из GeoJSON + отмывка рельефа + слой объектов.
// Всё рисуется в мировых координатах (инях) на одном canvas, поэтому при любом масштабе
// нет тайлов, швов и пустых участков: за пределами данных — тот же цвет моря.

import { contour, pathOf as contourPath, boundsOf, lordHue } from './settlements.js';
import { hexCenter, hexAt, ROW_H } from './coords.js';
import { loadTexture, ORE_TEXTURES, ORE_ALPHA, TILE_YIN } from './textures.js';
import { paintBuilt, treesGone } from './builtarea.js';
import { treeAt, treeCode, treeSprites, groupUrl, GROUP_ASPECT, TREE_KEYS, STAGE_H, ATLAS_ROWS, treeLayer } from './trees.js';

/** Мягкое пятно лесной подстилки (тень под кронами), рисуется растянутым на гекс. */
let floorImg = null;
function treeFloor() {
  if (floorImg) return floorImg;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(38,52,22,1)'); gr.addColorStop(0.55, 'rgba(38,52,22,0.6)'); gr.addColorStop(1, 'rgba(38,52,22,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (floorImg = c);
}
/** Тень дерева на земле: мягкий тёмный овал (свет с северо-запада, тень к юго-востоку). */
let shadowImg = null;
function treeShadow() {
  if (shadowImg) return shadowImg;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(30,32,12,0.36)'); gr.addColorStop(0.6, 'rgba(30,32,12,0.18)'); gr.addColorStop(1, 'rgba(30,32,12,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (shadowImg = c);
}
import { RESOURCE_NAMES } from './surface.js';
import { visibleDeposits, oreOf } from './hidden.js';
import { mapOffset, MAP_PAWN_R, PAWN_SLOTS } from './pawns.js';
import { portraitOf } from './lordface.js';
const PAWN_ORDER = PAWN_SLOTS.map((s) => s.i);

const SEA = '#2f6585';
const HEX_R = 1 / Math.sqrt(3); // радиус описанной окружности гекса, инь
// названия поселений, пунктир границы и круг района влияния — с этого масштаба (пикселей на инь)
const LABEL_MIN = 1.4;
const HEX_V = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(Math.PI / 6 + k * Math.PI / 3) * HEX_R, Math.sin(Math.PI / 6 + k * Math.PI / 3) * HEX_R]);
// Рисованные текстуры поверхности заливаются узором постоянного размера в инях (TILE_YIN), как на
// ландшафте WebGL: при зуме рисунок не меняется, только становится мельче.
const TEX_KINDS = ['plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'sea', 'lake', 'granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay', ...ORE_TEXTURES];
const STYLE = {
  land: '#cfc48a',
  plain: '#cfc48a', meadow: '#b5c37a', steppe: '#d9c58f', marsh: '#8f9c84', sand: '#e8dcae', rock: '#a49d92',
  lake: '#3a7093', river: '#3a7093', drybed: '#b99a6a',
  // цвет — пока текстура не загрузилась (средний цвет рисунка автора)
  granite: '#9c8c7d', basalt: '#3c3b3a', limestone: '#bfaa8a', sandstone: '#bc7d4c', marble: '#d7d7d8', clay: '#b1542b',
};
export const GEOLOGY_COLORS = { granite: '#c98a7a', basalt: '#6f6f7d', limestone: '#e6dfc2', sandstone: '#e0a86a', slate: '#7d8fa3', marble: '#f2eee8', clay: '#b9744f', alluvium: '#d8c99a', peat: '#6b5a44' };
export const RESOURCE_COLORS = { stone: '#8c8577', granite: '#c98a7a', basalt: '#6f6f7d', limestone: '#e6dfc2', sandstone: '#e0a86a', marble: '#f2eee8', iron: '#8e3b2b', copper: '#c26b2e', tin: '#9aa3ad', lead: '#5f6b7a', silver: '#c7ccd3', gold: '#d9a514', coal: '#222222', salt: '#f4f4f4', clay: '#b9744f', sand: '#e8d79b', gravel: '#a39f94', peat: '#5a4632', guano: '#e9e4cf' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Руды (просьба автора, 2026-12-22): видны только на наибольшем приближении (MAX_SCALE) и ещё три
// нажатия «−» (каждое — в ZOOM_STEP раз) от него; масштаб узора руды постоянный — 1/64 иня на
// пиксель картинки (плитка ≈ 16 × 24 иня), поэтому рисунок не смещается при приближении.
export const MAX_SCALE = 120, ZOOM_STEP = 1.6;
export const ORE_MIN_SCALE = MAX_SCALE / ZOOM_STEP ** 3;
/** Без WebGL: с какого приближения деревья рисуются по одному; дальше — слой леса картинкой. */
const TREE_SPRITE_SCALE = 9;
// цвет кроны породы на дальних приближениях (по атласам, приглушён как деревья)
const FOREST_RGB = { oak: [78, 96, 42], birch: [122, 136, 66], pine: [70, 84, 46] };
function buildForestCanvas(l) {
  const W = Math.ceil(l.w / 2), H = Math.ceil(l.h / 2);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  const acc = new Float32Array(W * H * 4);
  for (let y = 0; y < l.h; y++) {
    const row = H - 1 - (y >> 1);
    for (let x = 0; x < l.w; x++) {
      const i = y * l.w + x, sp = l.sp[i];
      if (!sp) continue;
      const rgb = FOREST_RGB[l.species[sp - 1]] || [80, 96, 50], t = treeCode('', l.sc[i]), cnt = t.count, st = t.stage;
      const a = Math.min(1, (0.2 + 0.2 * cnt) * (st <= 2 ? 0.45 : t.dead ? 0.6 : 1)); // мёртвые без листвы — реже
      const v = 0.85 + 0.3 * (((x * 73856093) ^ (y * 19349663)) >>> 0) / 4294967296; // крапчатость крон
      const o = (row * W + (x >> 1)) * 4;
      acc[o] += rgb[0] * v * a; acc[o + 1] += rgb[1] * v * a; acc[o + 2] += rgb[2] * v * a; acc[o + 3] += a;
    }
  }
  for (let p = 0; p < W * H; p++) {
    const a = acc[p * 4 + 3];
    if (!a) continue;
    d[p * 4] = acc[p * 4] / a; d[p * 4 + 1] = acc[p * 4 + 1] / a; d[p * 4 + 2] = acc[p * 4 + 2] / a;
    d[p * 4 + 3] = Math.min(255, (a / 4) * 255 * 0.95);
  }
  g.putImageData(img, 0, 0);
  return c;
}
const ORE_TEX_SCALE = 1 / 64;
// перерисовка снимка частями: мс за кадр; запас отбора в полосе — в инях и в css-пикселях
const JOB_MS = 8, JOB_IDLE_MS = 30, STRIP_PAD_YIN = 4, STRIP_PAD_PX = 64;
// Плотность пикселей ограничена 2: на телефонах с 3x закадровый снимок сцены иначе в 2,25 раза
// больше по площади, а разница на глаз не видна.
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
// Ввод: сдвиг пальца/мыши до этого порога (в css-пикселях) — ещё касание, дальше — перетаскивание.
const SLOP = { mouse: 4, pen: 8, touch: 10 };
const HOLD_MS = 420;      // удержание без движения — режим прицела
const TAP_MIN_HEX = 14;   // гекс мельче этого на экране — касание приближает, а не открывает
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

/** Рамка геометрии: [x0, y0, x1, y1]. */
function boxOf(geom) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of geom.coordinates.flat(geom.type === 'MultiPolygon' ? 2 : 1)) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  return b;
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
    this.pawns = [];        // пешки игроков (js/pawns.js): рисуются каждый кадр поверх снимка
    this.pawnSel = null;    // выбранная своя пешка — синяя подсветка
    this.pawnTarget = null; // клетка, куда игрок собирается её отправить
    this.#prepare(surface, objects);
    this.tiles = {}; // рисунки поверхности; пока их нет — сплошные цвета STYLE
    this.reliefUrl = relief;
    this.#bind();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  /**
   * Рисунки для 2D-карты: поверхность и отмывка рельефа. Нужны, только если ландшафта WebGL не будет: пока он
   * строится, карта — сплошными цветами. Раньше она успевала перерисоваться и с рисунками, и это
   * останавливало телефон на секунды ради картинки, которую тут же сменял ландшафт.
   */
  loadGround() {
    if (this.relief) return;
    this.relief = new Image();
    this.relief.onload = () => { if (!this.terrain) this.invalidate(); };
    this.relief.src = this.reliefUrl;
    this.#loadTiles(TEX_KINDS); // одна перерисовка на все сразу: каждая стоит сотни миллисекунд
  }
  /** Рисунки kinds, уже распакованные: иначе браузер распаковывал бы их посреди отрисовки. */
  async #loadTiles(kinds) {
    await Promise.all(kinds.map(async (k) => {
      const t = await loadTexture(k).catch(() => null);
      if (!t || this.tiles[k]) return;
      await t.decode?.().catch(() => {});
      this.tiles[k] = t;
    }));
    this.invalidate();
  }

  #prepare(fc, objects) {
    this.bbox = fc.bbox;
    this.layers = [];
    this.bands = [];
    this.rivers = [];
    this.geology = [];
    this.deposits = [];
    this.ores = []; // зоны руд: рисунок руды поверх поверхности
    this.showGeology = false;
    for (const f of fc.features) {
      const p = f.properties, path = pathOf(f.geometry);
      if (p.layer === 'water' && p.kind === 'sea') continue; // море — фон
      if (p.layer === 'land') this.land = path;
      else if (p.layer === 'surface') this.layers.push({ kind: p.kind, path });
      else if (p.layer === 'relief') this.bands.push({ min: p.min_yin, path });
      else if (p.kind === 'lake') this.layers.push({ kind: 'lake', path, water: true });
      else if (p.kind === 'river') this.rivers.push({ width: p.width_yin, path, dry: !!p.dry });
      else if (p.layer === 'geology') this.geology.push({ kind: p.kind, path });
      else if (p.layer === 'deposit') {
        // руды и уголь на карте не отмечаются (js/hidden.js): игрок ищет их глазами
        const [d] = visibleDeposits([p]);
        if (d) this.deposits.push({ ...d, path });
        // но сама руда видна на карте неприметным рисунком — её ищут глазами
        const ore = oreOf(p);
        if (ore) this.ores.push({ kind: `ore_${ore}`, path, box: boxOf(f.geometry) });
      }
    }
    // объекты (здания и т. п.) — отдельный слой, грузится кусками по мере приближения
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
        c.list.push({ type, variant, x, y, size, z: this.heightAt ? this.heightAt(x, y) : 0 }); // z — высота места по полю высот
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
    const dpr = pixelRatio();
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.#sizePawnLayer();
    this.invalidate(true);
  }

  fitScale() { return Math.min((this.W - 40) / (this.grid.maxX + 1), (this.H - 40) / (this.grid.maxY * ROW_H + 1)); }

  fit(instant = false) { this.flyTo(this.grid.maxX / 2, (this.grid.maxY * ROW_H) / 2, this.fitScale(), instant); }

  /** Показать прямоугольник мира [x0, y0, x1, y1] (инь) целиком, с полями; не крупнее maxS. */
  flyToRect([x0, y0, x1, y1], maxS = Infinity, instant = false) {
    const W = this.W || this.canvas.clientWidth || innerWidth, H = this.H || this.canvas.clientHeight || innerHeight;
    const s = Math.min((W - 80) / Math.max(x1 - x0, 1), (H - 80) / Math.max(y1 - y0, 1), maxS);
    this.flyTo((x0 + x1) / 2, (y0 + y1) / 2, s, instant);
  }

  flyTo(x, y, s, instant = false) {
    s = clamp(s, this.minScale, MAX_SCALE);
    if (instant || !this.W) { Object.assign(this.cam, { x, y, s }); this.target = null; this.draw(); return; }
    this.target = { x, y, s, from: { ...this.cam }, t0: performance.now(), dur: 650, anchor: null };
    this.draw();
  }

  /** Плавный зум относительно точки экрана (по умолчанию — центр). */
  zoomBy(k, sx = this.W / 2, sy = this.H / 2) {
    const base = this.target && this.target.anchor ? this.target : { s: this.cam.s };
    const s = clamp(base.s * k, this.minScale, MAX_SCALE);
    const [wx, wy] = this.toWorld(sx, sy);
    this.target = { s, anchor: { wx, wy, sx, sy } };
    this.draw();
  }

  /** Поселения с сервера (settlements_map): домены, центры, названия. */
  setSettlements(list) {
    this.settlements = list.map((s) => ({ ...s, path: new Path2D(contourPath(contour(s.runs))), box: boundsOf(s.runs), at: hexCenter(s.x, s.y), hue: lordHue(s.lord_id) }));
    this.invalidate(true);
  }

  setSelected(f) { this.selected = f; this.draw(); }

  /**
   * Пешки на карте: стоящие list [{ id, name, x, y, slot, mine }] и свои в пути walkers [{ id, slot, where() }]
   * (js/pawns.js whereIs); выбранная — sel, цель хода — target ({x, y} или null), дорога к ней — road (клетки [x, y]).
   */
  setPawns(list, walkers = [], sel = null, target = null, road = null) {
    this.pawns = list || []; this.pawnWalkers = walkers; this.pawnSel = sel; this.pawnTarget = target; this.pawnRoad = road;
    // место, куда встанет пешка в клетке цели: первое свободное, центр первым (то же правило, что на сервере)
    this.targetSlot = target ? (PAWN_ORDER.find((s) => !this.pawns.some((p) => p.id !== sel && p.x === target.x && p.y === target.y && p.slot === s)) ?? 0) : null;
    this.#pawnLayer();
    this.#paintPawns();
    if (this.#pawnsRun()) this.#animate();
  }

  /** Где пешка на экране: центр и радиус её гекса (1/7 клетки) в css-пикселях. */
  pawnScreen(p) { return this.#slotScreen(p.x, p.y, p.slot); }
  #slotScreen(x, y, slot) {
    const c = hexCenter(x, y), o = mapOffset(slot), [sx, sy] = this.toScreen(c.X + o.dx, c.Y + o.dy);
    return { sx, sy, r: MAP_PAWN_R * this.cam.s };
  }

  /** Идущая пешка: точка между клетками дороги. */
  #walkerScreen(at) {
    const a = hexCenter(at.x, at.y), b = at.next ? hexCenter(...at.next) : a;
    return this.toScreen(a.X + (b.X - a.X) * at.part, a.Y + (b.Y - a.Y) * at.part);
  }
  #pawnsRun() { return (this.pawnTarget && this.pawnSel && this.pawnRoad) || this.pawnWalkers?.length; }

  /** Своя пешка под точкой экрана (касание шире самой точки), иначе null. */
  pawnAt(sx, sy) {
    let best = null, bd = Infinity;
    for (const p of this.pawns) {
      if (!p.mine) continue;
      const q = this.pawnScreen(p), d = Math.hypot(q.sx - sx, q.sy - sy);
      if (d <= Math.max(q.r, 12) && d < bd) { bd = d; best = p.id; }
    }
    for (const w of this.pawnWalkers || []) {
      const [x, y] = this.#walkerScreen(w.where()), d = Math.hypot(x - sx, y - sy);
      if (d <= 12 && d < bd) { bd = d; best = w.id; }
    }
    return best;
  }

  // Пешки рисуются на отдельном прозрачном холсте поверх карты: путь «бежит» каждый кадр,
  // а саму карту (снимок сцены и ландшафт WebGL) ради этого перерисовывать не нужно.
  #pawnLayer() {
    if (this.pawnCanvas || !this.canvas.parentNode) return;
    const c = document.createElement('canvas');
    c.className = 'pawn-layer';
    c.setAttribute('aria-hidden', 'true');
    this.canvas.after(c);
    this.pawnCanvas = c;
    // персонажи — круглые портреты одного размера на любом приближении (образец автора, 02.01.2027);
    // поверх холста, но касания пропускают: персонаж выбирается с гекса или из меню, а карта открывается как обычно
    const m = document.createElement('div');
    m.className = 'map-pawns';
    m.setAttribute('aria-hidden', 'true');
    c.after(m);
    this.pawnFaces = m; this.faceEls = new Map();
    this.#sizePawnLayer();
  }
  /** Портреты персонажей: [{ key, pawn, sx, sy, sel }] — каждый кадр только сдвигаются; ушедшие с экрана прячутся. */
  #placeFaces(list) {
    const box = this.pawnFaces;
    if (!box) return;
    const seen = new Set();
    for (const f of list) {
      if (f.sx < -40 || f.sy < -40 || f.sx > this.W + 40 || f.sy > this.H + 40) continue;
      let el = this.faceEls.get(f.key);
      const look = `${f.pawn.look}|${f.pawn.sex}`;
      if (!el || el.dataset.look !== look) {
        if (!el) { el = document.createElement('div'); el.className = 'map-pawn'; box.append(el); this.faceEls.set(f.key, el); }
        el.dataset.look = look;
        el.innerHTML = `<span class="mp-face">${portraitOf(f.pawn)}</span>`;
      }
      el.classList.toggle('sel', !!f.sel);
      el.style.transform = `translate(${f.sx.toFixed(1)}px, ${f.sy.toFixed(1)}px)`;
      el.hidden = false;
      if (f.sel) box.append(el); // выбранный — поверх соседних
      seen.add(f.key);
    }
    for (const [k, el] of this.faceEls) if (!seen.has(k)) el.hidden = true;
  }
  #sizePawnLayer() {
    const c = this.pawnCanvas;
    if (!c) return;
    const dpr = pixelRatio(), w = Math.round(this.W * dpr), h = Math.round(this.H * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }
  #animate() {
    if (this.pawnRaf) return;
    const step = () => {
      this.pawnRaf = 0;
      if (!this.#pawnsRun() || !this.pawnCanvas?.isConnected) return;
      this.#paintPawns();
      this.pawnRaf = requestAnimationFrame(step);
    };
    this.pawnRaf = requestAnimationFrame(step);
  }

  #paintPawns() {
    const c = this.pawnCanvas;
    if (!c) return;
    this.#sizePawnLayer();
    const ctx = c.getContext('2d'), dpr = pixelRatio(), W = this.W, H = this.H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hex = (sx, sy, r) => { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 3; ctx[k ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * r, sy + Math.sin(a) * r); } ctx.closePath(); };
    const sel = this.pawns.find((p) => p.id === this.pawnSel && p.mine && p.x != null);
    // путь — бегущие огоньки, как на гирлянде: по клеткам дороги от пешки к цели
    const cell = ([x, y]) => { const p = hexCenter(x, y); return this.toScreen(p.X, p.Y); };
    const garland = (pts) => {
      const path = () => { // только видимое; издали соседние клетки сливаются, лишние точки не нужны
        ctx.beginPath();
        let px = 0, py = 0, pen = false;
        pts.forEach(([x, y], i) => {
          if (i && i < pts.length - 1 && Math.hypot(x - px, y - py) < 4) return;
          if (i) {
            const seen = Math.max(x, px) > -20 && Math.min(x, px) < W + 20 && Math.max(y, py) > -20 && Math.min(y, py) < H + 20;
            if (seen) { if (!pen) ctx.moveTo(px, py); ctx.lineTo(x, y); }
            pen = seen;
          }
          px = x; py = y;
        });
      };
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.setLineDash([]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(20,24,30,.35)';
      path(); ctx.stroke();
      ctx.save();
      ctx.setLineDash([0.01, 12]); ctx.lineDashOffset = -(performance.now() * 0.03) % 12; ctx.lineWidth = 4.5;
      ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = 7; ctx.strokeStyle = '#fff6cf';
      path(); ctx.stroke();
      ctx.restore();
    };
    const dot = (sx, sy, on) => { // конец дороги — маленькая белая точка
      if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) return;
      if (on) { ctx.beginPath(); ctx.arc(sx, sy, 8, 0, 2 * Math.PI); ctx.fillStyle = 'rgba(61,139,255,.35)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#3d8bff'; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(20,20,20,.75)'; ctx.stroke();
    };
    if (this.pawnTarget && this.pawnSel) {
      // малый гекс, куда встанет пешка (1/7 клетки), — подсвечен синим
      const t = this.#slotScreen(this.pawnTarget.x, this.pawnTarget.y, this.targetSlot ?? 0), tr = Math.max(t.r, 5);
      if (sel && this.pawnRoad) {
        const q = this.pawnScreen(sel);
        garland([[q.sx, q.sy], ...this.pawnRoad.slice(1, -1).map(cell), [t.sx, t.sy]]);
      }
      hex(t.sx, t.sy, tr); ctx.fillStyle = 'rgba(61,139,255,.4)'; ctx.fill();
      ctx.setLineDash([]); ctx.lineWidth = 2; ctx.strokeStyle = '#3d8bff'; ctx.stroke();
    }
    const faces = [];
    for (const p of [...this.pawns].sort((a, b) => (a.id === this.pawnSel) - (b.id === this.pawnSel))) {
      if (p.x == null) continue;
      const { sx, sy } = this.pawnScreen(p);
      faces.push({ key: `p${p.id}`, pawn: p, sx, sy, sel: p.mine && p.id === this.pawnSel });
    }
    for (const w of this.pawnWalkers || []) { // свои в пути: дорога и портрет на ней (другие игроки их не видят)
      const at = w.where(), [x, y] = this.#walkerScreen(at), end = this.#slotScreen(at.to.x, at.to.y, w.slot);
      garland([[x, y], ...at.road.cells.slice(at.done + 1, -1).map(cell), [end.sx, end.sy]]);
      dot(end.sx, end.sy, false);
      faces.push({ key: `w${w.id}`, pawn: w.pawn || {}, sx: x, sy: y, sel: w.id === this.pawnSel });
    }
    this.#placeFaces(faces);
  }

  /**
   * Ландшафт WebGL (js/terrain/): если задан, он рисует поверхность, рельеф и воду под этим
   * холстом каждый кадр, а здесь остаются только слои поверх (геология, месторождения,
   * объекты, прицел). null — прежняя 2D-отрисовка всего.
   */
  /** Гексы для деревьев на 2D-карте (без WebGL): HexStore из js/terrain/terrain.js startTreeCells. */
  setTreeFallback(cells) { this.treeFallback = cells; this.invalidate(true); }

  setTerrain(terrain, heightAt = null, store = null) {
    this.terrain = terrain;
    if (terrain) this.#loadTiles(ORE_TEXTURES); else this.loadGround(); // null — ландшафт отключился, дальше карта 2D
    this.heightAt = heightAt;
    this.treeStore = store; // гексы для деревьев (js/trees.js): поверхность, вода, побережье
    this.canvas.classList.toggle('over-terrain', !!terrain);
    for (const c of this.chunks.values()) for (const o of c.list) o.z = heightAt ? heightAt(o.x, o.y) : 0;
    this.cache = null; // прежний снимок рисовал и поверхность — поверх ландшафта его показывать нельзя
    this.invalidate(true);
  }

  /** Ландшафт пересчитал чанки после изменения гексов: высоты объектов рядом и перерисовка. */
  terrainChanged({ objects }) {
    if (this.heightAt) for (const h of objects) {
      const c = hexCenter(h.x, h.y);
      for (const ch of this.chunks.values()) for (const o of ch.list) if (Math.abs(o.x - c.X) < 3 && Math.abs(o.y - c.Y) < 3) o.z = this.heightAt(o.x, o.y);
    }
    this.invalidate();
  }

  /** Сцена (всё, кроме наведения/выделения) устарела: перерисовать кэш (сразу или в простое). */
  invalidate(now = false) {
    if (this.cache) { this.cache.dirty = true; if (now) this.cache.stale = true; }
    if (this.job) { if (now) this.job = null; else this.job.dirty = true; } // now — начать заново с новым содержимым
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
      if (moving || this.job) this.draw(); // перерисовка снимка идёт частями, по кадру на часть
      else if (this.terrain?.busy) this.#finishTrees();
    });
  }

  /** В покое снимок леса дорисовывается без перерисовки экрана: на нём ничего не меняется, пока снимок не готов. */
  #finishTrees() {
    if (this.workRaf) return;
    this.workRaf = requestAnimationFrame(() => {
      this.workRaf = 0;
      if (this.raf || !this.terrain?.busy) return; // карту снова двигают: этим займётся обычный кадр
      if (this.terrain.work()) this.draw(); else this.#finishTrees();
    });
  }

  // ---------- отрисовка ----------
  // Векторная сцена (суша, поверхность, рельеф, реки, месторождения) дорогая: сотни тысяч
  // вершин. Поэтому она рисуется в закадровый холст с запасом 25% по краям, а каждый кадр
  // только переносит/масштабирует этот снимок и рисует поверх наведение и выделение.
  // Полная перерисовка — когда камера остановилась (~120 мс простоя) или снимок уже
  // не покрывает экран / слишком растянут.
  // Перерисовка снимка — самое долгое (сотни мс, если на экране тысячи деревьев). Чтобы карта не
  // замирала после касания, колёсика или кнопки, снимок рисуется в запасной холст горизонтальными
  // полосами, по нескольку миллисекунд за кадр (#runJob); пока он не готов, на экране прежний снимок,
  // сдвинутый и растянутый, как при движении. Полосы режутся по целым пикселям — готовый снимок тот же,
  // что при отрисовке целиком. Так — с ландшафтом WebGL; 2D-карта без WebGL, как прежде, перерисовывается сразу.
  #paint(moving) {
    const { ctx, cam } = this, dpr = pixelRatio();
    const W = this.W, H = this.H;
    if (!this.cache && !this.job && !this.terrain) this.#renderCache();
    const place = (c) => {
      const k = cam.s / c.cam.s;
      const ox = (c.cam.x - cam.x) * cam.s - (c.w / 2) * k + W / 2;
      const oy = H / 2 + (cam.y - c.cam.y) * cam.s - (c.h / 2) * k; // ось y мира смотрит вверх
      return { k, ox, oy, covers: ox <= 0.5 && oy <= 0.5 && ox + c.w * k >= W - 0.5 && oy + c.h * k >= H - 0.5 };
    };
    let c = this.cache, pl = c && place(c);
    // 2D-карта без WebGL: снимок — вся карта со всеми контурами, по полосам она дорисовывалась бы в разы
    // дольше (контуры обрезаются заново в каждой полосе). Здесь — как прежде, целиком.
    if (!this.terrain) {
      if (!c || c.stale || !pl.covers || pl.k < 0.55 || pl.k > 2.2 || (!moving && c.dirty)) { this.job = null; this.#renderCache(); c = this.cache; pl = place(c); }
    } else if (!this.job && (!c || c.stale || !pl.covers || pl.k < 0.55 || pl.k > 2.2 || (!moving && c.dirty))) this.#startJob();
    // пока карту двигают — понемногу за кадр; в покое — крупнее, чтобы снимок дорисовался быстрее
    if (this.job && this.#runJob(moving || this.target ? JOB_MS : JOB_IDLE_MS)) { c = this.cache; pl = place(c); }
    clearTimeout(this.idleTimer);
    const exact = c && c.cam.x === cam.x && c.cam.y === cam.y && c.cam.s === cam.s;
    if (c && (!exact || c.dirty)) this.idleTimer = setTimeout(() => { if (!this.target && !this.vel) this.invalidate(); }, 120);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
    if (this.terrain) {
      const now = performance.now();
      if (moving && this.lastPaint && now - this.lastPaint < 200) this.terrain.adapt(now - this.lastPaint);
      this.lastPaint = now;
      this.terrain.render(cam, W, H, !(c && c.trees), moving); // деревья — WebGL, если их нет на снимке
      ctx.clearRect(0, 0, W, H);
    } else { ctx.fillStyle = SEA; ctx.fillRect(0, 0, W, H); }
    if (c) ctx.drawImage(c.canvas, pl.ox, pl.oy, c.w * pl.k, c.h * pl.k);
    this.#paintMarks(cam.s);
    if (this.pawnCanvas) this.#paintPawns(); // пешки — на своём холсте, вслед за камерой
  }

  /** Размер снимка (css px) с запасом 25% по краям — целым и одинаковым с двух сторон, чтобы снимок
   *  ложился на экран без полупиксельного сдвига. */
  #cacheSize() {
    const M = 0.25, vw = this.canvas.clientWidth, vh = this.canvas.clientHeight;
    return { w: vw + 2 * Math.ceil(vw * M), h: vh + 2 * Math.ceil(vh * M) };
  }

  #canvasFor(w, h, spare) {
    const dpr = pixelRatio(), cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    return spare && spare.width === cw && spare.height === ch ? spare : Object.assign(document.createElement('canvas'), { width: cw, height: ch });
  }

  #renderCache() {
    const { w, h } = this.#cacheSize();
    const canvas = this.#canvasFor(w, h, this.cache && this.cache.canvas); // перерисовка сразу — можно в тот же холст
    const main = this.ctx;
    this.ctx = canvas.getContext('2d'); this._vw = w; this._vh = h;
    const t0 = performance.now();
    this.treeMs = 0;
    try { this.#paintScene(); } finally { this.ctx = main; this._vw = this._vh = undefined; }
    this.cache = { canvas, w, h, cam: { ...this.cam }, dirty: false, trees: this.treesOnCanvas };
    this.stats = (this.stats || 0) + 1; // число полных перерисовок (для замеров)
    this.lastRedraw = { ms: performance.now() - t0, frames: 1, trees: this.treeMs };
  }

  #startJob() {
    const { w, h } = this.#cacheSize();
    const canvas = this.#canvasFor(w, h, this.spare);
    this.spare = null;
    this.job = { canvas, w, h, cam: { ...this.cam }, row: 0, rows: canvas.height, rate: 0, dirty: false, ms: 0, frames: 0, treesOnCanvas: false };
    // руды — на свой холст: ландшафт WebGL кладёт его под деревья (GLTerrain.setOres), и деревья их заслоняют
    const main = this.cam;
    let ores = false;
    this.cam = this.job.cam; this._vw = w; this._vh = h;
    try { ores = this.#oresInView(); } finally { this.cam = main; this._vw = this._vh = undefined; }
    if (ores) this.job.oreCanvas = this.oreSpare = this.#canvasFor(w, h, this.oreSpare);
  }

  /** Есть ли на снимке руды (то же условие, что в #paintOres). */
  #oresInView() {
    if (!this.land || !this.ores.length || smooth(ORE_MIN_SCALE * 0.9, ORE_MIN_SCALE, this.cam.s) <= 0.01) return false;
    const [ox0, oy0, ox1, oy1] = this.#visible(3);
    return this.ores.some((o) => !(o.box[2] < ox0 || o.box[0] > ox1 || o.box[3] < oy0 || o.box[1] > oy1));
  }

  /** Часть перерисовки снимка, не дольше budget мс (кроме первой полосы). true — снимок готов и подменён. */
  #runJob(budget) {
    const j = this.job, t0 = performance.now();
    j.frames++;
    while (j.row < j.rows && (j.row === 0 || performance.now() - t0 < budget)) {
      // высота полосы — по скорости предыдущих полос, чтобы уложиться в бюджет кадра
      const n = j.rate ? clamp(Math.round((budget * 0.7) / j.rate), 16, j.rows) : Math.ceil(j.rows / 16);
      const r1 = Math.min(j.rows, j.row + n), ts = performance.now();
      this.#paintStrip(j, j.row, r1);
      const dt = performance.now() - ts;
      j.ms += dt;
      j.rate = Math.max(dt / (r1 - j.row), 1e-4);
      j.row = r1;
    }
    if (j.row < j.rows) return false;
    if (this.cache && this.cache.canvas !== j.canvas) this.spare = this.cache.canvas; // для следующей перерисовки
    this.cache = { canvas: j.canvas, w: j.w, h: j.h, cam: j.cam, dirty: j.dirty, trees: j.treesOnCanvas };
    this.terrain.setOres(j.oreCanvas, j.cam, j.w, j.h);
    this.job = null;
    this.stats = (this.stats || 0) + 1;
    this.lastRedraw = { ms: j.ms, frames: j.frames, trees: j.trees }; // для замеров (?debug)
    return true;
  }

  /** Строки r0…r1 (пиксели холста) снимка задачи j: та же сцена, обрезанная полосой. */
  #paintStrip(j, r0, r1) {
    const dpr = j.canvas.height / j.h, main = this.ctx, cam = this.cam;
    this.cam = j.cam; this._vw = j.w; this._vh = j.h; this._strip = [r0 / dpr, r1 / dpr];
    const strip = (canvas, paint) => {
      const ctx = this.ctx = canvas.getContext('2d');
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath(); ctx.rect(0, r0, canvas.width, r1 - r0); ctx.clip();
      try { paint(ctx); } finally { ctx.restore(); }
    };
    this.treeMs = 0;
    try {
      if (j.oreCanvas) strip(j.oreCanvas, (ctx) => { this.#toWorldAxes(ctx); this.#paintOres(ctx); });
      strip(j.canvas, () => this.#paintScene());
    } finally {
      j.trees = (j.trees || 0) + this.treeMs;
      if (this.treesOnCanvas) j.treesOnCanvas = true;
      this.ctx = main; this.cam = cam; this._vw = this._vh = undefined; this._strip = null;
    }
  }

  /** Заливка для типа поверхности: узор из текстуры в мировых координатах или цвет. */
  #fillOf(ctx, kind, color) {
    const tile = this.tiles[kind];
    if (!tile) return color;
    // уменьшенная копия под масштаб (плитка на экране не мельче рисунка вдвое), размер в мире тот же
    const lv = clamp(Math.floor(Math.log2(tile.naturalWidth / (TILE_YIN[0] * 1.415 * this.cam.s * pixelRatio()))), 0, 8);
    let pats = this.patterns.get(ctx);
    if (!pats) { pats = {}; this.patterns.set(ctx, pats); }
    const key = `${kind}/${lv}`;
    if (!pats[key]) {
      const [w, h] = [1024 >> lv, 1536 >> lv], c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.drawImage(tile, 0, 0, w, h);
      const p = ctx.createPattern(c, 'repeat');
      if (!p || typeof p.setTransform !== 'function' || typeof DOMMatrix === 'undefined') return color;
      // ось y мира смотрит вверх — отражаем, чтобы текстура не была вверх ногами
      p.setTransform(new DOMMatrix([(TILE_YIN[0] * 1.415) / w, 0, 0, -(TILE_YIN[1] * 1.415) / h, 0, 0]));
      pats[key] = p;
    }
    return pats[key];
  }

  /** Чистый холст и мировые координаты на нём: ось y — на север. */
  #toWorldAxes(ctx) {
    const { cam } = this, dpr = pixelRatio(), s = cam.s, W = this.W, H = this.H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (W / 2 - cam.x * s), dpr * (H / 2 + cam.y * s));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  }

  #paintScene() {
    const { ctx, cam } = this, dpr = pixelRatio(), s = cam.s;
    const W = this.W, H = this.H;
    this.patterns ||= new WeakMap(); // узоры привязаны к контексту холста
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.terrain) { // поверхность рисует WebGL; здесь — только слои поверх
      this.#toWorldAxes(ctx);
      { const t0 = performance.now(); this.#paintTrees(ctx); this.treeMs += performance.now() - t0; }
      this.#paintOverlays(s);
      this.#paintBuilt(s); this.#paintDomains(s);
      return;
    }
    ctx.fillStyle = SEA; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (W / 2 - cam.x * s), dpr * (H / 2 + cam.y * s));
    if (this.tiles.sea) { // море текстурой на всю видимую область
      const [ax, ay, bx, by] = this.#visible(2);
      ctx.fillStyle = this.#fillOf(ctx, 'sea', SEA); ctx.fillRect(ax, ay, bx - ax, by - ay);
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!this.land) return;
    if (!this.relief) { // ландшафт WebGL ещё строится: набросок без размытых краёв, рек и горизонталей — они и занимали сотни мс
      ctx.fillStyle = STYLE.land; ctx.fill(this.land, 'evenodd');
      for (const l of this.layers) { ctx.fillStyle = STYLE[l.kind]; ctx.fill(l.path, 'evenodd'); }
      this.#paintBuilt(s); this.#paintDomains(s);
      return;
    }
    // мелководье вдоль берега — ширина в инях, поэтому одинакова при любом масштабе
    ctx.strokeStyle = 'rgba(120,180,200,.16)'; ctx.lineWidth = 40; ctx.stroke(this.land);
    ctx.strokeStyle = 'rgba(150,200,215,.22)'; ctx.lineWidth = 14; ctx.stroke(this.land);
    // суша (равнина) и типы поверхности
    ctx.fillStyle = this.#fillOf(ctx, 'plain', STYLE.land); ctx.fill(this.land, 'evenodd');
    // мягкие края областей: та же текстура полупрозрачными полосами наружу от края (в инях),
    // поэтому переходы плавные и между соседними областями не остаётся щелей; всё внутри суши
    ctx.save();
    ctx.clip(this.land, 'evenodd');
    for (const l of this.layers) if (!l.water) {
      const fill = this.#fillOf(ctx, l.kind, STYLE[l.kind]);
      ctx.strokeStyle = fill;
      for (const [w, a] of [[9, 0.16], [6, 0.2], [3, 0.3]]) { ctx.globalAlpha = a; ctx.lineWidth = w; ctx.stroke(l.path); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = fill; ctx.fill(l.path, 'evenodd');
    }
    this.#paintOres(ctx);
    ctx.restore();
    { const t0 = performance.now(); this.#paintTrees(ctx); this.treeMs += performance.now() - t0; }
    // поверх текстур автора не кладём тонировку: высоту показывают отмывка и горизонтали
    // отмывка рельефа — одна гладкая растровая подложка на всю карту
    if (this.relief?.complete && this.relief.naturalWidth) {
      const [x0, y0, x1, y1] = this.bbox;
      ctx.save();
      ctx.clip(this.land, 'evenodd');
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.translate(x0, y1); ctx.scale(1, -1);
      // отмывка приглушена: сотни небольших гор и скал при полной силе читаются как круглые дыры
      ctx.globalAlpha = 0.5;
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
      ctx.fillStyle = this.#fillOf(ctx, 'lake', STYLE.lake); ctx.fill(l.path, 'evenodd');
      ctx.strokeStyle = 'rgba(160,205,220,.5)'; ctx.lineWidth = 1.5 / s; ctx.stroke(l.path);
    }
    // береговая линия (до рек — устье её не перечёркивает)
    ctx.strokeStyle = 'rgba(95,82,45,.7)'; ctx.lineWidth = 1.2 / s; ctx.stroke(this.land);
    // реки — только по суше: в море и озёрах русла не видно (контур суши с дырами-озёрами)
    ctx.save();
    ctx.clip(this.land, 'evenodd');
    const riverFill = this.#fillOf(ctx, 'sea', STYLE.river); // тот же узор воды, что у моря: устье сливается с морем
    for (const r of this.rivers) {
      ctx.lineWidth = Math.max(r.width, 1.4 / s);
      if (r.dry) { ctx.strokeStyle = STYLE.drybed; ctx.stroke(r.path); continue; }
      ctx.strokeStyle = riverFill; ctx.stroke(r.path);
      // тот же оттенок мелководья, что у моря у берега, — устье не отличается по цвету от моря
      ctx.strokeStyle = 'rgba(120,180,200,.16)'; ctx.stroke(r.path);
      ctx.strokeStyle = 'rgba(150,200,215,.22)'; ctx.stroke(r.path);
    }
    ctx.restore();

    this.#paintOverlays(s);
    this.#paintBuilt(s); this.#paintDomains(s);
    // линий сетки гексов (швов) на карте нет: граница поля видна только при удержании пальца/кнопки
  }

  /** Руды: прозрачный рисунок (только ржавчина, жилы, блёстки) поверх поверхности, мягкий край.
   *  Видны всем: так руду ищут глазами. Названия руд при этом скрыты (js/hidden.js). */
  /** Узор руды в постоянном масштабе мира: при приближении рисунок не «плавает» относительно клеток. */
  #orePattern(ctx, kind) {
    const tile = this.tiles[kind];
    if (!tile) return null;
    let pats = this.orePats.get(ctx);
    if (!pats) { pats = {}; this.orePats.set(ctx, pats); }
    if (!pats[kind]) {
      const p = ctx.createPattern(tile, 'repeat');
      if (!p || typeof p.setTransform !== 'function' || typeof DOMMatrix === 'undefined') return null;
      p.setTransform(new DOMMatrix([ORE_TEX_SCALE, 0, 0, -ORE_TEX_SCALE, 0, 0]));
      pats[kind] = p;
    }
    return pats[kind];
  }

  /** Руды видны только вблизи: на наибольшем приближении и ещё три нажатия «−» от него. */
  #paintOres(ctx) {
    this.oresSeen = false;
    if (!this.land || !this.ores.length) return;
    const k = smooth(ORE_MIN_SCALE * 0.9, ORE_MIN_SCALE, this.cam.s);
    if (k <= 0.01) return;
    this.orePats ||= new WeakMap();
    ctx.save();
    ctx.clip(this.land, 'evenodd'); // мягкий край не заходит в море и озёра
    const [ox0, oy0, ox1, oy1] = this.#visible(3);
    for (const o of this.ores) {
      if (o.box[2] < ox0 || o.box[0] > ox1 || o.box[3] < oy0 || o.box[1] > oy1) continue;
      this.oresSeen = true;
      const fill = this.#orePattern(ctx, o.kind);
      if (!fill) continue;
      ctx.strokeStyle = fill;
      for (const [w, a] of [[6, 0.25], [3, 0.5]]) { ctx.globalAlpha = a * ORE_ALPHA * k; ctx.lineWidth = w; ctx.stroke(o.path); }
      ctx.globalAlpha = ORE_ALPHA * k; ctx.fillStyle = fill; ctx.fill(o.path, 'evenodd');
    }
    // на реке рисунка руды нет (автор, 23.12.2026): вырезаем русла, кромка мягкая. На 2D-карте реки
    // рисуются поверх руд, а здесь под этим холстом — ландшафт WebGL с готовой водой
    if (this.terrain && this.oresSeen) {
      ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000';
      for (const [w, a] of [[1.2, 0.4], [0.8, 0.6], [0.4, 1]]) {
        ctx.globalAlpha = a;
        for (const r of this.rivers) if (!r.dry) { ctx.lineWidth = r.width + w; ctx.stroke(r.path); }
      }
    }
    ctx.restore();
  }

  /** Деревья (js/trees.js): на клетке — группа атласа из 1–4 деревьев одного возраста (столбец — число
   *  деревьев, строка — стадия), сдвиг и зеркало из treeSprites. Видны с того же приближения, что и руды. */
  #paintTrees(ctx) {
    this.treesOnCanvas = false;
    // деревья рисует WebGL (js/terrain/gltrees.js); здесь — только без него или когда на слабом устройстве
    // его картинки мелки для такого приближения. Пока он готовится (пара секунд), деревьев нет: рисовать их
    // холстом ради этого — остановить страницу
    const gl = this.terrain?.trees;
    if (!gl && !this.relief && !this.terrain?.treesFailed) return; // relief — признак 2D-карты (loadGround)
    if (gl && this.cam.s * pixelRatio() <= gl.maxScale) return;
    // деревья видны на любом приближении (автор, 23.12.2026): издали — слой леса одной картинкой
    // (полгекса на пиксель, цвет породы, густота — прозрачностью), ближе — отдельные группы деревьев
    const far = gl ? 0 : 1 - smooth(TREE_SPRITE_SCALE * 0.75, TREE_SPRITE_SCALE, this.cam.s);
    if (far > 0.01) this.#paintForestLayer(ctx, far);
    const st = this.treeStore || this.treeFallback;
    if (!st) return;
    const k = smooth(TREE_SPRITE_SCALE * 0.75, TREE_SPRITE_SCALE, this.cam.s);
    if (k <= 0.01) return;
    if (!this.treeImgs) {
      this.treeImgs = {};
      for (const key of TREE_KEYS) {
        const img = new Image();
        img.onload = () => { this.treeImgs[key] = img; this.invalidate(); };
        img.src = groupUrl(key);
      }
    }
    if (gl && TREE_KEYS.some((key) => !this.treeImgs[key])) return; // картинки ещё грузятся — пока рисует WebGL
    this.treesOnCanvas = true;
    const [ax, ay, bx, by] = this.#visible(2.5);
    const y0 = Math.max(0, Math.floor(ay / ROW_H)), y1 = Math.min(st.h - 1, Math.ceil(by / ROW_H));
    const x0 = Math.max(0, Math.floor(ax) - 1), x1 = Math.min(st.w - 1, Math.ceil(bx) + 1);
    const base = ctx.getTransform(); // мировые координаты, как у остальных слоёв
    // все деревья видимой части — отдельными спрайтами, по порядку с севера на юг (вид под 45°:
    // южные заслоняют северные); под лесом — тень, чтобы между стволами не светила трава
    const list = [], floor = [];
    for (let y = y1; y >= y0; y--) {
      for (let x = x0; x <= x1; x++) {
        const tr = treeAt(x, y, st.surface(x, y), st.water(x, y), st.shore(x, y));
        if (!tr || !this.treeImgs[tr.species] || treesGone(x, y)) continue; // застроено или вырублено (js/builtarea.js)
        const c = hexCenter(x, y);
        floor.push(c.X, c.Y, tr.count);
        for (const p of treeSprites(x, y, tr)) list.push({ X: c.X + p.dx, Y: c.Y + p.dy, p, img: this.treeImgs[tr.species] });
      }
    }
    list.sort((a, b) => b.Y - a.Y);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const blob = treeFloor();
    for (let j = 0; j < floor.length; j += 3) {
      ctx.globalAlpha = k * (0.12 + 0.07 * floor[j + 2]);
      ctx.drawImage(blob, floor[j] - 0.85, floor[j + 1] - 0.85, 1.7, 1.7);
    }
    // тени деревьев на земле — до самих деревьев, чтобы деревья их перекрывали
    const shadow = treeShadow();
    ctx.globalAlpha = k;
    for (const { X, Y, p } of list) {
      if (p.stage <= 2) continue; // у ростков и молодых тени не видно, остаются одни тёмные точки
      const w = p.size * STAGE_H[p.row - 1] * (0.6 + 0.22 * p.col), hgt = p.size * STAGE_H[p.row - 1] * 0.32;
      ctx.drawImage(shadow, X - w / 2 + w * 0.18, Y - hgt / 2 - hgt * 0.2, w, hgt);
    }
    for (const { X, Y, p, img } of list) {
      const cw = img.naturalWidth / 4, ch = img.naturalHeight / ATLAS_ROWS, S = p.size, SW = S * GROUP_ASPECT;
      ctx.setTransform(base);
      ctx.translate(X, Y); ctx.scale(p.flip ? -1 : 1, -1);
      ctx.drawImage(img, p.col * cw, (p.row - 1) * ch, cw, ch, -SW / 2, -S * p.base, SW, S);
    }
    ctx.restore();
  }

  /** Слой леса для дальних приближений: картинка, где пиксель — два гекса по ширине и два ряда. */
  #paintForestLayer(ctx, alpha) {
    const l = treeLayer();
    if (!l) return;
    if (!this.forestCanvas) this.forestCanvas = buildForestCanvas(l);
    const c = this.forestCanvas, base = ctx.getTransform();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.setTransform(base);
    const HY = c.height * 2 * ROW_H;
    ctx.translate(0, HY); ctx.scale(1, -1); // строка 0 картинки — север
    ctx.drawImage(c, 0, 0, c.width * 2, HY);
    ctx.restore();
  }

  #paintOverlays(s) {
    const { ctx } = this;
    if (this.showGeology) {
      ctx.globalAlpha = 0.62;
      for (const g of this.geology) { ctx.fillStyle = GEOLOGY_COLORS[g.kind]; ctx.fill(g.path, 'evenodd'); }
      ctx.globalAlpha = 1;
    }
    this.#paintObjects(s);
    // значков, подписей и контуров месторождений на карте нет (решение автора игры, 2026-12-22):
    // что можно добывать, видно на странице клетки
  }

  setGeology(on) { this.showGeology = on; this.invalidate(true); }

  #visible(pad = 0) {
    const st = this._strip;
    // в полосе снимка — с большим запасом: дерево или подпись, стоящие ниже полосы, могут в неё заходить
    if (st) pad += STRIP_PAD_YIN + STRIP_PAD_PX / this.cam.s;
    const [ax, by] = this.toWorld(0, st ? st[0] : 0), [bx, ay] = this.toWorld(this.W, st ? st[1] : this.H);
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
        if (o.type === 'building') {
          ctx.fillStyle = '#7a4b33'; ctx.fillRect(o.x - r, o.y - r, 2 * r, 2 * r);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Домены (образцы автора, 23.12.2026): чёрно-белый пунктир по границе, внутри вдоль неё полоса
   * цвета лорда. Названия и квадрата центра на карте нет (автор, 26.12.2026): герб домена под камерой —
   * слева сверху (js/app.js).
   * Рисуются в снимок сцены, а не каждый кадр.
   */
  #paintDomains(s) {
    const { ctx } = this, px = 1 / s;
    const [ax, ay, bx, by] = this.#visible(50);
    const seen = (this.settlements || []).filter((d) => d.box[0] < bx && d.box[2] > ax && d.box[1] < by && d.box[3] > ay);
    if (!seen.length) return;
    ctx.save();
    for (const d of seen) {
      ctx.save();
      ctx.clip(d.path, 'evenodd');
      if (s < LABEL_MIN) { ctx.fillStyle = `hsla(${d.hue},80%,50%,.45)`; ctx.fill(d.path, 'evenodd'); } // издалека домен — пятно
      ctx.strokeStyle = `hsla(${d.hue},85%,52%,.5)`;
      ctx.lineWidth = 2 * Math.min(2.4, 9 * px); ctx.stroke(d.path); // внутрь попадает половина ширины
      ctx.restore();
    }
    const w = Math.min(2.2, 0.6 + s * 0.5) * px;
    for (const d of seen) {
      ctx.lineCap = 'butt'; ctx.lineWidth = w;
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(15,15,15,.9)'; ctx.stroke(d.path);
      if (s >= LABEL_MIN) { ctx.setLineDash([5 * px, 5 * px]); ctx.strokeStyle = '#fff'; ctx.stroke(d.path); }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  /** Постройки игроков (js/builtarea.js) изменились: перерисовать снимок сцены. */
  builtChanged() { this.invalidate(true); }

  /** Застроенные гексы — шестиугольник ровно по гексу (автор, 30.12.2026), в снимок сцены под границами доменов. */
  #paintBuilt(s) { paintBuilt(this.ctx, this.#visible(1), 1 / s, hexCenter); }

  #hexPath(ctx, x, y) {
    const { X, Y } = hexCenter(x, y);
    ctx.moveTo(X + HEX_V[0][0], Y + HEX_V[0][1]);
    for (let k = 1; k < 6; k++) ctx.lineTo(X + HEX_V[k][0], Y + HEX_V[k][1]);
    ctx.closePath();
  }

  /** Наведение, прицел и выделение — рисуются каждый кадр поверх снимка сцены, это дёшево. */
  #paintMarks(s) {
    const { ctx } = this, dpr = pixelRatio(), cam = this.cam;
    ctx.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (this.W / 2 - cam.x * s), dpr * (this.H / 2 + cam.y * s));
    const mark = (f, color, width, fill) => {
      ctx.save();
      ctx.beginPath(); this.#hexPath(ctx, f.x, f.y);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
      ctx.restore();
    };
    const dot = (f, color) => {
      const c = hexCenter(f.x, f.y), [sx, sy] = this.toScreen(c.X, c.Y);
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    };
    // рамок наведения и выбранной клетки нет (решение автора игры) — только прицел при удержании
    if (this.aim) { // удержание: граница гекса под пальцем видна при любом масштабе
      if (s >= 2) { mark(this.aim, '#1d2a33', 5); mark(this.aim, '#fff', 2.5, 'rgba(255,255,255,.25)'); }
      else dot(this.aim, '#1d2a33');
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
    this.aim = null;
    let press = null, pinch = null;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const hexUnder = (p) => hexAt(...this.toWorld(...p));
    const cancelHold = () => { if (press) clearTimeout(press.hold); };
    const startPinch = () => {
      const [a, b] = [...this.pointers.values()];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      // точка мира под серединой двух пальцев остаётся под ней: щипок и масштабирует, и двигает
      pinch = { d: Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), 1), s: this.cam.s, w: this.toWorld(...mid) };
    };

    c.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      try { c.setPointerCapture(e.pointerId); } catch { /* указатель уже ушёл */ }
      const p = pos(e);
      this.pointers.set(e.pointerId, p);
      this.target = null; this.vel = null;
      if (this.pointers.size === 1) {
        const type = e.pointerType || 'mouse';
        press = { start: p, last: p, t: performance.now(), type, moved: false, hold: 0 };
        press.hold = setTimeout(() => {
          if (!press || press.moved || this.pointers.size !== 1) return;
          this.aim = hexUnder(press.last);
          this.onHover(this.aim);
          navigator.vibrate?.(12);
          this.draw();
        }, HOLD_MS);
      } else {
        cancelHold(); press = null; this.aim = null;
        if (this.pointers.size === 2) startPinch();
      }
    });

    c.addEventListener('pointermove', (e) => {
      const p = pos(e);
      const down = this.pointers.has(e.pointerId);
      if (down) this.pointers.set(e.pointerId, p);
      if (pinch && this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const s = clamp(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, this.minScale, MAX_SCALE);
        this.cam.s = s;
        this.cam.x = pinch.w[0] - (mid[0] - this.W / 2) / s;
        this.cam.y = pinch.w[1] + (mid[1] - this.H / 2) / s;
        this.draw();
        return;
      }
      if (this.aim && press) { // прицел: палец ведёт рамку гекса, карта стоит
        const h = hexUnder(p);
        if (h.x !== this.aim.x || h.y !== this.aim.y) { this.aim = h; this.onHover(h); this.draw(); }
        press.last = p;
        return;
      }
      if (press && down) {
        const dx = p[0] - press.last[0], dy = p[1] - press.last[1];
        if (!press.moved && Math.hypot(p[0] - press.start[0], p[1] - press.start[1]) > (SLOP[press.type] ?? 6)) {
          press.moved = true; cancelHold(); c.classList.add('dragging');
          // первый сдвиг — от точки касания, чтобы карта не «прыгала» на величину порога
          const fx = p[0] - press.start[0], fy = p[1] - press.start[1];
          this.cam.x -= fx / this.cam.s; this.cam.y += fy / this.cam.s;
        } else if (press.moved) {
          this.cam.x -= dx / this.cam.s; this.cam.y += dy / this.cam.s;
        }
        if (press.moved) {
          const t = performance.now(), dt = Math.max(t - press.t, 1);
          // скорость в мировых единицах за кадр (~16 мс), сглаженная
          const vx = (dx / this.cam.s) * (16 / dt), vy = (dy / this.cam.s) * (16 / dt);
          this.vel = this.vel ? { x: this.vel.x * 0.5 + vx * 0.5, y: this.vel.y * 0.5 + vy * 0.5 } : { x: vx, y: vy };
          press.t = t;
        }
        press.last = p;
        this.draw();
        return;
      }
      if ((e.pointerType || 'mouse') === 'mouse') { // наведение — только мышью: на сенсоре его нет
        const h = hexUnder(p);
        if (!this.hover || h.x !== this.hover.x || h.y !== this.hover.y) { this.hover = h; this.onHover(h); } // только подпись: сама карта от наведения не меняется
      }
    });

    const end = (e) => {
      const p = this.pointers.get(e.pointerId) || pos(e);
      this.pointers.delete(e.pointerId);
      c.classList.remove('dragging');
      if (pinch) { if (this.pointers.size < 2) pinch = null; press = null; this.aim = null; this.vel = null; this.draw(); return; }
      if (!press) { this.draw(); return; }
      cancelHold();
      const ok = e.type === 'pointerup';
      if (this.aim) { // отпустили прицел — открыть гекс под ним
        const f = this.aim; this.aim = null; this.vel = null;
        if (ok) this.onPick(f, press.last);
      } else if (!press.moved && ok) { // касание / клик
        this.vel = null;
        const f = hexUnder(p);
        if (this.cam.s < (press.type === 'mouse' ? 4 : TAP_MIN_HEX)) {
          // гекс слишком мелкий для пальца: приблизить к месту касания, открыть следующим касанием
          this.zoomBy(Math.min(TAP_MIN_HEX * 1.6 / this.cam.s, 8), p[0], p[1]);
        } else this.onPick(f, p);
      } else if (performance.now() - press.t > 80) this.vel = null; // отпустили без движения — без инерции
      press = null;
      this.draw();
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', (e) => {
      if ((e.pointerType || 'mouse') === 'mouse' && !this.pointers.size) { this.hover = null; this.onHover(null); }
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault()); // долгое нажатие — прицел, а не меню
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [sx, sy] = pos(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      this.zoomBy(Math.exp(-dy * 0.0018), sx, sy);
    }, { passive: false });
  }
}
