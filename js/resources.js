// Ресурсы месторождений: выход в следующий продукт и качество; объекты добычи: прочность.
// Правило автора (29.12.2026): ресурсы (гранит, руды…) и типы терейна прочности не имеют; прочность есть у объектов
// (карьер, шахта), число берётся из справочника Encyclopedia-50-RU.md, качество делает её выше или ниже. Уровень
// качества у всех — 0…100 и влияет на то, каким выйдет следующий продукт. Таблица утверждена автором 30.12.2026.
// Добычи и переработки по этим числам в игре пока нет: это только данные. Источники — docs/resource-data.md.
import { hash01 } from './cellinfo.js';

export const QUALITY_MAX = 100;

/**
 * Реальный выход следующего продукта из ресурса: качество 0 — нижний край диапазона, 100 — верхний.
 * unit: 'share' — доля массы ресурса (0…1); 'g/m3' — граммы на кубометр; 'MJ/kg' — теплота сгорания.
 * null в min/max — реальных данных не нашлось (медь: исторического содержания в руде нет в найденных источниках).
 */
export const RESOURCE_YIELD = {
  granite: { product: 'granite', unit: 'share', min: 1, max: 1 },
  basalt: { product: 'basalt', unit: 'share', min: 1, max: 1 },
  limestone: { product: 'limestone', unit: 'share', min: 1, max: 1 },
  sandstone: { product: 'sandstone', unit: 'share', min: 1, max: 1 },
  marble: { product: 'marble', unit: 'share', min: 1, max: 1 },
  iron: { product: 'bloom', unit: 'share', min: 0.10, max: 0.25 }, // крица 10–25 % веса руды (Wealden Iron; Kiel)
  copper: { product: 'copper', unit: 'share', min: null, max: null }, // нет данных; в чистом халькопирите 35 %, малахите 57 %
  tin: { product: 'tin', unit: 'share', min: 0.0016, max: 0.01 }, // россыпь 2–3 кг касситерита (79 % Sn) на т … жила ~1 % Sn (BGS)
  lead: { product: 'lead', unit: 'share', min: 0.044, max: 0.044 }, // сырая руда Melle ~4,4 % Pb (Bartels 2014)
  silver: { product: 'silver', unit: 'share', min: 0.000108, max: 0.000243 }, // 120–270 г/т, при купелировании −10 %
  gold: { product: 'gold', unit: 'g/m3', min: 0.05, max: 0.3 }, // россыпь Лас-Медулас (Waltham 2017)
  coal: { product: 'heat', unit: 'MJ/kg', min: 28, max: 33 }, // FAO
  peat: { product: 'heat', unit: 'MJ/kg', min: 11, max: 14 }, // воздушно-сухой торф, FAO
  salt: { product: 'salt', unit: 'share', min: 0.215, max: 0.235 }, // рассол Люнебурга (Reinhardt 1981)
  clay: { product: 'clay', unit: 'share', min: 1, max: 1 },
  guano: { product: 'nitrogen', unit: 'share', min: 0.10, max: 0.16 }, // азот 10–16 %
};

/** Выход следующего продукта из ресурса при качестве q (0…100); null — данных нет. */
export function yieldAt(code, q) {
  const y = RESOURCE_YIELD[code];
  if (!y || y.min == null) return null;
  const k = Math.min(QUALITY_MAX, Math.max(0, q)) / QUALITY_MAX;
  return y.min + (y.max - y.min) * k;
}

/** Начальное качество ресурса в клетке (x, y): случайное 0…100, как у деревьев, одинаковое у всех игроков. */
export const depositQuality = (x, y, code) => Math.floor(hash01(x, y, [...code].reduce((h, c) => h * 31 + c.charCodeAt(0), 7), 9137) * (QUALITY_MAX + 1));

/**
 * Объекты добычи по справочнику: прочность и срок службы варианта 1. Все карьеры и шахты — прочность 8, срок 175
 * (в сводке каталога у «Карьер», «Шахта», «Глиняный карьер» стоит «устойчивость 56», взято число самой постройки).
 * Соляные пруды (выпарки у моря) — 20, срок не указан. У карьера гуано чисел в справочнике нет (null).
 */
export const EXTRACTION = {
  granite_quarry: { resource: 'granite', strength: 8, life: 175 },
  basalt_quarry: { resource: 'basalt', strength: 8, life: 175 },
  limestone_quarry: { resource: 'limestone', strength: 8, life: 175 },
  sandstone_quarry: { resource: 'sandstone', strength: 8, life: 175 },
  marble_quarry: { resource: 'marble', strength: 8, life: 175 },
  iron_mine: { resource: 'iron', strength: 8, life: 175 },
  copper_mine: { resource: 'copper', strength: 8, life: 175 },
  tin_mine: { resource: 'tin', strength: 8, life: 175 },
  lead_mine: { resource: 'lead', strength: 8, life: 175 },
  silver_mine: { resource: 'silver', strength: 8, life: 175 },
  gold_mine: { resource: 'gold', strength: 8, life: 175 },
  coal_mine: { resource: 'coal', strength: 8, life: 175 },
  salt_mine: { resource: 'salt', strength: 8, life: 175 },
  salterns: { resource: 'salt', strength: 20, life: null },
  clay_pit: { resource: 'clay', strength: 8, life: 175 },
  peat_bog: { resource: 'peat', strength: 8, life: 175 },
  guano_quarry: { resource: 'guano', strength: null, life: null },
};

/** Прочность объекта при качестве q: число справочника × (0,5 + q/100); 50 — как в справочнике. */
export function objectStrength(kind, q) {
  const s = EXTRACTION[kind]?.strength;
  if (s == null) return null;
  return Math.round(s * (0.5 + Math.min(QUALITY_MAX, Math.max(0, q)) / QUALITY_MAX));
}
