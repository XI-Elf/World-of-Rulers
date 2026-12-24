// Деревья общей карты на WebGL2 — одни и те же деревья на любом приближении (автор, 23.12.2026: «деревья…
// не должны меняться от зума», за основу — самое большое приближение). Каждая клетка с деревьями — та же
// группа атласа, того же размера в инях, с тем же сдвигом и зеркалом, что вблизи (js/trees.js, treeSprites);
// от масштаба зависит только то, сколько пикселей она занимает.
//
//  * Обычно группы рисуются поштучно (instancing): подстилка, тени, сами деревья с севера на юг.
//  * Когда вид охватывает сотни тысяч клеток, вместо них кладётся «снимок крон» — картинка всего материка,
//    один раз нарисованная теми же самыми деревьями (1 пиксель на инь); дальше её уменьшают мип-уровни.
//
// Раньше издали был отдельный слой-пятно, а группы рисовал 2D-холст: тысячи drawImage за раз останавливали
// страницу на полсекунды и дольше.
import { ROW_H } from '../coords.js';
import { TREE_KEYS, STAGE_H, GROUP_ASPECT, GROUP_SIZE, GROUP_BASE, groupUrl, rnd } from '../trees.js';

const COLS = 4, ROWS = 7;            // атлас: 1–4 дерева × 7 стадий
const FILE_CELL = [340, 280];        // ячейка атласа в файле, px
const MAX_INSTANCES = 450000;        // больше — снимок крон
const DENSITY = 0.5, MARGIN = 0.05;  // ожидаемая доля клеток с деревьями; запас вокруг вида
const BUCKETS = 4;

/** Деревья карты списком по рядам: x (13 бит), y (12), порода (2), стадия − 1 (3), число − 1 (2). */
export class TreeIndex {
  constructor(layer, store) {
    const { w, h, sp, sc } = layer, cells = store.cells;
    const known = layer.species.map((k) => TREE_KEYS.indexOf(k));
    if (w > 8192 || h > 4096 || TREE_KEYS.length > 4) throw new Error('TreeIndex: не хватает битов');
    // 0 в поле типа — нет суши; любой из старших битов — вода, побережье или берег
    const ok = (i) => sp[i] && known[sp[i] - 1] >= 0 && (cells[i] & 15) && !(cells[i] >> 4);
    let n = 0;
    for (let i = 0; i < sp.length; i++) if (ok(i)) n++;
    this.h = h; this.start = new Uint32Array(h + 1); this.list = new Uint32Array(n);
    n = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0, i = y * w; x < w; x++, i++) {
        if (ok(i)) this.list[n++] = (x | (y << 13) | (known[sp[i] - 1] << 25) | ((sc[i] & 31) << 27)) >>> 0;
      }
      this.start[y + 1] = n;
    }
  }

  /** Деревья прямоугольника клеток с севера на юг (внутри ряда — по сдвигу), чтобы южные заслоняли северные. */
  gather(x0, y0, x1, y1) {
    y0 = Math.max(0, y0); y1 = Math.min(this.h - 1, y1);
    const { list, start } = this;
    const from = (y, x) => { let a = start[y], b = start[y + 1]; while (a < b) { const m = (a + b) >> 1; if ((list[m] & 8191) < x) a = m + 1; else b = m; } return a; };
    const spans = [];
    let n = 0;
    for (let y = y1; y >= y0; y--) { const a = from(y, x0), b = from(y, x1 + 1); if (b > a) { spans.push(y, a, b); n += b - a; } }
    const out = new Uint32Array(n);
    let o = 0;
    for (let k = 0; k < spans.length; k += 3) {
      const y = spans[k], a = spans[k + 1], b = spans[k + 2], pos = new Uint32Array(BUCKETS + 1), bk = new Uint8Array(b - a);
      for (let i = a; i < b; i++) { const q = BUCKETS - 1 - Math.floor(rnd(list[i] & 8191, y, 11) * BUCKETS); bk[i - a] = q; pos[q + 1]++; }
      for (let q = 0; q < BUCKETS; q++) pos[q + 1] += pos[q];
      for (let i = a; i < b; i++) out[o + pos[bk[i - a]]++] = list[i];
      o += b - a;
    }
    return out;
  }
}

