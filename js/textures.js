// Рисованные текстуры поверхности (textures/*.webp, прислал автор игры). Полное разрешение
// 1026×1533; края сведены так, что плитки стыкуются без швов (tools/seamless.py).
// Используются на общей карте (js/mapview.js) и на мини-карте страницы клетки (js/cell.js).
// Скрэб, солончак и дюны лежат про запас: на карте этих типов пока нет.
// plain_alt — равнина из первого набора автора: на общей карте (WebGL) смешивается пятнами с plain.
export const TEXTURES = ['plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'sea', 'lake', 'scrub', 'saltmarsh', 'dunes', 'plain_alt'];
// Горы по породам и мраморный карьер (2026-12-21): своих рисунков автора у них пока нет, поэтому
// они временно показываются текстурой скал. Когда автор пришлёт рисунок породы, файл кладётся
// в textures/<порода>.webp, а строка породы убирается отсюда.
export const PENDING = { granite: 'rock', basalt: 'rock', limestone: 'rock', sandstone: 'rock', marble: 'rock' };
TEXTURES.push('granite', 'basalt', 'limestone', 'sandstone', 'marble');
const fileOf = (key) => PENDING[key] || key;
export const textureUrl = (key) => `/textures/${fileOf(key)}.webp`;
/** Тип клетки → текстура: река на карте и мини-карте — вода моря. */
// река — узором моря; сухое русло — песка. Побережье и берег своих текстур не имеют —
// мини-карта берёт текстуру их поверхности (js/cell.js).
const ALIAS = { river: 'sea', drybed: 'sand' };
export const textureOf = (terrain) => ALIAS[terrain] || (TEXTURES.includes(terrain) ? terrain : null);

const cache = new Map();

/** Загружает текстуру; при ошибке — null (тогда рисуется прежний сплошной цвет). */
export function loadTexture(key) {
  if (!TEXTURES.includes(key)) return Promise.resolve(null);
  const file = fileOf(key); // одна картинка — один объект: ландшафт не грузит её в память дважды
  if (!cache.has(file)) {
    cache.set(file, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { cache.delete(file); resolve(null); };
      img.src = textureUrl(file);
    }));
  }
  return cache.get(file);
}
