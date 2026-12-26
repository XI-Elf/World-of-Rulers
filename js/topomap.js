// Топографическая миникарта домена (просьба автора игры, 23.12.2026): бледные цвета поверхности,
// отмывка рельефа, горизонтали, лес, вода, наивысшая точка; домен — граница и цвет лорда, как на общей карте.
// Руды здесь не рисуются (js/hidden.js). Все координаты — в инях.
import { hexCenter, ROW_H } from './coords.js';
import { decodeElevation } from './terrain/hexstore.js';
import { treeAt } from './trees.js';
import { Surface } from './surface.js';
import { boundsOf, contour, pathOf, lordHue } from './settlements.js';
import { DOT } from './buildingart.js';

export const TOPO = {
  plain: '#e9ebc6', meadow: '#d3e4ae', steppe: '#f2e5b4', marsh: '#c9dfd3', sand: '#f8edc6', clay: '#eccdb4', drybed: '#ecd9b4',
  rock: '#d5cfc6', granite: '#d9c9c1', basalt: '#b9b7bb', limestone: '#e6dac8', sandstone: '#e3bd9d', marble: '#efeff2',
};
const WATER = '#a9d3e8', SHORE = '#3d7ea6', LINE = '#a8683a', WOOD = '#8fbf72';

let elevation = null;
/** Поле высот (data/elevation.*), загружается один раз и только когда нужна карта домена. */
export const loadElevation = () => elevation ??= Promise.all([
  fetch('/data/elevation.json').then((r) => r.json()),
  fetch('/data/elevation.bin.gz').then((r) => { if (!r.ok) throw new Error(`elevation: ${r.status}`); return r.arrayBuffer(); }),
]).then(([meta, buf]) => decodeElevation(meta, buf)).catch((e) => { elevation = null; throw e; });

/** Сечение горизонталей по перепаду высот: не больше десятка линий, шаг 0,5 · 1 · 2 · 5 иней. */
export const intervalFor = (range) => [0.5, 1, 2, 5].find((s) => range / s <= 10) ?? 10;

/** Горизонталь уровня level по сетке высот h (nx × ny): отрезки [ax, ay, bx, by] в шагах сетки. */
export function isoline(h, nx, ny, level) {
  const out = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = h[j * nx + i] - level, b = h[j * nx + i + 1] - level, c = h[(j + 1) * nx + i + 1] - level, d = h[(j + 1) * nx + i] - level;
    const p = [];
    if (a < 0 !== b < 0) p.push([i + a / (a - b), j]);
    if (b < 0 !== c < 0) p.push([i + 1, j + b / (b - c)]);
    if (c < 0 !== d < 0) p.push([i + d / (d - c), j + 1]);
    if (d < 0 !== a < 0) p.push([i, j + a / (a - d)]);
    for (let k = 0; k + 1 < p.length; k += 2) out.push([...p[k], ...p[k + 1]]);
  }
  return out;
}

const overlaps = (ring, [x0, y0, x1, y1]) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of ring) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
  return a <= x1 && c >= x0 && b <= y1 && d >= y0;
};
/** Только те области и реки, что попадают в прямоугольник: материк целиком здесь не нужен. */
export function clipFeatures(features, box) {
  const out = [];
  for (const f of features) {
    const g = f.geometry;
    if (g.type === 'LineString') { if (overlaps(g.coordinates, box)) out.push(f); continue; }
    if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') continue;
    const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).filter((p) => overlaps(p[0], box)).map((p) => [p[0], ...p.slice(1).filter((r) => overlaps(r, box))]);
    if (polys.length) out.push({ ...f, geometry: { type: 'MultiPolygon', coordinates: polys } });
  }
  return out;
}

/**
 * Рисует карту домена s; cell — клетка страницы. Возвращает { canvas, every, top, pawns, places }: every — шаг горизонталей,
 * top — наивысшая точка домена, pawns(dots) — поставить точки пешек (js/pawns.js pawnDots) поверх готовой карты,
 * places(list) — постройки домена, [x, y, тип, стройка], квадратами под пешками.
 * legend(fn) — fn(знаки, что сейчас на карте) сразу и после каждой смены пешек и построек: подписи под картой (js/topolegend.js).
 */
