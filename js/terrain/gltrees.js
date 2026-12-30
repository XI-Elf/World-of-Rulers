// Деревья общей карты на WebGL2 — одни и те же деревья на любом приближении (автор, 23.12.2026: «деревья…
// не должны меняться от зума», за основу — самое большое приближение). Каждая клетка с деревьями — та же
// группа атласа, того же размера в инях, с тем же сдвигом и зеркалом, что вблизи (js/trees.js, treeSprites);
// от масштаба зависит только то, сколько пикселей она занимает.
//
//  * Обычно группы рисуются поштучно (instancing): подстилка, тени, сами деревья с севера на юг.
//  * Когда вид охватывает сотни тысяч клеток, вместо них кладётся «снимок крон» — картинка всего материка,
//    один раз нарисованная теми же самыми деревьями (1 пиксель на инь); дальше её уменьшают мип-уровни.
//  * Между ними, когда групп в кадре больше DIRECT_MAX, — «снимок леса»: те же группы в том же размере, но
//    нарисованные один раз в картинку с запасом по краям. Кадр при сдвиге карты кладёт её одним прямоугольником,
//    а не миллионом вершин заново.
// Оба снимка рисуются частями, по кадру на часть (work): карта в это время отвечает на касания. Пока снимок леса
// не готов, на экране прежний, сдвинутый и растянутый, а где его нет — снимок крон.
//
// Раньше издали был отдельный слой-пятно, а группы рисовал 2D-холст: тысячи drawImage за раз останавливали
// страницу на полсекунды и дольше.
import { ROW_H } from '../coords.js';
import { inParts } from '../breath.js';
import { TREE_KEYS, STAGE_H, GROWTH, TIGHT, GROUP_ASPECT, GROUP_SIZE, GROUP_GROW, GROUP_BASE, SPOT_MARGIN, FOOT_MAX, SPOT_SEED, groupFoot, rnd } from '../trees.js';
import { COLS, ROWS } from './pixels.js';
import { buildPrograms } from './glterrain.js';

const FILE_CELL = [340, 280];        // ячейка атласа в файле, px
const MAX_INSTANCES = 450000;        // больше — снимок крон
const DENSITY = 0.5, MARGIN = 0.05;  // ожидаемая доля клеток с деревьями; запас вокруг вида
const BUCKETS = 4;
const HIDDEN = 255;                 // отметка пропущенной клетки вместо номера ступени (BUCKETS меньше)
const DIRECT_MAX = 6000;             // групп в кадре: до этого — поштучно каждый кадр, больше — снимок леса
const SHOT_MARGIN = 0.2;             // запас снимка леса с каждой стороны, доля экрана
const CHUNK = { moving: 40000, still: 120000 }; // прямоугольников за кадр при рисовании снимков
const BAND = 64;                     // рядов клеток в части снимка крон

/**
 * Деревья карты списком по рядам, по два числа на клетку: место — x (13 бит), y (12); вид — порода (8 бит),
 * строка атласа − 1 (4: живые стадии и мёртвые, js/trees.js), число деревьев − 1 (2), отметка TIGHT (1).
 */
export class TreeIndex {
  constructor(layer = null, store = null) { if (layer) for (const _ of this.#fill(layer, store)); }
  /** То же частями, с передышками: разом список собирается сотни миллисекунд на телефоне. */
  static async build(layer, store) {
    const t = new TreeIndex();
    await inParts(t.#fill(layer, store));
    return t;
  }

  *#fill(layer, store) {
    const { w, h, sp, sc } = layer, cells = store.cells;
    const known = layer.species.map((k) => TREE_KEYS.indexOf(k));
    if (w > 8192 || h > 4096 || TREE_KEYS.length > 255) throw new Error('TreeIndex: не хватает битов');
    let most = 0;
    for (let i = 0; i < sp.length; i++) if (sp[i]) most++;
    yield;
    const list = new Uint32Array(2 * most);
    this.h = h; this.start = new Uint32Array(h + 1);
    let n = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0, i = y * w; x < w; x++, i++) {
        const s = sp[i];
        if (!s) continue;
        const c = cells[i], k = known[s - 1];
        // 0 в поле типа — нет суши; любой из старших битов — вода, побережье или берег
        if (k >= 0 && (c & 15) && !(c >> 4)) { list[2 * n] = x | (y << 13); list[2 * n + 1] = k | (((sc[i] >> 2) & 15) << 8) | ((sc[i] & 3) << 12) | (sc[i] & TIGHT ? 1 << 14 : 0); n++; }
      }
      this.start[y + 1] = n;
      if (!(y & 15)) yield;
    }
    this.list = list.subarray(0, 2 * n);
  }

