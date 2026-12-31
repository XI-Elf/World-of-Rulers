// Деревья: отдельные объекты поверх поверхности (лес — не тип поверхности; ТЗ автора, 22.12.2026).
// Породы, у которых уже есть картинки (пробные: дуб, берёза, сосна). Остальные 20 пород добавятся,
// когда автор пришлёт картинки: строка в TREES + файлы через tools/trees_build.py и tools/trees_sprites.py, затем
// node tools/trees_place.mjs — он заново раскладывает леса с новыми породами.
//
// Где растут деревья — заранее рассчитанный слой data/trees.bin.gz (tools/trees_place.mjs, правило и
// источники цифр — в начале того файла): леса покрывают около 32 % суши (docs/forest.md), лежат массивами по
// равнинам, на песках — боры, по рекам — пойменные леса, на скалах — редкие, в степи и на
// болотах — рощами там, где леса не было совсем, на лугах — небольшая часть (около 13 % леса). В каждом месте — порода только из своего лесного сообщества (кто с кем
// растёт в природе), стадии — по выделам одного возраста, у опушки реже и моложе.
// Карта, мини-карта и страница клетки читают один и тот же слой.
import { getLang } from './i18n.js';
import { TOP, SPREAD } from './treebase.js';
import { hash01 } from './cellinfo.js';
import { inParts } from './breath.js';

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

// 6 стадий роста по ТЗ (22.12.2026); мёртвым дерево бывает на любой стадии (автор, 29.12.2026: «Оно должно быть
// мёртвым. На всех этапах»). Атлас — 12 строк: 1–6 живые стадии, 7–12 мёртвые деревья тех же стадий и размеров.
export const STAGES = [
  L('Seedlings', 'Паростки', 'Ростки'),
  L('Young', 'Молоді', 'Молодые'),
  L('Medium', 'Середні', 'Средние'),
  L('Mature', 'Зрілі', 'Зрелые'),
  L('Tall', 'Високі', 'Высокие'),
  L('Ancient', 'Стародавні', 'Древние'),
];
export const DEAD = L('Dead', 'Мертві', 'Мёртвые');
/** Стадий роста и строк атласа (живые, затем мёртвые). */
export const GROWTH = STAGES.length, ATLAS_ROWS = 2 * GROWTH;
/** Строка атласа (1–12) по стадии (1–6) и тому, мёртвое ли дерево. */
export const atlasRow = (stage, dead) => stage + (dead ? GROWTH : 0);
/**
 * Древесина с одного дерева по стадии (1–6), [наименьшее, наибольшее]; тип древесины — порода дерева (дубовая,
 * берёзовая, сосновая). Автор, 29.12.2026: «с молодого дерева можно собрать от 1 до 9 древесины соответствующего
 * типа, с древнего от 280 до 340», остальные стадии между ними с большим зазором; мёртвое — «столько же», сколько
 * живое той же стадии. Росток рубить нечего. Сбора древесины в игре пока нет: это только данные.
 */
export const WOOD = [[0, 0], [1, 9], [20, 35], [60, 90], [140, 200], [280, 340]];
/**
 * Пул прочности одного живого дерева по стадии (1–6). Автор, 29.12.2026: «у всех пропсов также есть уровень качества
 * и пул прочности; если у деревьев пул прочности падает до нуля, оно становится мёртвым», «у молодых дубов прочность
 * 180, у древних 360», остальные стадии между ними, «прочность зависит от реальной плотности дерева». Росток — половина
 * молодого (утверждено 29.12.2026). Другие породы: прочность дуба × плотность породы / плотность дуба (Engineering
 * ToolBox, Wood Species – Densities), округлено до 5. Здесь и породы, которых в игре ещё нет: строки для них готовы
 * к тому дню, когда появятся их картинки. Урона по прочности в игре пока нет: это только данные.
 */
