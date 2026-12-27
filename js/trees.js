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
import { TOP, SPREAD } from './treebase.js';

const L = (en, uk, ru) => ({ en, uk, ru });

export const TREES = {
  oak: {
    name: L('Oak', 'Дуб', 'Дуб'),
    text: L('A long-lived broadleaf tree with a broad crown and deeply lobed leaves. Its hard, heavy wood is prized for building and barrels, and its acorns feed pigs and game.',
      'Довговічне листяне дерево з широкою кроною та глибоко лопатевим листям. Його тверду й важку деревину цінують для будівництва та бочок, а жолуді годують свиней і дичину.',
      'Долговечное лиственное дерево с широкой кроной и глубоко лопастными листьями. Его твёрдую тяжёлую древесину ценят для строительства и бочек, а жёлуди кормят свиней и дичь.'),
    tmin: -35, tmax: 38, surfaces: ['plain', 'meadow'], north: -1,
  },
  birch: {
    name: L('Birch', 'Береза', 'Берёза'),
    text: L('A fast-growing, short-lived tree with white bark and small light leaves, one of the first to settle open ground. Its wood burns well, and its bark gives tar and serves for small vessels.',
      'Швидкоросле недовговічне дерево з білою корою та дрібним світлим листям, одне з перших заселяє відкриту землю. Його деревина добре горить, а з кори роблять дьоготь і невеликий посуд.',
      'Быстрорастущее недолговечное дерево с белой корой и мелкими светлыми листьями, одним из первых заселяет открытую землю. Его древесина хорошо горит, а из коры делают дёготь и небольшую посуду.'),
    tmin: -45, tmax: 30, surfaces: ['plain', 'meadow'], north: 0.6,
  },
  pine: {
    name: L('Pine', 'Сосна', 'Сосна'),
    text: L('A hardy conifer with long needles and orange bark high on the trunk. Its straight, resinous trunks give masts, beams and pitch.',
      'Витривале хвойне дерево з довгою хвоєю та помаранчевою корою вгорі стовбура. Його прямі смолисті стовбури дають щогли, балки та смолу.',
      'Выносливое хвойное дерево с длинной хвоей и оранжевой корой в верхней части ствола. Его прямые смолистые стволы дают мачты, балки и смолу.'),
    tmin: -50, tmax: 38, surfaces: ['plain', 'meadow'], north: 1,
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
/** Группы деревьев атласа (4 столбца: 1–4 дерева × 7 строк стадий), вырезанные целиком: tools/trees_sprites.py. */
export const groupUrl = (k) => `/textures/trees/${k}_groups.webp`;
/** Ширина ячейки группы к её высоте (tools/trees_sprites.py: GW / CELL). */
export const GROUP_ASPECT = 340 / 280;
/** Высота гекса (от вершины до вершины), инь: гекс вершиной на север, ширина 1 (js/coords.js). */
export const HEX_H = 2 / Math.sqrt(3);
/**
 * Высота ячейки группы на карте, инь, до разброса +0…25 %: самое высокое дерево атласа (TOP, доля ячейки)
 * выходит в 2/3…5/6 высоты гекса. Автор: «не вище ніж 1–1.25 висоти гекса» (27.12.2026), а увидев это на
 * сайте — «все ще вище чим потрібно, треба текстуру зменшити десь в півтора рази» (27.12.2026).
 * Где в ячейке основание стволов — GROUP_BASE (доля сверху).
 */
export const TREE_SCALE = 1 / 1.5;
export const GROUP_SIZE = (HEX_H / TOP) * TREE_SCALE, GROUP_GROW = 0.25, GROUP_BASE = 0.97;
export const stageUrl = (k, stage) => `/field-photos/trees/${k}_${stage}.webp`;
/** Фото для большого гекса клетки: лес породы в этом возрасте. */
export const fieldTreeUrl = (k, stage) => `/field-photos/trees/${k}_hex_${stage}.webp`;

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
 * Как нарисовать деревья клетки: одна картинка атласа — группа из 1–4 деревьев одного возраста (автор:
 * «в одном гексе растут деревья одного возраста… текстуры 1, 2, 3, 4 дерева», 23.12.2026), разного размера
 * и иногда зеркальная, чтобы соседние гексы не повторялись. Стоит группа не в середине гекса, а в случайном
 * месте всего гекса (автор, 27.12.2026), но так, что стволы остаются внутри гекса; кроны могут заходить на
 * соседей. Место постоянное для клетки — у всех игроков и после перезагрузки одно и то же.
 * dx, dy — основание группы от центра гекса в инях (dy — к северу); size — высота ячейки, инь;
 * col — столбец атласа (число деревьев − 1); base — где в ячейке основание стволов.
 */
export function treeSprites(x, y, t) {
  const size = GROUP_SIZE * (1 + GROUP_GROW * rnd(x, y, 12)), col = t.count - 1;
  const [dx, dy] = treeSpot(x, y, t.species, t.stage, col, size);
  return [{ dx, dy, size, flip: rnd(x, y, 13) < 0.5, stage: t.stage, col, base: GROUP_BASE }];
}

/** Отступ стволов от края гекса, инь. */
export const SPOT_MARGIN = 0.04;
/**
 * Сколько стволов группы держать в гексе, инь: в стороны и к северу. У широкой группы (3–4 взрослых
 * дерева) крайние стволы могут выйти за край — иначе для неё в гексе нет места, кроме середины, а автор
 * увидел на сайте группы в центре: «вона досі стоїть в центрі гексу» (27.12.2026). Задние стволы к северу
 * не учитываются (0): тогда группы одинаково часто стоят внизу, вверху, по бокам и в середине гекса
 * (автор: «їх можна вниз гекса, по боках, в центрі. Щоб воно було неоднаково», 27.12.2026).
 */
export const FOOT_MAX = [0.15, 0];
/** Номера случайных чисел клетки для места группы: x и y (по y сортирует js/terrain/gltrees.js). */
export const SPOT_SEED = [14, 15];
const SQ3 = Math.sqrt(3);
/** Разброс стволов группы (w — в стороны, d — задние к северу), доли ячейки; порода без замера — посередине. */
export function groupFoot(species, stage, col) {
  const a = SPREAD[species], i = ((stage - 1) * 4 + col) * 2;
  return a ? [a[i], a[i + 1]] : [0.5, 0];
}
/**
 * Где в гексе основание группы: точка, равномерно случайная по той части гекса, где стволы группы
 * (прямоугольник ±w в стороны и d к северу от основания, не больше FOOT_MAX) помещаются в гекс с
 * отступом SPOT_MARGIN.
 * Та часть — гекс, суженный на ширину стволов: середина постоянной ширины и скосы к верхней и нижней
 * вершинам. Шейдер деревьев (js/terrain/gltrees.js) считает то же самое.
 */
export function treeSpot(x, y, species, stage, col, size) {
  const [fw, fd] = groupFoot(species, stage, col);
  const a = 0.5 - SPOT_MARGIN, R = (2 * a) / SQ3;                   // гекс с отступом: полуширина, до вершины
  const w = Math.min(fw * size, FOOT_MAX[0]), d = Math.min(fd * size, FOOT_MAX[1]);
  const A = a - w, h = (R - d) / 2, L = A / SQ3;                       // полуширина, полвысоты середины, скос
  const s = rnd(x, y, SPOT_SEED[1]), u = Math.abs(2 * s - 1), r = u * A * (h + L / 2);
  const t = r <= A * h ? r / A : h + L * (1 - Math.sqrt(Math.max(0, 1 - (2 * (r - A * h)) / (A * L))));
  const g = t <= h ? A : A * Math.max(0, 1 - (t - h) / L);
  return [(2 * rnd(x, y, SPOT_SEED[0]) - 1) * g, -d / 2 + (s < 0.5 ? -t : t)];
}

/** Случайное число 0…1 клетки; то же считает шейдер деревьев (js/terrain/gltrees.js). */
export function rnd(x, y, s) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// основание ствола — на 0,97 высоты ячейки (tools/trees_sprites.py, BASE)
/** Высота дерева стадии, доля ячейки (tools/trees_sprites.py: HEIGHT × TOP) — для тени на земле. */
export const STAGE_H = [0.07, 0.2, 0.45, 0.72, 0.87, 1, 0.8].map((v) => v * 0.94);

/** Загруженный слой (или null): для карты на дальних приближениях. */
export const treeLayer = () => layer;

/** Для тестов: подставить готовый слой. */
export function setTreeLayer(l) { layer = l; }

/**
 * Деревья на клетке или null. surface — тип поверхности клетки; water — вода клетки (если есть);
 * shore — побережье/берег: там деревьев нет.
 * Ответ: { species, stage (1–7), count (1–4) }.
 */
export function treeAt(x, y, surface, water = null, shore = null) {
  if (!layer || !surface || water || shore || x < 0 || y < 0 || x >= layer.w || y >= layer.h) return null;
  const i = y * layer.w + x, s = layer.sp[i];
  if (!s) return null;
  const species = layer.species[s - 1];
  if (!TREES[species]) return null;
  const c = layer.sc[i];
  return { species, stage: (c >> 2) + 1, count: (c & 3) + 1 };
}