  /** Клетки [[x, y]], где деревьев не видно (js/builtarea.js): список остаётся полным, их пропускает gather. */
  hide(cells) {
    this.gone = new Map();
    for (const [x, y] of cells) { if (!this.gone.has(y)) this.gone.set(y, new Set()); this.gone.get(y).add(x); }
  }

  /** Деревья прямоугольника клеток с севера на юг (внутри ряда — по сдвигу), чтобы южные заслоняли северные: пары чисел, как в list. */
  gather(x0, y0, x1, y1) {
    y0 = Math.max(0, y0); y1 = Math.min(this.h - 1, y1);
    const { list, start } = this;
    const from = (y, x) => { let a = start[y], b = start[y + 1]; while (a < b) { const m = (a + b) >> 1; if ((list[2 * m] & 8191) < x) a = m + 1; else b = m; } return a; };
    const spans = [];
    let n = 0;
    for (let y = y1; y >= y0; y--) { const a = from(y, x0), b = from(y, x1 + 1); if (b > a) { spans.push(y, a, b); n += b - a; } }
    const out = new Uint32Array(2 * n);
    let o = 0;
    for (let k = 0; k < spans.length; k += 3) {
      const y = spans[k], a = spans[k + 1], b = spans[k + 2], pos = new Uint32Array(BUCKETS + 1), bk = new Uint8Array(b - a), gone = this.gone?.get(y);
      for (let i = a; i < b; i++) { if (gone?.has(list[2 * i] & 8191)) { bk[i - a] = HIDDEN; continue; } const q = BUCKETS - 1 - Math.floor(rnd(list[2 * i] & 8191, y, SPOT_SEED[1]) * BUCKETS); bk[i - a] = q; pos[q + 1]++; }
      for (let q = 0; q < BUCKETS; q++) pos[q + 1] += pos[q];
      const n = pos[BUCKETS];
      for (let i = a; i < b; i++) { if (bk[i - a] === HIDDEN) continue; const j = 2 * (o + pos[bk[i - a]]++); out[j] = list[2 * i]; out[j + 1] = list[2 * i + 1]; }
      o += n;
    }
    return out.subarray(0, 2 * o);
  }
}

