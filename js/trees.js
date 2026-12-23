// Деревья: отдельные объекты поверх поверхности (лес — не тип поверхности; ТЗ автора, 22.12.2026).
// Породы, у которых уже есть картинки (пробные: дуб, берёза, сосна). Остальные 20 пород добавятся,
// когда автор пришлёт картинки: строка в TREES + файлы через tools/trees_build.py и tools/trees_sprites.py, затем
// node tools/trees_place.mjs — он заново раскладывает леса с новыми породами.
//
// Где растут деревья — заранее рассчитанный слой data/trees.bin.gz (tools/trees_place.mjs, правило и
// источники цифр — в начале того файла): леса покрывают 35 % суши (как в Европе), лежат массивами по
// равнинам, на песках — боры, по рекам — пойменные леса, на болотах и скалах — редкие, в степи — только
// у рек, на лугах леса нет. В каждом месте — порода только из своего лесного сообщества (кто с кем
// растёт в природе), стадии — по выделам одного возраста, у опушки реже и моложе.
// Карта, мини-карта и страница клетки читают один и тот же слой.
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
/** Одиночные деревья по стадиям (1 столбец × 7 строк), вырезанные из атласа целиком: tools/trees_sprites.py. */
export const spriteUrl = (k) => `/textures/trees/${k}_single.webp`;
export const stageUrl = (k, stage) => `/field-photos/trees/${k}_${stage}.webp`;
export const forestUrl = (k) => `/field-photos/trees/${k}_forest.webp`;
/** Фото леса вместо фото поверхности: для зрелых, высоких и древних деревьев. */
export const FOREST_PHOTO_STAGES = new Set([4, 5, 6]);

// ---------- слой лесов (data/trees.json + data/trees.bin.gz) ----------
let layer = null, loading = null;

/** Загружает слой деревьев (один раз). Пока он не загружен, treeAt возвращает null. */
export function loadTrees(base = '') {
  if (!loading) {
    loading = (async () => {
      const meta = await fetch(`${base}/data/trees.json`).then((r) => { if (!r.ok) throw new Error(`trees.json: ${r.status}`); return r.json(); });
      const buf = await fetch(`${base}/data/${meta.file}`).then((r) => { if (!r.ok) throw new Error(`trees: ${r.status}`); return r.arrayBuffer(); });
      layer = await decodeTrees(meta, new Uint8Array(buf));
      return layer;
    })().catch((e) => { console.warn('Слой деревьев не загрузился:', e); loading = null; return null; });
  }
  return loading;
}

/** Распаковка слоя: gzip (или уже распакованные сервером байты), затем ряды из XOR с рядом ниже. */
export async function decodeTrees(meta, bytes) {
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'function') {
      const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(s).arrayBuffer());
    } else {
      const { gunzipSync } = await import('node:zlib');
      bytes = new Uint8Array(gunzipSync(bytes));
    }
  }
  const { w, h } = meta, N = w * h;
  if (bytes.length !== 2 * N) throw new Error(`trees: ${bytes.length} байт вместо ${2 * N}`);
  for (const off of [0, N]) for (let i = off + w, end = off + N; i < end; i++) bytes[i] ^= bytes[i - w];
  return { w, h, species: meta.species, sp: bytes.subarray(0, N), sc: bytes.subarray(N) };
}
/**
 * Как нарисовать деревья клетки: отдельные деревья (spriteUrl — одно дерево на стадию) в случайных, но
 * постоянных местах внутри гекса, разного размера и зеркально — без рядов и сетки, кроны внахлёст,
 * как на карте Lands of Lords (образец автора, 23.12.2026). dx, dy — от центра гекса в инях (dy — к северу),
 * size — сторона ячейки атласа, инь; base — доля высоты ячейки, где стоит основание ствола.
 */
export function treeSprites(x, y, t) {
  const n = t.count, out = [], a0 = rnd(x, y, 1) * 6.2832;
  for (let k = 0; k < n; k++) {
    const r1 = rnd(x, y, 10 + k), r2 = rnd(x, y, 20 + k), r3 = rnd(x, y, 30 + k);
    const ang = a0 + (k / n) * 6.2832 + (r1 - 0.5) * 1.2;
    const rad = n === 1 ? 0.18 * r2 : 0.2 + 0.22 * r2;
    out.push({
      dx: Math.cos(ang) * rad, dy: Math.sin(ang) * rad * 0.8,
      size: (n === 1 ? 1.6 : 1.75) * (0.85 + 0.3 * r3), // крупнее гекса: кроны внахлёст (автор, 23.12.2026)
      flip: rnd(x, y, 40 + k) < 0.5,
      stage: treeStage(t.stage, k, rnd(x, y, 50 + k), rnd(x, y, 60 + k)), base: 0.97,
    });
  }
  return out.sort((p, q) => q.dy - p.dy); // северные раньше: южные их заслоняют
}

/**
 * Стадия отдельного дерева клетки: деревья в клетке разновозрастные — около стадии клетки, но не все
 * одинаковые (автор: «надо вразнобой», 23.12.2026). Первое дерево — всегда стадии клетки (её и пишет
 * страница клетки). В клетке мёртвых — первое мёртвое, у остальных половина мёртвых, остальные — старые.
 */
function treeStage(stage, k, r, r2) {
  if (k === 0) return stage;
  if (stage === 7) return r < 0.5 ? 7 : r2 < 0.5 ? 5 : 6;
  const d = r < 0.1 ? -2 : r < 0.32 ? -1 : r < 0.72 ? 0 : r < 0.93 ? 1 : 2;
  return Math.max(1, Math.min(6, stage + d));
}

// основание ствола — на 0,97 высоты ячейки (tools/trees_sprites.py, BASE)
/** Высота дерева стадии, доля ячейки (tools/trees_sprites.py: HEIGHT × TOP) — для тени на земле. */
export const STAGE_H = [0.07, 0.2, 0.45, 0.72, 0.87, 1, 0.8].map((v) => v * 0.94);
function rnd(x, y, s) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Для тестов: подставить готовый слой. */
export function setTreeLayer(l) { layer = l; }

/**
 * Деревья на клетке или null. surface — тип поверхности клетки; water — вода клетки (если есть).
 * Ответ: { species, stage (1–7), count (1–4) }.
 */
export function treeAt(x, y, surface, water = null) {
  if (!layer || !surface || water || x < 0 || y < 0 || x >= layer.w || y >= layer.h) return null;
  const i = y * layer.w + x, s = layer.sp[i];
  if (!s) return null;
  const species = layer.species[s - 1];
  if (!TREES[species]) return null;
  const c = layer.sc[i];
  return { species, stage: (c >> 2) + 1, count: (c & 3) + 1 };
}
