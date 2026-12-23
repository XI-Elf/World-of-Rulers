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
/** Группы деревьев атласа (4 столбца: 1–4 дерева × 7 строк стадий), вырезанные целиком: tools/trees_sprites.py. */
export const groupUrl = (k) => `/textures/trees/${k}_groups.webp`;
/** Ширина ячейки группы к её высоте (tools/trees_sprites.py: GW / CELL). */
export const GROUP_ASPECT = 340 / 280;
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
 * Как нарисовать деревья клетки: одна картинка атласа — группа из 1–4 деревьев одного возраста (автор:
 * «в одном гексе растут деревья одного возраста… текстуры 1, 2, 3, 4 дерева», 23.12.2026), чуть сдвинутая
 * от центра, разного размера и иногда зеркальная, чтобы соседние гексы не повторялись. Группа шире гекса —
 * кроны заходят на соседей. dx, dy — от центра гекса в инях (dy — к северу); size — высота ячейки, инь;
 * col — столбец атласа (число деревьев − 1); base — где в ячейке основание стволов.
 */
export function treeSprites(x, y, t) {
  return [{
    dx: (rnd(x, y, 10) - 0.5) * 0.6, dy: (rnd(x, y, 11) - 0.5) * 0.5, // разброс, чтобы не было рядов
    size: 1.75 * (0.88 + 0.24 * rnd(x, y, 12)),
    flip: rnd(x, y, 13) < 0.5,
    stage: t.stage, col: t.count - 1, base: 0.97,
  }];
}

export function rnd(x, y, s) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// основание ствола — на 0,97 высоты ячейки (tools/trees_sprites.py, BASE)
/** Высота дерева стадии, доля ячейки (tools/trees_sprites.py: HEIGHT × TOP) — для тени на земле. */
export const STAGE_H = [0.07, 0.2, 0.45, 0.72, 0.87, 1, 0.8].map((v) => v * 0.94);

/**
 * Деревья для дальних приближений (образцы автора из Lands of Lords, 23.12.2026): мелкие отдельные
 * деревца, кучками и с прогалинами. Точки решётки с шагом B гексов (B — степень двойки, чтобы при
 * приближении внутри одной ступени деревья не перескакивали), у каждой точки — случайный сдвиг; дерево
 * ставится, если в этом месте есть лес, с вероятностью по густоте (у опушки реже — одиночки по краям).
 * Возвращает [{ X, Y, species, stage, flip }] в мировых координатах (X — гексы, Y — ряды × ROW_H).
 * at(x, y) — деревья клетки или null; land(x, y) — клетка суши без воды (чтобы крона не легла на воду).
 */
export function farTrees(ax, ay, bx, by, B, rowH, at, land, reach) {
  const out = [];
  const i0 = Math.floor(ax / B), i1 = Math.ceil(bx / B), j0 = Math.floor(ay / (B * rowH)), j1 = Math.ceil(by / (B * rowH));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    for (let n = 0; n < 2; n++) {
      const X = (i + rnd(i, j, 31 + n)) * B, Y = (j + rnd(i, j, 41 + n)) * B * rowH;
      const y = Math.round(Y / rowH), x = Math.round(X - 0.5 * (y & 1));
      const t = at(x, y);
      if (!t) continue;
      if (rnd(i, j, 51 + n) > 0.35 + 0.16 * t.count - (n ? 0.3 : 0)) continue;
      // крона не выходит на воду: проверка суши у краёв и верхушки дерева
      if (reach > 0.6 && !(land(x - Math.round(reach * 0.4), y) && land(x + Math.round(reach * 0.4), y)
        && land(x, y + Math.round(reach / rowH)))) continue;
      out.push({ X, Y, species: t.species, stage: t.stage, flip: rnd(i, j, 61 + n) < 0.5 });
    }
  }
  return out;
}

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