const f = (v) => v.toFixed(6);
// разброс стволов групп (js/trees.js groupFoot) для шейдера: порода × строка атласа × столбец, пара (w, d)
const FOOT = TREE_KEYS.flatMap((k) => Array.from({ length: ROWS * COLS }, (_, i) => groupFoot(k, (i >> 2) + 1, i & 3)).flat());
const VS = `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in uvec2 aTree; // место и вид группы (TreeIndex)
uniform ivec2 uOrigin;  // опорный гекс (чётный ряд)
uniform vec2 uCam;      // камера от центра опорного гекса, инь
uniform vec2 uScale;    // инь → координаты отсечения
uniform int uPass;      // 0 подстилка, 1 тень, 2 деревья
out vec2 vUv; flat out float vLayer; flat out float vAlpha;
const float H[${ROWS}] = float[${ROWS}](${STAGE_H.map(f).join(', ')});
const float FOOT[${FOOT.length}] = float[${FOOT.length}](${FOOT.map(f).join(', ')});
float rnd(int x, int y, int s) { // то же, что rnd в js/trees.js
  uint h = (uint(x) * 0x27d4eb2du) ^ (uint(y) * 0x165667b1u) ^ (uint(s) * 0x9e3779b1u);
  h = (h ^ (h >> 15)) * 0x2c1b3c6du; h = (h ^ (h >> 12)) * 0x297a2d39u;
  return float(h ^ (h >> 15)) / 4294967296.0;
}
vec2 spot(int x, int y, int sp, int row, int col, float S, bool tight) { // то же, что treeSpot в js/trees.js
  int i = ((sp * ${ROWS} + row) * ${COLS} + col) * 2;
  float a = ${f(0.5 - SPOT_MARGIN)}, R = a * ${f(2 / Math.sqrt(3))};
  float w = tight ? FOOT[i] * S : min(FOOT[i] * S, ${f(FOOT_MAX[0])}), d = tight ? FOOT[i + 1] * S : min(FOOT[i + 1] * S, ${f(FOOT_MAX[1])});
  float A = a - w, h = (R - d) * 0.5, L = A / ${f(Math.sqrt(3))};
  float s = rnd(x, y, ${SPOT_SEED[1]}), r = abs(2.0 * s - 1.0) * A * (h + L * 0.5);
  float t = r <= A * h ? r / A : h + L * (1.0 - sqrt(max(0.0, 1.0 - 2.0 * (r - A * h) / (A * L))));
  float g = t <= h ? A : A * max(0.0, 1.0 - (t - h) / L);
  return vec2((2.0 * rnd(x, y, ${SPOT_SEED[0]}) - 1.0) * g, -d * 0.5 + (s < 0.5 ? -t : t));
}
void main() {
  int x = int(aTree.x & 8191u), y = int((aTree.x >> 13) & 4095u);
  int sp = int(aTree.y & 255u), row = int((aTree.y >> 8) & 15u), col = int((aTree.y >> 12) & 3u);
  int stage = row % ${GROWTH}; // стадия роста − 1: мёртвое дерево того же размера, что живое
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); // 0…1, y вверх
  vec2 c = vec2(float(x - uOrigin.x) + 0.5 * float(y & 1), float(y - uOrigin.y) * ${f(ROW_H)});
  vec2 p; vUv = q * 2.0 - 1.0; vLayer = 0.0; vAlpha = 1.0;
  if (uPass == 0) { p = c + vUv * 0.85; vAlpha = 0.12 + 0.07 * float(col + 1); }
  else {
    float S = ${f(GROUP_SIZE)} * (1.0 + ${f(GROUP_GROW)} * rnd(x, y, 12));
    c += spot(x, y, sp, row, col, S, ((aTree.y >> 14) & 1u) == 1u);
    if (uPass == 1) {
      float w = S * H[row] * (0.6 + 0.22 * float(col)), hg = S * H[row] * 0.32;
      p = c + vec2(w * 0.18, -hg * 0.2) + vUv * 0.5 * vec2(w, hg);
      if (stage < 2) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; } // у ростков и молодых тени не видно
    } else {
      p = c + vec2((q.x - 0.5) * S * ${f(GROUP_ASPECT)}, (q.y - ${f(1 - GROUP_BASE)}) * S);
      vUv = vec2(rnd(x, y, 13) < 0.5 ? 1.0 - q.x : q.x, 1.0 - q.y);
      vLayer = float(sp * ${COLS * ROWS} + row * ${COLS} + col);
    }
  }
  gl_Position = vec4((p - uCam) * uScale, 0.0, 1.0);
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uAtlas; uniform highp int uPass;
in vec2 vUv; flat in float vLayer; flat in float vAlpha;
out vec4 o; // цвет умножен на прозрачность
void main() {
  if (uPass == 2) { o = texture(uAtlas, vec3(vUv, vLayer)); return; }
  float r = length(vUv);
  // те же мягкие пятна, что treeFloor и treeShadow в js/mapview.js
  float a = uPass == 0 ? (r < 0.55 ? mix(1.0, 0.6, r / 0.55) : mix(0.6, 0.0, min(1.0, (r - 0.55) / 0.45)))
                       : (r < 0.6 ? mix(0.36, 0.18, r / 0.6) : mix(0.18, 0.0, min(1.0, (r - 0.6) / 0.4)));
  vec3 c = uPass == 0 ? vec3(38.0, 52.0, 22.0) : vec3(30.0, 32.0, 12.0);
  a *= vAlpha;
  o = vec4(c / 255.0 * a, a);
}`;
const VS_MAP = `#version 300 es
uniform vec2 uSize, uCam, uScale; out vec2 vUv;
void main() { vUv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4((vUv * uSize - uCam) * uScale, 0.0, 1.0); }`;
const FS_MAP = `#version 300 es
precision highp float; uniform sampler2D uMap; in vec2 vUv; out vec4 o;
void main() { o = texture(uMap, vUv); }`;

/** Размер ячейки атласа в видеопамяти: small — мало памяти, картинки вдвое мельче. */
export const atlasCell = (small) => FILE_CELL.map((v) => (small ? v / 2 : v));