const f = (v) => v.toFixed(6);
const VS = `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in uint aTree;
uniform ivec2 uOrigin;  // опорный гекс (чётный ряд)
uniform vec2 uCam;      // камера от центра опорного гекса, инь
uniform vec2 uScale;    // инь → координаты отсечения
uniform int uPass;      // 0 подстилка, 1 тень, 2 деревья
out vec2 vUv; flat out float vLayer; flat out float vAlpha;
const float H[7] = float[7](${STAGE_H.map(f).join(', ')});
float rnd(int x, int y, int s) { // то же, что rnd в js/trees.js
  uint h = (uint(x) * 0x27d4eb2du) ^ (uint(y) * 0x165667b1u) ^ (uint(s) * 0x9e3779b1u);
  h = (h ^ (h >> 15)) * 0x2c1b3c6du; h = (h ^ (h >> 12)) * 0x297a2d39u;
  return float(h ^ (h >> 15)) / 4294967296.0;
}
void main() {
  int x = int(aTree & 8191u), y = int((aTree >> 13) & 4095u);
  int sp = int((aTree >> 25) & 3u), stage = int(aTree >> 29), col = int((aTree >> 27) & 3u);
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); // 0…1, y вверх
  vec2 c = vec2(float(x - uOrigin.x) + 0.5 * float(y & 1), float(y - uOrigin.y) * ${f(ROW_H)});
  vec2 p; vUv = q * 2.0 - 1.0; vLayer = 0.0; vAlpha = 1.0;
  if (uPass == 0) { p = c + vUv * 0.85; vAlpha = 0.12 + 0.07 * float(col + 1); }
  else {
    c += vec2((rnd(x, y, 10) - 0.5) * 0.6, (rnd(x, y, 11) - 0.5) * 0.5);
    float S = ${f(GROUP_SIZE)} * (0.88 + 0.24 * rnd(x, y, 12));
    if (uPass == 1) {
      float w = S * H[stage] * (0.6 + 0.22 * float(col)), hg = S * H[stage] * 0.32;
      p = c + vec2(w * 0.18, -hg * 0.2) + vUv * 0.5 * vec2(w, hg);
      if (stage < 2) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; } // у ростков и молодых тени не видно
    } else {
      p = c + vec2((q.x - 0.5) * S * ${f(GROUP_ASPECT)}, (q.y - ${f(1 - GROUP_BASE)}) * S);
      vUv = vec2(rnd(x, y, 13) < 0.5 ? 1.0 - q.x : q.x, 1.0 - q.y);
      vLayer = float(sp * ${COLS * ROWS} + stage * ${COLS} + col);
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

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Шейдер деревьев: ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Программа деревьев: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

const loadImage = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error(src)); i.src = src; });
export const loadTreeImages = () => Promise.all(TREE_KEYS.map((k) => loadImage(groupUrl(k))));

export class GLTrees {
  /** images — атласы групп в порядке TREE_KEYS. small — слабое устройство: картинки вдвое мельче. */
  constructor(gl, layer, store, images, small = false) {
    this.gl = gl; this.layer = layer; this.store = store;
    this.prog = program(gl, VS, FS); this.mapProg = program(gl, VS_MAP, FS_MAP);
    this.cell = FILE_CELL.map((v) => (small ? v / 2 : v)); // ячейка в видеопамяти
    // крупнее (px холста на инь) картинка расплывается — такой план рисует 2D-холст из файла
    this.maxScale = (this.cell[1] * 1.1) / GROUP_SIZE;
    this.size = [layer.w + 0.5, layer.h * ROW_H];
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.mapRes = small || maxTex < this.size[0] ? 0.5 : 1; // пикселей на инь
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer(); this.empty = gl.createVertexArray();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 0, 0); gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    this.#atlas(images);
    this.changed();
  }

  /** Клетки изменились: список деревьев и снимок крон — заново. */
  changed() { this.index = new TreeIndex(this.layer, this.store); this.region = null; this.mapReady = false; }

  #atlas(images) {
    const gl = this.gl, [CELL_W, CELL_H] = this.cell, cv = document.createElement('canvas');
    cv.width = CELL_W; cv.height = CELL_H * ROWS * COLS; // ячейки столбиком — слои массива подряд
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high';
    this.atlas = gl.createTexture();
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(CELL_W)) + 1, gl.RGBA8, CELL_W, CELL_H, images.length * ROWS * COLS);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    for (const k of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS]) gl.pixelStorei(k, 0);
    images.forEach((img, s) => {
      const w = img.naturalWidth / COLS, h = img.naturalHeight / ROWS;
      cx.clearRect(0, 0, cv.width, cv.height);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cx.drawImage(img, c * w, r * h, w, h, 0, (r * COLS + c) * CELL_H, CELL_W, CELL_H);
      const d = cx.getImageData(0, 0, cv.width, cv.height).data;
      for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a < 255) { d[i] = d[i] * a / 255; d[i + 1] = d[i + 1] * a / 255; d[i + 2] = d[i + 2] * a / 255; } }
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, s * ROWS * COLS, CELL_W, CELL_H, ROWS * COLS, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer));
    });
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }

  #draw(list, x, y, sx, sy) {
    const gl = this.gl, { p, u } = this.prog;
    // большие координаты вычитаются целыми числами: на крупном плане группы не дрожат
    const oy = Math.round(y / ROW_H / 2) * 2, ox = Math.round(x);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.atlas);
    gl.uniform1i(u.uAtlas, 8);
    gl.uniform2i(u.uOrigin, ox, oy); gl.uniform2f(u.uCam, x - ox, y - oy * ROW_H); gl.uniform2f(u.uScale, sx, sy);
    gl.bindVertexArray(this.vao);
    if (list !== this.uploaded) { gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW); this.uploaded = list; }
    for (let pass = 0; pass < 3; pass++) { gl.uniform1i(u.uPass, pass); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length); }
  }

  /** Снимок крон: весь материк теми же деревьями, полосами с севера на юг. */
  #buildMap() {
    const gl = this.gl, [W, H] = this.size, w = Math.ceil(W * this.mapRes), h = Math.ceil(H * this.mapRes);
    if (!this.map) {
      this.map = gl.createTexture();
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.map);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.map, 0);
    }
    const view = gl.getParameter(gl.VIEWPORT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const band = 128;
    for (let y1 = this.index.h - 1; y1 >= 0; y1 -= band) this.#draw(this.index.gather(0, y1 - band + 1, 8191, y1), W / 2, H / 2, 2 / W, 2 / H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(...view);
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.generateMipmap(gl.TEXTURE_2D);
    this.mapReady = true;
  }

  /** Масштаб (css px на инь), мельче которого вместо групп рисуется снимок крон. */
  mapScale(W, H, dpr) { return Math.max(1.2 / dpr, Math.sqrt((W * H * (1 + 2 * MARGIN) ** 2 * DENSITY) / (ROW_H * MAX_INSTANCES))); }

  /** Деревья поверх уже нарисованной земли. cam, W, H — как у GLTerrain.render; dpr — пикселей холста на css px. */
  render(cam, W, H, dpr) {
    const gl = this.gl, sx = (2 * cam.s) / W, sy = (2 * cam.s) / H;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (cam.s < this.mapScale(W, H, dpr)) {
      if (!this.mapReady) this.#buildMap();
      const { p, u } = this.mapProg;
      gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.map);
      gl.uniform1i(u.uMap, 9); gl.uniform2f(u.uSize, ...this.size); gl.uniform2f(u.uCam, cam.x, cam.y); gl.uniform2f(u.uScale, sx, sy);
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else {
      // видимые клетки с запасом на высоту и ширину группы; список живёт, пока вид из него не вышел
      const hw = W / 2 / cam.s, hh = H / 2 / cam.s, r = this.region;
      const x0 = cam.x - hw - 2, x1 = cam.x + hw + 2, y0 = cam.y - hh - 2.5, y1 = cam.y + hh + 1;
      if (!r || x0 < r.x0 || x1 > r.x1 || y0 < r.y0 || y1 > r.y1 || (r.x1 - r.x0) > 2.5 * (x1 - x0)) {
        const mx = (x1 - x0) * MARGIN, my = (y1 - y0) * MARGIN;
        const q = this.region = { x0: x0 - mx, x1: x1 + mx, y0: y0 - my, y1: y1 + my };
        q.list = this.index.gather(Math.floor(q.x0) - 1, Math.floor(q.y0 / ROW_H), Math.ceil(q.x1), Math.ceil(q.y1 / ROW_H));
      }
      if (this.region.list.length) this.#draw(this.region.list, cam.x, cam.y, sx, sy);
    }
    gl.disable(gl.BLEND);
  }
}
