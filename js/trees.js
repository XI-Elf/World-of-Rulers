// Деревья: отдельные объекты поверх поверхности (лес — не тип поверхности; ТЗ автора, 22.12.2026).
// Породы, у которых уже есть картинки (пробные: дуб, берёза, сосна). Остальные 20 пород добавятся,
// когда автор пришлёт картинки: строка в TREES + файлы через tools/trees_build.py.
//
// Где растут деревья (правило на пробу, без данных о посадках игроков):
//  1. Только суша без воды и без побережья/берега, на поверхностях, которые порода принимает по
//     энциклопедии Lands of Lords (у всех трёх пробных: равнина, луг, глина).
//  2. Климат: годовой ход температуры из той же модели, что погода клетки (js/cellinfo.js, ±4 °C на
//     погоду), должен помещаться в диапазон породы. Сейчас весь материк мягкий, поэтому эта проверка
//     ни одну из трёх пород не исключает — она для будущих пород.
//  3. Лес — пятнами: плавный шум по координатам (пятна в десятки клеток), лесом покрыта примерно
//     четверть подходящей суши. Порода пятна — по второму, более крупному шуму; к северу больше
//     берёзы и сосны, к югу — дуба.
//  4. Густота (1–4 дерева) растёт к середине пятна; стадия — устойчивый случай по клетке:
//     больше всего зрелых и высоких, меньше ростков, вековых и мёртвых.
// Всё детерминировано от координат: карта, мини-карта и страница клетки показывают одно и то же.
import { getLang } from './i18n.js';

const L = (en, uk, ru) => ({ en, uk, ru });

export const TREES = {
  oak: {
    name: L('Oak', 'Дуб', 'Дуб'),
    text: L('A long-lived broadleaf tree with a broad crown and deeply lobed leaves. Its hard, heavy wood is prized for building and barrels, and its acorns feed pigs and game.',
      'Довговічне листяне дерево з широкою кроною та глибоко лопатевим листям. Його тверду й важку деревину цінують для будівництва та бочок, а жолуді годують свиней і дичину.',
      'Долговечное лиственное дерево с широкой кроной и глубоко лопастными листьями. Его твёрдую тяжёлую древесину ценят для строительства и бочек, а жёлуди кормят свиней и дичь.'),
    tmin: -35, tmax: 38, surfaces: ['plain', 'meadow', 'clay'], north: -1,
  },
  birch: {
    name: L('Birch', 'Береза', 'Берёза'),
    text: L('A fast-growing, short-lived tree with white bark and small light leaves, one of the first to settle open ground. Its wood burns well, and its bark gives tar and serves for small vessels.',
      'Швидкоросле недовговічне дерево з білою корою та дрібним світлим листям, одне з перших заселяє відкриту землю. Його деревина добре горить, а з кори роблять дьоготь і невеликий посуд.',
      'Быстрорастущее недолговечное дерево с белой корой и мелкими светлыми листьями, одним из первых заселяет открытую землю. Его древесина хорошо горит, а из коры делают дёготь и небольшую посуду.'),
    tmin: -45, tmax: 30, surfaces: ['plain', 'meadow', 'clay'], north: 0.6,
  },
  pine: {
    name: L('Pine', 'Сосна', 'Сосна'),
    text: L('A hardy conifer with long needles and orange bark high on the trunk. Its straight, resinous trunks give masts, beams and pitch.',
      'Витривале хвойне дерево з довгою хвоєю та помаранчевою корою вгорі стовбура. Його прямі смолисті стовбури дають щогли, балки та смолу.',
      'Выносливое хвойное дерево с длинной хвоей и оранжевой корой в верхней части ствола. Его прямые смолистые стволы дают мачты, балки и смолу.'),
    tmin: -50, tmax: 38, surfaces: ['plain', 'meadow', 'clay'], north: 1,
  },
};
export const TREE_KEYS = Object.keys(TREES);