/** Доля клеток вида, под которые уже есть снимок: видимый прямоугольник внутри снимка с запасом pad (доля вида). */
export function covers(shot, cam, W, H, pad = 0) {
  const hw = (W / 2 / cam.s) * (1 + pad), hh = (H / 2 / cam.s) * (1 + pad);
  return Math.abs(cam.x - shot.cam.x) + hw <= shot.hw + 1e-6 && Math.abs(cam.y - shot.cam.y) + hh <= shot.hh + 1e-6;
}
/** Нужен ли новый снимок леса: вид вышел (или вот-вот выйдет) за прежний, либо масштаб уже не тот. */
export function shotStale(shot, cam, W, H, dpr, moving) {
  if (!shot || shot.dpr !== dpr) return true;
  const k = cam.s / shot.cam.s;
  if (moving ? k < 0.6 || k > 1.7 : Math.abs(k - 1) > 1e-6) return true;
  return !covers(shot, cam, W, H, moving ? SHOT_MARGIN * 0.6 : 0);
}

const texture = (gl, unit, w, h, mips) => {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
};

export class GLTrees {
  /** index — готовый список деревьев (TreeIndex.build). Картинки пород — putAtlas, потом compile() и work() до готовности. */
  constructor(gl, layer, store, { cell, coarse = false, index = null }) {
    this.gl = gl; this.layer = layer; this.store = store;
    this.cell = cell; // ячейка в видеопамяти
    // крупнее (px холста на инь) картинка расплывается — такой план рисует 2D-холст из файла; картинка
    // полного размера та же, что в файле, поэтому для неё предела нет
    this.maxScale = cell[1] >= FILE_CELL[1] ? Infinity : (cell[1] * 1.1) / (GROUP_SIZE * (1 + GROUP_GROW / 2));
    this.size = [layer.w + 0.5, layer.h * ROW_H];
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.mapRes = coarse || maxTex < this.size[0] ? 0.5 : 1; // пикселей на инь
    this.vao = gl.createVertexArray(); this.empty = gl.createVertexArray();
    this.live = gl.createBuffer(); this.stock = gl.createBuffer(); // группы кадра и группы снимка, который рисуется
    gl.bindVertexArray(this.vao);
    gl.enableVertexAttribArray(0); gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    this.fbo = gl.createFramebuffer();
    if (index) { this.index = index; this.#redo(); } else this.changed();
  }

  async compile() { [this.prog, this.mapProg] = await buildPrograms(this.gl, [[VS, FS], [VS_MAP, FS_MAP]]); }

  /** Картинка всего материка есть: деревья можно показывать на любом масштабе. */
  get ready() { return !!this.map; }
  /** Есть недорисованный снимок. */
  get busy() { return !!(this.mapJob || this.job); }

  /** Клетки изменились: список деревьев и снимки — заново (до готовности видны прежние). */
  changed() {
    this.index = new TreeIndex(this.layer, this.store);
    this.index.hide(this.gone || []);
    this.#redo();
  }
  /** Клетки [[x, y]] без деревьев (застроены или вырублены): список деревьев тот же, заново — только снимки. */
  setGone(cells) { this.gone = cells; this.index.hide(cells); this.#redo(); }
  #redo() {
    this.region = null; this.job = null; this.shotOld = true;
    this.mapJob = { y: this.index.h - 1, tex: this.mapJob?.tex || null };
  }

  /** Атлас породы s: готовые пиксели (js/terrain/pixels.js); count — сколько всего пород. */
  putAtlas(s, px, count) {
    const gl = this.gl, [w, h] = this.cell, n = ROWS * COLS;
    gl.activeTexture(gl.TEXTURE8);
    if (!this.atlas) {
      this.atlas = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(w)) + 1, gl.RGBA8, w, h, count * n);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);
    for (const k of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS]) gl.pixelStorei(k, 0);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, s * n, w, h, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  finishAtlas() { const gl = this.gl; gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }

  /** Группы буфера buf — в текущий холст: x, y — камера, sx, sy — инь → координаты отсечения. */
  #begin(buf, x, y, sx, sy) {
    const gl = this.gl, { p, u } = this.prog;
    // большие координаты вычитаются целыми числами: на крупном плане группы не дрожат
    const oy = Math.round(y / ROW_H / 2) * 2, ox = Math.round(x);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);
    gl.uniform1i(u.uAtlas, 8);
    gl.uniform2i(u.uOrigin, ox, oy); gl.uniform2f(u.uCam, x - ox, y - oy * ROW_H); gl.uniform2f(u.uScale, sx, sy);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  }
  /** Проход pass (0 подстилка, 1 тени, 2 деревья) для групп from … from + n. */
  #pass(pass, from, n) {
    const gl = this.gl;
    gl.vertexAttribIPointer(0, 2, gl.UNSIGNED_INT, 8, from * 8);
    gl.uniform1i(this.prog.u.uPass, pass);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  #target(tex, w, h) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
  }
  #clear() { const gl = this.gl; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }

  /** Часть недорисованного снимка — не на экран. true — всё готово. */
  work(moving) {
    const gl = this.gl;
    let left = CHUNK[moving ? 'moving' : 'still'];
    while (left > 0 && this.busy) left -= this.job ? this.#shotPart(left) : this.#mapPart();
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return !this.busy;
  }

  /** Снимок крон: весь материк теми же деревьями, полосами с севера на юг. Возвращает число прямоугольников. */
  #mapPart() {
    const gl = this.gl, j = this.mapJob, [W, H] = this.size, w = Math.ceil(W * this.mapRes), h = Math.ceil(H * this.mapRes);
    const first = j.y === this.index.h - 1;
    j.tex ||= texture(gl, 9, w, h, true);
    this.#target(j.tex, w, h);
    if (first) this.#clear();
    const list = this.index.gather(0, j.y - BAND + 1, 8191, j.y);
    if (list.length) {
      this.#begin(this.stock, W / 2, H / 2, 2 / W, 2 / H);
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.STREAM_DRAW);
      for (let k = 0; k < 3; k++) this.#pass(k, 0, list.length / 2);
    }
    j.y -= BAND;
    if (j.y < 0) {
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, j.tex); gl.generateMipmap(gl.TEXTURE_2D);
      if (this.map) gl.deleteTexture(this.map);
      this.map = j.tex; this.mapJob = null;
    }
    return (list.length / 2) * 3 + 1;
  }

  /** Начать снимок леса для вида cam: тот же масштаб, запас по краям — целое число пикселей. */
  #startShot(cam, W, H, dpr) {
    const mx = Math.ceil(W * dpr * SHOT_MARGIN), my = Math.ceil(H * dpr * SHOT_MARGIN), w = Math.round(W * dpr) + 2 * mx, h = Math.round(H * dpr) + 2 * my;
    const px = cam.s * dpr, hw = w / 2 / px, hh = h / 2 / px, y0 = cam.y - hh, y1 = cam.y + hh, gl = this.gl;
    const list = this.index.gather(Math.floor(cam.x - hw - 2), Math.floor((y0 - 2.5) / ROW_H), Math.ceil(cam.x + hw + 2), Math.ceil((y1 + 1) / ROW_H));
    const spare = this.spare && this.spare.w === w && this.spare.h === h ? this.spare.tex : null;
    if (this.spare && !spare) gl.deleteTexture(this.spare.tex);
    this.spare = null;
    this.job = { tex: spare || texture(gl, 9, w, h, false), w, h, cam: { ...cam }, hw, hh, dpr, n: list.length / 2, at: 0 };
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.stock); gl.bufferData(gl.ARRAY_BUFFER, list, gl.STREAM_DRAW);
  }
  #dropJob() { if (this.job) { this.spare = this.job; this.job = null; } }

  #shotPart(max) {
    const j = this.job;
    this.#target(j.tex, j.w, j.h);
    if (!j.at) this.#clear();
    let done = 0;
    if (j.n) this.#begin(this.stock, j.cam.x, j.cam.y, 1 / j.hw, 1 / j.hh);
    while (done < max && j.at < 3 * j.n) { // сначала вся подстилка, потом все тени, потом все деревья — как при рисовании сразу
      const pass = Math.floor(j.at / j.n), from = j.at - pass * j.n, n = Math.min(max - done, j.n - from);
      this.#pass(pass, from, n);
      j.at += n; done += n;
    }
    if (j.at >= 3 * j.n) { if (this.shot) this.spare = this.shot; this.shot = j; this.shotOld = false; this.job = null; }
    return done + 1;
  }

  /** Масштаб (css px на инь), мельче которого вместо групп рисуется снимок крон. */
  mapScale(W, H, dpr) { return Math.max(1.2 / dpr, Math.sqrt((W * H * (1 + 2 * MARGIN) ** 2 * DENSITY) / (ROW_H * MAX_INSTANCES))); }

  /** Картинка tex прямоугольником мира (x0, y0, w, h — инь от камеры cam). */
  #picture(tex, x0, y0, w, h, sx, sy) {
    const gl = this.gl, { p, u } = this.mapProg;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.uMap, 9); gl.uniform2f(u.uSize, w, h); gl.uniform2f(u.uCam, -x0, -y0); gl.uniform2f(u.uScale, sx, sy);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * Деревья поверх уже нарисованной земли. cam, W, H — как у GLTerrain.render; dpr — пикселей холста на css px;
   * moving — карта движется.
   */
  render(cam, W, H, dpr, moving = false) {
    const gl = this.gl, sx = (2 * cam.s) / W, sy = (2 * cam.s) / H;
    const crowns = () => this.#picture(this.map, -cam.x, -cam.y, ...this.size, sx, sy);
    const blend = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
    const full = Math.min(window.devicePixelRatio || 1, 2); // снимок леса — всегда полной чёткости, рисуется он один раз
    blend();
    if (cam.s < this.mapScale(W, H, full)) {
      this.#dropJob();
      crowns();
    } else if ((W * H * DENSITY) / (cam.s * cam.s * ROW_H) > DIRECT_MAX) {
      // уже начатый снимок дорисовываем, если он ещё пригодится
      if (this.job && (Math.abs(Math.log(cam.s / this.job.cam.s)) > 0.5 || !covers(this.job, cam, 1, 1) || (!moving && shotStale(this.job, cam, W, H, full, false)))) this.#dropJob();
      if (!this.job && (this.shotOld || shotStale(this.shot, cam, W, H, full, moving))) this.#startShot(cam, W, H, full);
      if (this.job) {
        const view = gl.getParameter(gl.VIEWPORT);
        this.work(moving);
        gl.viewport(...view); blend();
      }
      const t = this.shot, cw = gl.drawingBufferWidth, ch = gl.drawingBufferHeight;
      if (!t) crowns();
      else {
        // сдвиг — на целое число точек экрана, пока масштаб тот же: картинка не мылится
        let dx = t.cam.x - cam.x, dy = t.cam.y - cam.y;
        if (cam.s === t.cam.s) { const px = cam.s * full; dx = Math.round(dx * px) / px; dy = Math.round(dy * px) / px; }
        if (!covers(t, cam, W, H)) { // там, где снимка леса ещё нет, — снимок крон
          const at = (v, half, n) => Math.max(0, Math.min(n, Math.round(((v / half) * 0.5 + 0.5) * n)));
          const hw = W / 2 / cam.s, hh = H / 2 / cam.s, x0 = at(dx - t.hw, hw, cw), x1 = at(dx + t.hw, hw, cw), y0 = at(dy - t.hh, hh, ch), y1 = at(dy + t.hh, hh, ch);
          gl.enable(gl.SCISSOR_TEST);
          for (const [x, y, w, h] of [[0, 0, cw, y0], [0, y1, cw, ch - y1], [0, y0, x0, y1 - y0], [x1, y0, cw - x1, y1 - y0]]) if (w > 0 && h > 0) { gl.scissor(x, y, w, h); crowns(); }
          gl.disable(gl.SCISSOR_TEST);
        }
        this.#picture(t.tex, dx - t.hw, dy - t.hh, 2 * t.hw, 2 * t.hh, sx, sy);
      }
    } else {
      this.#dropJob();
      // видимые клетки с запасом на высоту и ширину группы; список живёт, пока вид из него не вышел
      const hw = W / 2 / cam.s, hh = H / 2 / cam.s, r = this.region;
      const x0 = cam.x - hw - 2, x1 = cam.x + hw + 2, y0 = cam.y - hh - 2.5, y1 = cam.y + hh + 1;
      if (!r || x0 < r.x0 || x1 > r.x1 || y0 < r.y0 || y1 > r.y1 || (r.x1 - r.x0) > 2.5 * (x1 - x0)) {
        const mx = (x1 - x0) * MARGIN, my = (y1 - y0) * MARGIN;
        const q = this.region = { x0: x0 - mx, x1: x1 + mx, y0: y0 - my, y1: y1 + my };
        const list = this.index.gather(Math.floor(q.x0) - 1, Math.floor(q.y0 / ROW_H), Math.ceil(q.x1), Math.ceil(q.y1 / ROW_H));
        q.n = list.length / 2;
        gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.live); gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW);
      }
      if (this.region.n) { this.#begin(this.live, cam.x, cam.y, sx, sy); for (let k = 0; k < 3; k++) this.#pass(k, 0, this.region.n); }
    }
    gl.disable(gl.BLEND);
  }
}
