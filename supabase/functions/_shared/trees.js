// Деревья как объекты на гексе (автор, 01.01.2027: «деревья тут также объекты на терейне как и здания и постройки»): что растёт
// на клетке, сколько древесины и какого качества даёт вырубка. Модуль без зависимостей: его выполняют функция `economy` на сервере
// (шлёт деревья домена в базу, миграция felling; docs/felling.md), страница (js/trees.js) и тесты в node.

/** Устойчивый хеш целых чисел → [0, 1). Один для всего сайта (js/cellinfo.js берёт его отсюда). */
export function hash01(...nums) {
  let h = 2166136261 >>> 0;
  for (const n of nums) {
    h = Math.imul(h ^ (n | 0), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

/** Стадий роста: росток, молодые, средние, зрелые, высокие, древние. */
export const GROWTH = 6;
/** Отметка в байте густоты: стволы группы не выходят за гекс (tools/trees_place.mjs). */
export const TIGHT = 64;
/** Байт стадии/густоты слоя ((строка атласа − 1)·4 + (число деревьев − 1), отметка TIGHT) → описание деревьев клетки. */
export function treeCode(species, c) {
  const row = ((c >> 2) & 15) + 1, dead = row > GROWTH;
  return { species, stage: dead ? row - GROWTH : row, dead, row, count: (c & 3) + 1, tight: !!(c & TIGHT) };
}

/**
 * Древесина с одного дерева по стадии (1–6), [наименьшее, наибольшее]; тип древесины — порода дерева. Автор, 29.12.2026: «с молодого
 * дерева можно собрать от 1 до 9 древесины соответствующего типа, с древнего от 280 до 340», остальные стадии между ними; мёртвое —
 * столько же, сколько живое той же стадии. Росток рубить нечего.
 */
export const WOOD = [[0, 0], [1, 9], [20, 35], [60, 90], [140, 200], [280, 340]];
/** Сколько древесины даёт порода по сравнению с дубом (средний объём ствола; источники — в js/trees.js). */
export const WOOD_FACTOR = { oak: 1, beech: 1.09, pine: 1, spruce: 1.39, birch: 0.87 };
/** Древесина одного дерева породы на стадии (1–6), [наименьшее, наибольшее]; у саженца хотя бы 1. */
export function woodPerTree(species, stage) {
  const f = WOOD_FACTOR[species] ?? 1, [a, b] = WOOD[stage - 1];
  if (!b) return [0, 0];
  return [Math.max(1, Math.round(a * f)), Math.max(1, Math.round(b * f))];
}
/** Качество деревьев гекса 0…100 (автор, 29.12.2026): по хешу клетки (номер — 0), одинаковое у всех игроков. */
export const QUALITY_MAX = 100;
export const treeQuality = (x, y, i) => Math.floor(hash01(x, y, i, 7331) * (QUALITY_MAX + 1));

/**
 * Плотность древесины породы, кг/м³: из справочника автора, где она есть («Масса - 715 кг/куб. инь» у «Древесины [Oak]», 465 у сосны,
 * 405 у ели), иначе Engineering ToolBox, Wood Species – Densities: берёза европейская 670, лиственница 500–560 → 530, бук 700–900 → 800.
 */
export const DENSITY = { oak: 715, pine: 465, spruce: 405, birch: 670, larch: 530, beech: 800 };
/**
 * Время вырубки одного дерева (автор, 01.01.2027): «Вырубка лиственниц древних 15 часов», «Молодые 10 часов», затем «Уменьши для всіх
 * в два раза» — молодые 5 ч, древние 7,5 ч. Между этими точками
 * время растёт прямо с объёмом дерева (средняя древесина молодой лиственницы — 5, древней — 310); для другой породы оно умножается на её
 * плотность против лиственницы: дерево тяжелее рубить дольше. Секунды работы лорда с навыком 50.
 */
export const FELL = { young: 5 * 3600, ancient: 7.5 * 3600, from: 5, to: 310, density: DENSITY.larch };
export const fellSeconds = (species, wood) => Math.round((FELL.young + ((FELL.ancient - FELL.young) * (wood - FELL.from)) / (FELL.to - FELL.from)) * (DENSITY[species] ?? FELL.density) / FELL.density);

/** Товар, который даёт вырубка породы (economy.resources); другой породы в игре пока нет. */
export const WOOD_GOOD = { oak: 'timber', birch: 'birch_timber', pine: 'pine_timber' };

/**
 * Что даст вырубка деревьев клетки t ({ species, stage, dead }). Деревья гекса — один ресурс, а не счёт (автор, 01.01.2027: «деревья ресурс а не
 * количество… количество текстур… никак не должно быть связано с количеством древесины»; выбран вариант «гекс целиком по стадии и породе»):
 * числа стадии относятся ко всему гексу, число деревьев на картинке ни на что не влияет. wood — тысячные доли единицы (как у запасов), число
 * из диапазона стадии по хешу клетки; quality — качество 1/100 %; work — секунды вырубки, до целой минуты вверх. null — породы нет в игре.
 */
export function fellingYield(x, y, t) {
  if (!t || !WOOD_GOOD[t.species]) return null;
  const [a, b] = woodPerTree(t.species, t.stage), wood = a + Math.floor(hash01(x, y, 0, 9157) * (b - a + 1));
  return { good: WOOD_GOOD[t.species], wood: wood * 1000, quality: treeQuality(x, y, 0) * 100, work: Math.ceil(fellSeconds(t.species, wood) / 60) * 60 };
}

/** Слой лесов из распакованных байт data/trees.bin.gz: ряды хранятся как XOR с рядом ниже, здесь они раскрываются на месте. */
export function makeTrees(bytes, w, h, { species }) {
  const N = w * h;
  if (bytes.length !== 2 * N) throw new Error(`trees: ${bytes.length} bytes instead of ${2 * N}`);
  for (const off of [0, N]) for (let y = 1; y < h; y++) for (let i = off + y * w, end = i + w; i < end; i++) bytes[i] ^= bytes[i - w];
  return { w, h, species, at(x, y) {
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    const i = y * w + x, s = bytes[i];
    return s ? treeCode(species[s - 1], bytes[N + i]) : null;
  } };
}
/** Деревья домена для economy_trees: [[x, y, { sp, stage, dead, good, wood, q, work }], …] — только клетки с деревьями (runs — отрезки рядов); числа деревьев нет. */
export function treeCells(trees, runs) {
  const out = [];
  for (const [y, a, b, water] of runs) {
    if (water) continue;
    for (let x = a; x <= b; x++) {
      const t = trees.at(x, y), f = t && fellingYield(x, y, t);
      if (f) out.push([x, y, { sp: t.species, stage: t.stage, dead: t.dead, good: f.good, wood: f.wood, q: f.quality, work: f.work }]);
    }
  }
  return out;
}