// 6 стадий роста по ТЗ + мёртвое дерево (автор, 22.12.2026). Строка атласа = номер стадии.
export const STAGES = [
  L('Seedlings', 'Паростки', 'Ростки'),
  L('Young', 'Молоді', 'Молодые'),
  L('Medium', 'Середні', 'Средние'),
  L('Mature', 'Зрілі', 'Зрелые'),
  L('Tall', 'Високі', 'Высокие'),
  L('Ancient', 'Стародавні', 'Древние'),
  L('Dead', 'Мертві', 'Мёртвые'),
];
export const tr = (o) => o[getLang()] || o.en;

export const atlasUrl = (k) => `/textures/trees/${k}.webp`;
export const stageUrl = (k, stage) => `/field-photos/trees/${k}_${stage}.webp`;
export const forestUrl = (k) => `/field-photos/trees/${k}_forest.webp`;
/** Фото леса вместо фото поверхности: для зрелых, высоких и древних деревьев. */
export const FOREST_PHOTO_STAGES = new Set([4, 5, 6]);

function h32(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
/** Плавный шум 0..1 на решётке с шагом step (инь). */
function noise(X, Y, step, seed) {
  const gx = X / step, gy = Y / step, ix = Math.floor(gx), iy = Math.floor(gy), fx = fade(gx - ix), fy = fade(gy - iy);
  const a = h32(ix, iy, seed), b = h32(ix + 1, iy, seed), c = h32(ix, iy + 1, seed), d = h32(ix + 1, iy + 1, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

const ROW_H = Math.sqrt(3) / 2;
const MAP_NORTH = 2066; // инь, высота материка (как в js/cellinfo.js weather)
const FOREST_AT = 0.6;  // порог шума: выше — лес
// доли стадий (ростки … мёртвые)
const STAGE_W = [0.05, 0.1, 0.16, 0.28, 0.21, 0.1, 0.1];

/** Диапазон температур клетки за год по модели погоды (js/cellinfo.js): зима … лето, ±4 °C погоды. */
export function climateRange(Y) {
  const north = Math.max(0, Math.min(1, Y / MAP_NORTH));
  return [11 - 11 - 3 * north - 4, 11 + 11 - 3 * north + 4];
}

/**
 * Деревья на клетке или null. surface — тип поверхности клетки; water — вода клетки (если есть);
 * shore — 'coast'/'bank' (на побережье и береге пробные породы не растут).
 * Ответ: { species, stage (1–7), count (1–4) }.
 */
export function treeAt(x, y, surface, water = null, shore = null) {
  if (!surface || water || shore) return null;
  const X = x + 0.5 * (y & 1), Y = y * ROW_H;
  const n = 0.7 * noise(X, Y, 38, 11) + 0.3 * noise(X, Y, 11, 12);
  if (n < FOREST_AT) return null;
  const north = Math.max(0, Math.min(1, Y / MAP_NORTH));
  const [tlo, thi] = climateRange(Y);
  const pick = noise(X, Y, 140, 13);
  let best = null, bestScore = -Infinity;
  for (const k of TREE_KEYS) {
    const sp = TREES[k];
    if (!sp.surfaces.includes(surface) || tlo < sp.tmin || thi > sp.tmax) continue;
    // каждой породе — свой шум (пятна разных пород), плюс тяга к северу или югу
    const score = noise(X, Y, 140, 20 + k.length * 7 + k.charCodeAt(0)) + 0.25 * sp.north * (north - 0.5) + 0.05 * pick;
    if (score > bestScore) { bestScore = score; best = k; }
  }
  if (!best) return null;
  const count = Math.min(4, 1 + Math.floor((n - FOREST_AT) / 0.035));
  let r = h32(x, y, 14), stage = 1;
  for (let i = 0; i < STAGE_W.length; i++) { if (r < STAGE_W[i]) { stage = i + 1; break; } r -= STAGE_W[i]; stage = i + 1; }
  // на краю пятна чаще молодые деревья
  if (count === 1 && stage >= 4 && h32(x, y, 15) < 0.25) stage = 2;
  return { species: best, stage, count };
}

