// «Побережье» и «Берег» — клетки суши у воды. Правило одно для карты (js/terrain/hexstore.js)
// и страницы клетки (js/cell.js): побережье — суша, у которой хотя бы один из шести соседей —
// море (за краем карты тоже море); берег — суша рядом с рекой или озером. На скалах (горах) и
// на болоте их нет; клетка с руслом реки остаётся рекой, сухое русло — сухим руслом. Тип поверхности под ними сохраняется.
export const NO_SHORE = new Set(['marsh', 'rock', 'drybed', 'granite', 'basalt', 'limestone', 'sandstone', 'marble']); // не на горах, болотах, карьерах
export const SHORES = ['coast', 'bank'];

/** self: {water, surface} клетки; around: вода шести соседей ('sea' | 'lake' | 'river' | null). */
export function shoreKind(self, around) {
  if (!self || !self.surface || self.water) return null;
  if (NO_SHORE.has(self.surface)) return null;
  if (around.includes('sea')) return 'coast';
  if (around.includes('lake') || around.includes('river')) return 'bank';
  return null;
}