export async function drawTopo(sfc, s, cell, width = 480) {
  const elev = await loadElevation();
  const [bx0, by0, bx1, by1] = boundsOf(s.runs), pad = 5;
  const box = [bx0 - pad, by0 - pad, bx1 + pad, by1 + pad], W = box[2] - box[0], H = box[3] - box[1];
  const k = width / Math.max(W, H * 1.05); // пикселей на инь
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k) });
  const ctx = canvas.getContext('2d');
  const world = () => ctx.setTransform(k, 0, 0, -k, -box[0] * k, box[3] * k); // север вверху
  const feats = clipFeatures(sfc.features, box);
  const path = (f) => new Path2D(pathOf(f.geometry.coordinates.flat()));
  const line = (f) => new Path2D('M' + f.geometry.coordinates.map(([x, y]) => `${x} ${y}`).join('L'));
  const px = 1 / k, unit = width / 480;

  ctx.fillStyle = WATER; ctx.fillRect(0, 0, canvas.width, canvas.height);
  world(); ctx.lineJoin = ctx.lineCap = 'round';
  const landF = feats.find((f) => f.properties.layer === 'land'), land = landF ? path(landF) : new Path2D();
  ctx.fillStyle = TOPO.plain; ctx.fill(land, 'evenodd');
  ctx.save(); ctx.clip(land, 'evenodd');
  for (const f of feats) if (f.properties.layer === 'surface') { ctx.fillStyle = TOPO[f.properties.kind] ?? TOPO.plain; ctx.fill(path(f), 'evenodd'); }

  // лес — по клеткам, как на общей карте
  const surf = new Surface({ ...sfc, features: feats });
  ctx.fillStyle = WOOD;
  const y0 = Math.floor(box[1] / ROW_H), y1 = Math.ceil(box[3] / ROW_H);
  ctx.beginPath();
  let forest = false;
  for (let y = y0; y <= y1; y++) for (let x = Math.floor(box[0]) - 1; x <= box[2] + 1; x++) {
    if (!treeAt(x, y, 'plain')) continue; // сначала дешёвая проверка слоя лесов
    const c = hexCenter(x, y), a = surf.at(c.X, c.Y), t = treeAt(x, y, a.surface, a.water);
    if (t) { forest = true; ctx.moveTo(c.X + 0.62, c.Y); ctx.arc(c.X, c.Y, 0.3 + 0.08 * t.count, 0, 7); }
  }
  ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;

  // высоты по сетке в половину иня: отмывка (свет с северо-запада) и горизонтали
  const step = 0.5, nx = Math.ceil(W / step) + 1, ny = Math.ceil(H / step) + 1, h = new Float32Array(nx * ny);
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = elev.at(box[0] + i * step, box[1] + j * step); h[j * nx + i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  const shade = Object.assign(document.createElement('canvas'), { width: nx, height: ny }), sc = shade.getContext('2d'), im = sc.createImageData(nx, ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const l = Math.max(i - 1, 0), r = Math.min(i + 1, nx - 1), b = Math.max(j - 1, 0), t = Math.min(j + 1, ny - 1);
    const gx = (h[j * nx + r] - h[j * nx + l]) / ((r - l) * step), gy = (h[t * nx + i] - h[b * nx + i]) / ((t - b) * step);
    const v = Math.max(-1, Math.min(1, (gx - gy) * 1.6)), o = (j * nx + i) * 4; // > 0 — склон к свету
    im.data[o] = im.data[o + 1] = v > 0 ? 255 : 60; im.data[o + 2] = v > 0 ? 235 : 70; im.data[o + 3] = Math.abs(v) * (v > 0 ? 130 : 120);
  }
  sc.putImageData(im, 0, 0);
  ctx.drawImage(shade, box[0] - step / 2, box[1] - step / 2, nx * step, ny * step);
  const every = intervalFor(hi - lo);
  ctx.strokeStyle = LINE;
  const contours = Math.max(0, Math.ceil(hi / every) - Math.max(1, Math.ceil(lo / every)));
  for (let n = Math.max(1, Math.ceil(lo / every)); n * every < hi; n++) {
    ctx.beginPath();
    for (const [ax, ay, cx, cy] of isoline(h, nx, ny, n * every)) { ctx.moveTo(box[0] + ax * step, box[1] + ay * step); ctx.lineTo(box[0] + cx * step, box[1] + cy * step); }
    ctx.lineWidth = (n % 5 ? 1 : 2) * unit * px; ctx.stroke(); // каждая пятая — толще
  }

  for (const f of feats) if (f.properties.layer === 'water' && f.properties.kind === 'river') {
    const dry = f.properties.dry;
    ctx.setLineDash(dry ? [5 * unit * px, 4 * unit * px] : []);
    ctx.strokeStyle = dry ? '#b48a4e' : SHORE; ctx.lineWidth = dry ? 2 * unit * px : Math.max(f.properties.width_yin, 2.4 * unit * px); ctx.stroke(line(f));
    if (!dry && f.properties.width_yin > 4 * unit * px) { ctx.strokeStyle = WATER; ctx.lineWidth = f.properties.width_yin - 2 * unit * px; ctx.stroke(line(f)); }
  }
  ctx.setLineDash([]);
  ctx.restore();
  ctx.strokeStyle = SHORE; ctx.lineWidth = 1.6 * unit * px;
  for (const f of feats) if (f.properties.layer === 'water' && f.properties.kind === 'lake') { const p = path(f); ctx.fillStyle = WATER; ctx.fill(p, 'evenodd'); ctx.stroke(p); }
  ctx.stroke(land);

  // домен: земли вокруг приглушены, граница — как на общей карте
  const d = pathOf(contour(s.runs)), dom = new Path2D(d), hue = lordHue(s.lord_id);
  const out = new Path2D(d); out.rect(box[0], box[1], W, H);
  ctx.fillStyle = 'rgba(40,36,30,.32)'; ctx.fill(out, 'evenodd');
  ctx.save(); ctx.clip(dom, 'evenodd'); ctx.strokeStyle = `hsla(${hue},85%,48%,.55)`; ctx.lineWidth = 14 * unit * px; ctx.stroke(dom); ctx.restore();
  ctx.lineCap = 'butt'; ctx.lineWidth = 2.6 * unit * px;
  ctx.strokeStyle = '#111'; ctx.stroke(dom);
  ctx.setLineDash([6 * unit * px, 6 * unit * px]); ctx.strokeStyle = '#fff'; ctx.stroke(dom); ctx.setLineDash([]);

  // наивысшая точка суши домена
  let top = null;
  for (const [y, a, b, w] of s.runs) if (!w) for (let x = a; x <= b; x++) { const c = hexCenter(x, y), v = elev.at(c.X, c.Y); if (!top || v > top.h) top = { x, y, h: v, ...c }; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const at = ({ X, Y }) => [(X - box[0]) * k, (box[3] - Y) * k];
  const o = hexCenter(s.x, s.y), [ox, oy] = at(o), q = 6 * unit;
  const topShown = !!(top && top.h >= 0.5 && Math.hypot(top.X - o.X, top.Y - o.Y) > 3);
  if (topShown) {
    const [tx, ty] = at(top), label = String(Math.round(top.h * 10) / 10);
    ctx.fillStyle = '#4b2f19'; ctx.beginPath(); ctx.moveTo(tx, ty - 5 * unit); ctx.lineTo(tx + 5 * unit, ty + 4 * unit); ctx.lineTo(tx - 5 * unit, ty + 4 * unit); ctx.fill();
    ctx.font = `600 ${15 * unit}px system-ui, sans-serif`; ctx.textAlign = tx > canvas.width * 0.75 ? 'right' : 'left'; ctx.textBaseline = 'middle';
    const lx = tx + (ctx.textAlign === 'right' ? -9 : 9) * unit;
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4 * unit; ctx.strokeText(label, lx, ty); ctx.fillText(label, lx, ty);
  }
  ctx.fillStyle = `hsl(${hue},75%,42%)`; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 * unit;
  ctx.beginPath(); ctx.rect(ox - q, oy - q, 2 * q, 2 * q); ctx.fill(); ctx.stroke();
  if (cell.x !== s.x || cell.y !== s.y) { const [mx, my] = at(hexCenter(cell.x, cell.y)); // клетка страницы — кольцо, а не точка: точками показаны пешки
    ctx.beginPath(); ctx.arc(mx, my, 9 * unit, 0, 7);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 5 * unit; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 * unit; ctx.stroke(); }
  let base = null, drawn = '[[],[]]', pts = [], marks = [], types = [], onLegend = null; // карта без знаков: считать её заново ради них не нужно
  const water = feats.some((f) => f.properties.layer === 'water' && !f.properties.dry) || !landF;
  // знаки, что сейчас на карте: для подписей под ней (js/topolegend.js)
  const shown = () => ({ hue, water, forest, contours: contours > 0 ? every : 0, top: topShown, cell: cell.x !== s.x || cell.y !== s.y,
    pawn: pts.length > 0, picked: pts.some((p) => p.sel), types: [...new Set(types.filter(([, site]) => !site).map(([t]) => t))], site: types.some(([, site]) => site) });
  const draw = () => {
    const key = JSON.stringify([pts, marks]);
    if (key === drawn) return;
    drawn = key;
    onLegend?.(shown());
    if (!base) { base = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }); base.getContext('2d').drawImage(canvas, 0, 0); }
    ctx.drawImage(base, 0, 0);
    for (const [px, py, color, site] of marks) { // стройка — пустая рамка цвета постройки
      const r = 3.5 * unit;
      ctx.beginPath(); ctx.rect(px - r, py - r, 2 * r, 2 * r); ctx.fillStyle = site ? '#111' : color; ctx.fill(); ctx.strokeStyle = site ? color : '#111'; ctx.lineWidth = 1.4 * unit; ctx.stroke();
    }
    for (const { sel, at: [px, py] } of pts) {
      if (sel) { ctx.beginPath(); ctx.arc(px, py, 10 * unit, 0, 7); ctx.fillStyle = 'rgba(61,139,255,.35)'; ctx.fill(); ctx.strokeStyle = '#3d8bff'; ctx.lineWidth = 3 * unit; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(px, py, 4.5 * unit, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = 'rgba(20,20,20,.8)'; ctx.lineWidth = 1.5 * unit; ctx.stroke();
    }
  };
  const pawns = (dots) => { pts = dots.filter(({ X, Y }) => X > box[0] && X < box[2] && Y > box[1] && Y < box[3]).map((p) => ({ sel: p.sel, at: at(p).map(Math.round) })); draw(); };
  // площадь в центре уже отмечена знаком поселения, у неё цвета нет
  const places = (list) => {
    const known = list.filter(([, , type]) => DOT[type]);
    marks = known.map(([x, y, type, site]) => [...at(hexCenter(x, y)).map(Math.round), DOT[type], site != null]);
    types = known.map(([, , type, site]) => [type, site != null]);
    draw();
  };
  const legend = (fn) => { onLegend = fn; fn?.(shown()); };
  return { canvas, every, top, pawns, places, legend };
}
