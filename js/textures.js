// Рисованные текстуры поверхности (textures/*.webp, прислал автор игры). Полное разрешение
// 1026×1533; края сведены так, что плитки стыкуются без швов (tools/seamless.py).
// Используются на общей карте (js/mapview.js) и на мини-карте страницы клетки (js/cell.js).
// Скрэб, солончак и дюны лежат про запас: на карте этих типов пока нет.
// plain_alt — равнина из первого набора автора: на общей карте (WebGL) смешивается пятнами с plain.
export const TEXTURES = ['plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'sea', 'lake', 'scrub', 'saltmarsh', 'dunes', 'plain_alt'];
export const textureUrl = (key) => `/textures/${key}.webp`;
/** Тип клетки → текстура: река на карте и мини-карте — вода моря. */
// река — узором моря; сухое русло — песка. Побережье и берег своих текстур не имеют —
// мини-карта берёт текстуру их поверхности (js/cell.js).
const ALIAS = { river: 'sea', drybed: 'sand' };
export const textureOf = (terrain) => ALIAS[terrain] || (TEXTURES.includes(terrain) ? terrain : null);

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
