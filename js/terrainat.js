// Что на клетке: поверхность с побережьем и берегом, видимые месторождения, деревья. Общее для страницы клетки
// (js/cell.js) и карточки гекса на карте (js/mapui.js). world — { grid, surface, settlements }.
import { neighbors } from './coords.js';
import { terrainOf } from './cellinfo.js';
import { shoreKind, NO_SHORE } from './shore.js';
import { visibleDeposits, oreOf } from './hidden.js';
import { ownerOf } from './settlements.js';
import { treeAt } from './trees.js';

export function terrainAt(world, x, y) {
  if (world.grid.kind(x, y) === 'outside') return { terrain: 'outside', a: null };
  const a = world.surface.cell(x, y);
  // руды и уголь скрыты, пока клетка не вошла в домен (js/hidden.js): до тех пор видна только поверхность
  // рисунок руды (без названия) виден всегда — по нему руду и ищут; фото руды — только в домене
  a.ore = a.deposits.map(oreOf).find(Boolean) || null;
  a.revealed = !!ownerOf(world.settlements, x, y);
  a.deposits = visibleDeposits(a.deposits, a.revealed);
  // побережье и берег — по воде шести соседей (то же правило, что на карте: js/shore.js)
  let shore = null;
  if (a.surface && !a.water && !NO_SHORE.has(a.surface)) {
    const around = neighbors(x, y).map((n) => {
      if (world.grid.kind(n.x, n.y) === 'outside') return 'sea';
      return world.surface.cell(n.x, n.y).water;
    });
    shore = shoreKind(a, around);
  }
  a.tree = treeAt(x, y, a.surface, a.water, shore); // деревья — объекты поверх поверхности (js/trees.js)
  return { terrain: shore || terrainOf(a), a };
}
