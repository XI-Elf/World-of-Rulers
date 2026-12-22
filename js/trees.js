// Деревья: отдельные объекты поверх поверхности (лес — не тип поверхности; ТЗ автора, 22.12.2026).
// Породы, у которых уже есть картинки (пробные: дуб, берёза, сосна). Остальные 20 пород добавятся,
// когда автор пришлёт картинки: строка в TREES + файлы через tools/trees_build.py, затем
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
      layer = decodeTrees(meta, buf instanceof Uint8Array ? buf : new Uint8Array(buf));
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
