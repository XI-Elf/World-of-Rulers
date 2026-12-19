// Рисованная «фотография» игрового поля клетки: текстура по типу поверхности, вид сверху.
// Детерминирована: одна и та же клетка всегда выглядит одинаково.
import { hash01 } from './cellinfo.js';

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

function blotches(ctx, R, S, n, colors, rMin, rMax) {
  for (let i = 0; i < n; i++) {
    const x = R() * S, y = R() * S, r = rMin + R() * (rMax - rMin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = colors[Math.floor(R() * colors.length)];
    g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function blades(ctx, R, S, n, hue, sat, light, len, dry = 0) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = R() * S, y = R() * S, l = len * (0.5 + R()), ang = -Math.PI / 2 + (R() - 0.5) * 1.6;
    const isDry = R() < dry;
    ctx.strokeStyle = isDry ? hsl(42 + R() * 10, 35 + R() * 15, 55 + R() * 15, 0.8) : hsl(hue + (R() - 0.5) * 18, sat + (R() - 0.5) * 20, light + (R() - 0.5) * 22, 0.85);
    ctx.lineWidth = 0.6 + R() * 1.1;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(ang) * l * 0.5 + (R() - 0.5) * 3, y + Math.sin(ang) * l * 0.5, x + Math.cos(ang) * l, y + Math.sin(ang) * l);
    ctx.stroke();
  }
}

function dots(ctx, R, S, n, color, size) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = color(R); const s = size * (0.4 + R());
    ctx.fillRect(R() * S, R() * S, s, s);
  }
}

