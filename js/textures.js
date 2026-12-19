// Рисованные текстуры поверхности (textures/*.webp, прислал автор игры).
// Используются на общей карте (js/mapview.js) и на мини-карте страницы клетки (js/cell.js).
// Скрэб, солончак и дюны лежат про запас: на карте этих типов пока нет.
export const TEXTURES = ['plain', 'meadow', 'steppe', 'forest', 'marsh', 'sand', 'rock', 'sea', 'lake', 'scrub', 'saltmarsh', 'dunes'];
export const textureUrl = (key) => `/textures/${key}.webp`;
/** Тип клетки → текстура: река на карте и мини-карте — вода моря. */
export const textureOf = (terrain) => (terrain === 'river' ? 'sea' : TEXTURES.includes(terrain) ? terrain : null);

const cache = new Map();

/** Загружает текстуру; при ошибке — null (тогда рисуется прежний сплошной цвет). */
export function loadTexture(key) {
  if (!TEXTURES.includes(key)) return Promise.resolve(null);
  if (!cache.has(key)) {
    cache.set(key, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { cache.delete(key); resolve(null); };
      img.src = textureUrl(key);
    }));
  }
  return cache.get(key);
}

/**
 * Бесшовная плитка для заливки узором: текстура, уменьшенная до width пикселей по ширине,
 * и её зеркальные копии 2×2 — края плиток совпадают, швов нет.
 */
export async function mirroredTile(key, width = 320) {
  const img = await loadTexture(key);
  if (!img) return null;
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const w = width, h = Math.round((width * ih) / iw);
  const c = document.createElement('canvas');
  c.width = 2 * w; c.height = 2 * h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    ctx.setTransform(sx, 0, 0, sy, sx < 0 ? 2 * w : 0, sy < 0 ? 2 * h : 0);
    ctx.drawImage(img, 0, 0, w, h);
  }
  return c;
}
