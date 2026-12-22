// Рисованные текстуры поверхности (textures/*.webp, прислал автор игры). Полное разрешение
// 1026×1533; края сведены так, что плитки стыкуются без швов (tools/seamless.py).
// Используются на общей карте (js/mapview.js) и на мини-карте страницы клетки (js/cell.js).
// Скрэб, солончак и дюны лежат про запас: на карте этих типов пока нет.
// plain_alt — равнина из первого набора автора: на общей карте (WebGL) смешивается пятнами с plain.
export const TEXTURES = ['plain', 'meadow', 'steppe', 'marsh', 'sand', 'rock', 'sea', 'lake', 'scrub', 'saltmarsh', 'dunes', 'plain_alt'];
// Горы по породам и мраморный карьер: рисунки автора (21.12.2026), глина — 22.12.2026. На мини-карте у них свои,
// более крупные и простые рисунки (textures/mini/), на общей карте — textures/<порода>.webp.
TEXTURES.push('granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay');
const MINI = new Set(['granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay']);
// Руды (рисунки автора 22.12.2026, обработаны tools/ore_overlay.py): прозрачные, кроме самой руды —
// ложатся поверх поверхности в зоне месторождения. Ключ ore_<руда>, файл textures/ore/<руда>.webp.
export const ORE_TEXTURES = ['iron', 'copper', 'tin', 'lead', 'silver', 'gold'].map((k) => `ore_${k}`);
TEXTURES.push(...ORE_TEXTURES);
for (const k of ORE_TEXTURES) MINI.add(k);
export const ORE_ALPHA = 0.85; // сила рисунка руды на карте и мини-карте (1 — как на картинке автора)
// Тип без своего рисунка временно берёт чужой. Сейчас таких нет: глина получила рисунки автора 22.12.2026.
export const PENDING = {};
const fileOf = (key) => PENDING[key] || key.replace(/^ore_/, 'ore/');
export const textureUrl = (key) => `/textures/${fileOf(key)}.webp`;
/** Рисунок для мини-карты страницы клетки: свой, если есть, иначе тот же, что на общей карте. */
export const miniTextureUrl = (key) => (!MINI.has(key) ? textureUrl(key) : key.startsWith('ore_') ? `/textures/ore/mini/${key.slice(4)}.webp` : `/textures/mini/${key}.webp`);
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
