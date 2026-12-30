// Рисунки построек на поле гекса и значки в списке строительства. Модуль без DOM.
// Из построек в игре осталась только рыночная площадь (автор игры, 30.12.2026: придуманные Claude постройки убрать «як зі
// списку, так і з гри»), а её автор велел не рисовать (25.12.2026): на поле клетки, мини-карте и общей карте её показывает
// площадь шестиугольником по гексу (js/builtarea.js). Прежние рисунки — в истории git, файл до 30.12.2026.
// Когда появятся постройки с картинками автора, их рисунки добавляются в ART: код — economy.building_types.

const ART = {};

/** Типы построек, у которых есть рисунок. */
export const DRAWN = Object.keys(ART);
/** Постройка на поле: type — код economy.building_types, building — ещё строится, title — подпись. Нет рисунка — пусто. */
export function buildingArt(type, { building = false, title = '' } = {}) {
  if (!ART[type]) return '';
  return `<g class="building" data-building="${type}"><title>${title}</title>${building ? `<g opacity=".45">${ART[type]()}</g>` : ART[type]()}</g>`;
}
/** Маленькая картинка для списка построек. */
export const buildingIcon = (type) => (ART[type] ? `<svg class="bld-ico" viewBox="-2.2 -2 4.4 3.3" aria-hidden="true">${ART[type]()}</svg>` : '');