export const STRENGTH = {
  beech: [95, 195, 245, 290, 340, 390],
  apple: [90, 180, 230, 275, 320, 365],
  oak: [90, 180, 225, 270, 315, 360],
  plum: [90, 175, 220, 265, 305, 350], apricot: [90, 175, 220, 265, 305, 350],
  ash: [85, 175, 215, 260, 300, 345],
  maple: [85, 165, 210, 250, 290, 335],
  pear: [80, 165, 205, 245, 285, 325], walnut: [80, 165, 205, 245, 285, 325],
  birch: [80, 155, 195, 235, 270, 310],
  cherry: [75, 155, 190, 230, 270, 305], hazel: [75, 155, 190, 230, 270, 305],
  linden: [70, 135, 170, 205, 240, 270], juniper: [70, 135, 170, 205, 240, 270], chestnut: [70, 135, 170, 205, 240, 270],
  alder: [65, 135, 165, 200, 235, 270],
  larch: [65, 130, 160, 195, 225, 260], cedar: [65, 130, 160, 195, 225, 260],
  pine: [60, 125, 155, 185, 215, 250],
  willow: [60, 120, 150, 180, 215, 245],
  fir: [55, 110, 135, 165, 190, 220],
  spruce: [50, 105, 130, 155, 185, 210],
  poplar: [50, 105, 130, 155, 180, 205],
};
/** Наибольшая прочность одного дерева породы на стадии (1–6). */
export const maxStrength = (species, stage) => STRENGTH[species][stage - 1];
/** Прочность одного дерева t ({ species, stage, dead }) в начале: у живого полная, мёртвое — то, чья прочность дошла до 0. */
export const strengthOf = (t) => (t.dead ? 0 : maxStrength(t.species, t.stage));
/** Древесина деревьев клетки t ({ species, stage, count }): тип и диапазон на все деревья клетки. */
/**
 * Сколько древесины даёт порода по сравнению с дубом: средний объём ствола одного дерева, автор выбрал этот способ
 * 29.12.2026 («1б»). Реальные таблицы хода роста, I класс бонитета, 100 лет, умеренное прореживание, Schober (1995)
 * в выписке Thünen (literatur.thuenen.de/digbib_extern/dn068245.pdf): дуб (Jüttner 1955) 282 ствола, 349 м³/га →
 * 1,24 м³; бук (1967) 350, 472 → 1,35; сосна (Wiedemann 1943) 346, 429 → 1,24; ель (Wiedemann 1936/42) 435, 754 → 1,73.
 * Берёзы в этих таблицах нет: оценка по таблице 23 (Моисеев и др., 1987; учебник ННГАСУ 4784) при равной высоте
 * 35 м — у берёзы ствол 1,22 м³, у сосны 1,41 м³, то есть берёза ≈ 0,87 сосны. Остальные породы — когда появятся в игре.
 */
export const WOOD_FACTOR = { oak: 1, beech: 1.09, pine: 1, spruce: 1.39, birch: 0.87 };
/** Древесина одного дерева породы на стадии (1–6), [наименьшее, наибольшее]; у саженца хотя бы 1. */
export function woodPerTree(species, stage) {
  const f = WOOD_FACTOR[species] ?? 1, [a, b] = WOOD[stage - 1];
  if (!b) return [0, 0];
  return [Math.max(1, Math.round(a * f)), Math.max(1, Math.round(b * f))];
}
export const woodOf = (t) => {
  const [a, b] = woodPerTree(t.species, t.stage);
  return { type: t.species, min: a * t.count, max: b * t.count };
};
/**
 * Уровень качества пропса — 0…100 (автор, 29.12.2026): от него зависит, каким выйдет следующий продукт из этого
 * ресурса. Начальное качество дерева случайное у каждого дерева («2б»), но одинаковое у всех игроков: берётся из
 * хеша клетки (x, y) и номера дерева в клетке (0…count−1). Переработки по качеству в игре пока нет: это только данные.
 */
export const QUALITY_MAX = 100;
export const treeQuality = (x, y, i) => Math.floor(hash01(x, y, i, 7331) * (QUALITY_MAX + 1));
/** Подпись возраста: «средние» или «мёртвые, средние». */
export const stageLabel = (t) => (t.dead ? `${tr(DEAD)}, ${tr(STAGES[t.stage - 1]).toLowerCase()}` : tr(STAGES[t.stage - 1]));
export const tr = (o) => o[getLang()] || o.en;

export const atlasUrl = (k) => `/textures/trees/${k}.webp`;
/** Одиночные деревья по строкам атласа (1 столбец × 12 строк), вырезанные из атласа целиком: tools/trees_sprites.py. */
export const spriteUrl = (k) => `/textures/trees/${k}_single.webp`;
/** Группы деревьев атласа (4 столбца: 1–4 дерева × 12 строк), вырезанные целиком: tools/trees_sprites.py. */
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
/** Картинка дерева стадии (энциклопедия, списки). Мёртвое — одна картинка мёртвого дерева (_7) для любой стадии:
 * гекс клетки и картинки стадий автор менять не стал (29.12.2026). */
export const stageUrl = (k, stage, dead = false) => `/field-photos/trees/${k}_${dead ? 7 : stage}.webp`;
/** Фото для большого гекса клетки: лес породы в этом возрасте; мёртвый лес — одно фото на все стадии. */
export const fieldTreeUrl = (k, stage, dead = false) => `/field-photos/trees/${k}_hex_${dead ? 7 : stage}.webp`;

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
  await inParts((function* () {
    for (const off of [0, N]) for (let y = 1; y < h; y++) {
      for (let i = off + y * w, end = i + w; i < end; i++) bytes[i] ^= bytes[i - w];
      if (!(y & 63)) yield;
    }
  })());
  return { w, h, species: meta.species, sp: bytes.subarray(0, N), sc: bytes.subarray(N) };
}
/**
 * Как нарисовать деревья клетки: одна картинка атласа — группа из 1–4 деревьев одного возраста (автор:
 * «в одном гексе растут деревья одного возраста… текстуры 1, 2, 3, 4 дерева», 23.12.2026), разного размера
 * и иногда зеркальная, чтобы соседние гексы не повторялись. Стоит группа не в середине гекса, а в случайном
 * месте всего гекса (автор, 27.12.2026), но так, что стволы остаются внутри гекса; кроны могут заходить на
 * соседей. Место постоянное для клетки — у всех игроков и после перезагрузки одно и то же.
 * dx, dy — основание группы от центра гекса в инях (dy — к северу); size — высота ячейки, инь;
 * row — строка атласа (1–12), stage — стадия роста (1–6); col — столбец атласа (число деревьев − 1);
 * base — где в ячейке основание стволов.
 */