function water(ctx, R, S, deep, light) {
  ctx.fillStyle = deep; ctx.fillRect(0, 0, S, S);
  blotches(ctx, R, S, 30, [light.replace('1)', '0.25)'), 'rgba(10,30,50,0.25)'], 40, 140);
  ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const x = R() * S, y = R() * S, l = 8 + R() * 26;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + R() * 0.15})`; ctx.lineWidth = 0.8 + R();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l / 2, y - 3 - R() * 3, x + l, y); ctx.stroke();
  }
}

/** Полоса реки через поле: путь в ctx, обведённый берегом. */
function riverBand(ctx, R, S) {
  const a = R() * Math.PI, w = S * 0.22, cx = S / 2, cy = S / 2, dx = Math.cos(a), dy = Math.sin(a);
  ctx.beginPath();
  for (let t = -S; t <= S; t += 16) { const off = Math.sin(t / 90) * 18; const px = cx + dx * t - dy * (off - w / 2), py = cy + dy * t + dx * (off - w / 2); t === -S ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
  for (let t = S; t >= -S; t -= 16) { const off = Math.sin(t / 90) * 18; ctx.lineTo(cx + dx * t - dy * (off + w / 2), cy + dy * t + dx * (off + w / 2)); }
  ctx.closePath(); ctx.strokeStyle = hsl(35, 25, 40); ctx.lineWidth = 10; ctx.stroke();
}

// ---------- рисованные текстуры (textures/*.webp) ----------
// Квадратные области вырезаются из прямоугольной текстуры со сдвигом по координатам клетки,
// чтобы соседние клетки одного типа не выглядели одинаково; гекс вырезает CSS (.field-img).
// Скрэб, солончак и дюны лежат в textures/ про запас: на карте этих типов пока нет.
export const TEXTURES = ['plain', 'meadow', 'steppe', 'forest', 'marsh', 'sand', 'rock', 'sea', 'lake', 'scrub', 'saltmarsh', 'dunes'];
const RIVER_WATER = 'sea'; // вода реки — текстура моря
const texCache = new Map();

function loadTexture(key) {
  if (!TEXTURES.includes(key)) return Promise.resolve(null);
  if (!texCache.has(key)) {
    texCache.set(key, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { texCache.delete(key); resolve(null); };
      img.src = `/textures/${key}.webp`;
    }));
  }
  return texCache.get(key);
}

/** Квадрат из текстуры на всё поле S×S; сторона — 85 % короткой стороны картинки. */
function cropTexture(ctx, img, x, y, salt, S) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const side = Math.min(w, h) * 0.85;
  const ox = hash01(x, y, salt) * (w - side), oy = hash01(x, y, salt + 1) * (h - side);
  ctx.drawImage(img, ox, oy, side, side, 0, 0, S, S);
}

const PAINT = {
  plain(ctx, R, S) { // вариация луга: суше, трава ниже, цветов мало
    ctx.fillStyle = hsl(68, 28, 36); ctx.fillRect(0, 0, S, S);
    blotches(ctx, R, S, 26, [hsl(48, 32, 52, 0.32), hsl(85, 30, 34, 0.35), hsl(40, 22, 30, 0.3)], 30, 120);
    blades(ctx, R, S, 7000, 72, 34, 46, 6, 0.25);
    dots(ctx, R, S, 25, (r) => (r() < 0.5 ? hsl(55, 70, 75) : '#f4f1ea'), 1.8);
  },
  meadow(ctx, R, S) {
    ctx.fillStyle = hsl(85, 32, 30); ctx.fillRect(0, 0, S, S);
    blotches(ctx, R, S, 26, [hsl(45, 35, 55, 0.35), hsl(95, 40, 38, 0.4), hsl(70, 30, 25, 0.35)], 30, 110);
    blades(ctx, R, S, 9000, 88, 42, 40, 9, 0.12);
    dots(ctx, R, S, 90, (r) => (r() < 0.5 ? hsl(55, 80, 75) : '#f4f1ea'), 2.2);
  },
  steppe(ctx, R, S) {
    ctx.fillStyle = hsl(44, 30, 46); ctx.fillRect(0, 0, S, S);
    blotches(ctx, R, S, 26, [hsl(35, 25, 38, 0.4), hsl(55, 30, 58, 0.35), hsl(80, 20, 40, 0.3)], 30, 120);
    blades(ctx, R, S, 7000, 48, 35, 58, 10, 0.5);
    dots(ctx, R, S, 300, (r) => hsl(30, 20, 30 + r() * 20, 0.6), 2);
  },
  forest(ctx, R, S) {
    ctx.fillStyle = hsl(28, 28, 20); ctx.fillRect(0, 0, S, S);
    blotches(ctx, R, S, 30, [hsl(95, 35, 25, 0.5), hsl(25, 40, 30, 0.4), hsl(20, 20, 12, 0.5)], 25, 90);
    for (let i = 0; i < 2600; i++) {
      const x = R() * S, y = R() * S, r = 2 + R() * 4;
      ctx.fillStyle = R() < 0.6 ? hsl(20 + R() * 25, 45 + R() * 25, 22 + R() * 22, 0.85) : hsl(80 + R() * 30, 30, 22 + R() * 12, 0.8);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, R() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,25,12,0.6)'; ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const x = R() * S, y = R() * S, a = R() * Math.PI; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); ctx.stroke(); }
  },
  marsh(ctx, R, S) {
    ctx.fillStyle = hsl(80, 25, 24); ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 22; i++) {
      const x = R() * S, y = R() * S, rx = 15 + R() * 45, ry = rx * (0.4 + R() * 0.5);
      ctx.fillStyle = hsl(190, 25, 18, 0.9); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, R() * Math.PI, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(200,220,220,0.12)'; ctx.lineWidth = 1; ctx.stroke();
    }
    blades(ctx, R, S, 6000, 75, 30, 35, 12, 0.2);
  },
  sand(ctx, R, S) {
    ctx.fillStyle = hsl(42, 45, 68); ctx.fillRect(0, 0, S, S);
    blotches(ctx, R, S, 20, [hsl(38, 45, 58, 0.35), hsl(45, 50, 78, 0.35)], 40, 130);
    ctx.lineWidth = 1.3;
    for (let k = 0; k < 70; k++) {
      const y0 = R() * S, amp = 2 + R() * 3, ph = R() * 6;
      ctx.strokeStyle = `rgba(120,90,50,${0.12 + R() * 0.12})`; ctx.beginPath();
      for (let x = 0; x <= S; x += 8) { const y = y0 + Math.sin(x / 22 + ph) * amp; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    dots(ctx, R, S, 2500, (r) => hsl(35, 30, 45 + r() * 40, 0.5), 1.4);
  },
  rock(ctx, R, S) {
    ctx.fillStyle = hsl(30, 6, 42); ctx.fillRect(0, 0, S, S);
    blotches(ctx, R, S, 24, [hsl(30, 8, 30, 0.45), hsl(30, 5, 60, 0.35)], 30, 100);
    for (let i = 0; i < 160; i++) {
      const x = R() * S, y = R() * S, r = 4 + R() * 16, n = 5 + Math.floor(R() * 4);
      ctx.beginPath();
      for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, rr = r * (0.7 + R() * 0.4); j ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + rr, y); }
      ctx.closePath(); ctx.fillStyle = hsl(30, 4 + R() * 6, 38 + R() * 25); ctx.fill();
      ctx.strokeStyle = 'rgba(20,20,20,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    }
    blades(ctx, R, S, 600, 85, 25, 35, 6, 0.4);
  },
  sea(ctx, R, S) { water(ctx, R, S, hsl(203, 45, 30), hsl(195, 50, 55)); },
  lake(ctx, R, S) { water(ctx, R, S, hsl(190, 40, 30), hsl(180, 40, 55)); },
  river(ctx, R, S, bank = 'plain') {
    (PAINT[bank] && bank !== 'river' ? PAINT[bank] : PAINT.plain)(ctx, R, S);
    ctx.save(); riverBand(ctx, R, S); ctx.clip();
    water(ctx, R, S, hsl(195, 40, 32), hsl(185, 40, 58)); ctx.restore();
  },
};

/**
 * Поле клетки в canvas size×size: рисованная текстура типа поверхности, а если её нет
 * или она не загрузилась — процедурный рисунок. Река — вода (текстура моря) полосой по берегу.
 */
export async function paintField(terrain, x, y, size = 640, bank = 'plain') {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const R = rng(Math.floor(hash01(x, y, 99) * 4294967296));
  const shore = bank && bank !== 'river' && TEXTURES.includes(bank) ? bank : 'plain';
  const [img, water] = await Promise.all([
    loadTexture(terrain === 'river' ? shore : terrain),
    terrain === 'river' ? loadTexture(RIVER_WATER) : null,
  ]);
  if (img && (terrain !== 'river' || water)) {
    cropTexture(ctx, img, x, y, 11, size);
    if (terrain === 'river') {
      ctx.save(); ctx.scale(size / 512, size / 512); riverBand(ctx, R, 512); ctx.restore();
      ctx.save(); ctx.clip(); cropTexture(ctx, water, x, y, 21, size); ctx.restore();
    }
    return c;
  }
  ctx.save(); ctx.scale(size / 512, size / 512);
  (PAINT[terrain] || PAINT.plain)(ctx, R, 512, bank);
  ctx.restore();
  // мягкий свет сверху-слева
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, 'rgba(255,240,200,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return c;
}