export function treeSprites(x, y, t) {
  const size = GROUP_SIZE * (1 + GROUP_GROW * rnd(x, y, 12)), col = t.count - 1, row = t.row ?? atlasRow(t.stage, t.dead);
  const [dx, dy] = treeSpot(x, y, t.species, row, col, size, t.tight);
  return [{ dx, dy, size, flip: rnd(x, y, 13) < 0.5, stage: t.stage, row, col, base: GROUP_BASE }];
}

/** Отступ стволов от края гекса, инь. */
export const SPOT_MARGIN = 0.03;
/**
 * Сколько стволов группы держать в гексе, инь: в стороны и к северу. У широкой группы (3–4 взрослых
 * дерева) крайние стволы могут выйти за край — иначе для неё в гексе нет места, кроме середины, а автор
 * увидел на сайте группы в центре: «вона досі стоїть в центрі гексу» (27.12.2026). Задние стволы к северу
 * не учитываются (0): тогда группы одинаково часто стоят внизу, вверху, по бокам и в середине гекса
 * (автор: «їх можна вниз гекса, по боках, в центрі. Щоб воно було неоднаково», 27.12.2026).
 */
export const FOOT_MAX = [0.06, 0];
/**
 * Отметка в байте стадии/густоты слоя: рядом вода, побережье, берег, скала или глина, и крайний ствол группы встал бы
 * там. У такой группы все стволы — внутри своего гекса, FOOT_MAX не действует (tools/trees_place.mjs, аудит 29.12.2026).
 */
export const TIGHT = 64;
/** Номера случайных чисел клетки для места группы: x и y (по y сортирует js/terrain/gltrees.js). */
export const SPOT_SEED = [14, 15];
const SQ3 = Math.sqrt(3);
/** Разброс стволов группы строки атласа row (w — в стороны, d — задние к северу), доли ячейки; без замера — посередине. */
export function groupFoot(species, row, col) {
  const a = SPREAD[species], i = ((row - 1) * 4 + col) * 2;
  return a && a[i + 1] !== undefined ? [a[i], a[i + 1]] : [0.5, 0];
}
/**
 * Где в гексе основание группы: точка, равномерно случайная по той части гекса, где стволы группы
 * (прямоугольник ±w в стороны и d к северу от основания, не больше FOOT_MAX) помещаются в гекс с
 * отступом SPOT_MARGIN.
 * Та часть — гекс, суженный на ширину стволов: середина постоянной ширины и скосы к верхней и нижней
 * вершинам. Шейдер деревьев (js/terrain/gltrees.js) считает то же самое.
 */
export function treeSpot(x, y, species, row, col, size, tight = false) {
  const [fw, fd] = groupFoot(species, row, col);
  const a = 0.5 - SPOT_MARGIN, R = (2 * a) / SQ3;                   // гекс с отступом: полуширина, до вершины
  const w = tight ? fw * size : Math.min(fw * size, FOOT_MAX[0]), d = tight ? fd * size : Math.min(fd * size, FOOT_MAX[1]);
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
/** Высота дерева строки атласа, доля ячейки (tools/trees_sprites.py: HEIGHT × TOP) — для тени на земле. Мёртвое — как живое. */
const GROW_H = [0.07, 0.2, 0.45, 0.72, 0.87, 1];
export const STAGE_H = [...GROW_H, ...GROW_H].map((v) => v * 0.94);

/** Загруженный слой (или null): для карты на дальних приближениях. */
export const treeLayer = () => layer;

/** Для тестов: подставить готовый слой. */
export function setTreeLayer(l) { layer = l; }

/**
 * Деревья на клетке или null. surface — тип поверхности клетки; water — вода клетки (если есть);
 * shore — побережье/берег: там деревьев нет.
 * Ответ: { species, stage (1–6), dead, row (строка атласа 1–12), count (1–4) }.
 */
export function treeAt(x, y, surface, water = null, shore = null) {
  if (!layer || !surface || water || shore || x < 0 || y < 0 || x >= layer.w || y >= layer.h) return null;
  const i = y * layer.w + x, s = layer.sp[i];
  if (!s) return null;
  const species = layer.species[s - 1];
  if (!TREES[species]) return null;
  const c = layer.sc[i];
  return treeCode(species, c);
}

/** Байт стадии/густоты слоя ((строка атласа − 1)·4 + (число деревьев − 1), отметка TIGHT) → описание деревьев клетки. */
export function treeCode(species, c) {
  const row = ((c >> 2) & 15) + 1, dead = row > GROWTH;
  return { species, stage: dead ? row - GROWTH : row, dead, row, count: (c & 3) + 1, tight: !!(c & TIGHT) };
}
