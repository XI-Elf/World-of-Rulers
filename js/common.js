// Общее для страниц общей карты (map.html) и клетки (cell.html).
import { hexCenter } from './coords.js';
import { FieldGrid } from './land.js';
import { breath } from './breath.js';
import { Surface, SURFACE_NAMES, RESOURCE_NAMES } from './surface.js';
import { named, locale } from './i18n.js';
import { visibleDeposits } from './hidden.js';
import './encsections.js'; // подписи энциклопедии (ссылка на неё есть на карте и на клетке)

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (n, d = 0) => n.toLocaleString(locale(), { maximumFractionDigits: d, minimumFractionDigits: d });
export const KIND = named('kind', ['land', 'water', 'outside']);

const load = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); });

/**
 * Данные мира: контур суши, поверхность (GeoJSON), индекс объектов. Собираются один раз за заход на сайт:
 * карта и страницы клеток (переходы без перезагрузки, js/router.js) берут общие; каждому — свой объект-обёртка,
 * чтобы поля, которые дописывает страница клетки (поселения, черновик названия), не переходили на другие.
 */
let worldParts = null;
export async function loadWorld() {
  worldParts ??= (async () => {
    const [fc, sfc, objs] = await Promise.all([
      load('/data/continent.geojson'), load('/data/surface.geojson'), load('/data/objects/index.json'),
    ]);
    // шаги по отдельности: вместе они держали страницу больше полсекунды
    await breath();
    const grid = new FieldGrid(fc.features[0]);
    await breath();
    const surface = new Surface(sfc);
    await breath();
    return {
      props: fc.features[0].properties, grid, surface, sfc,
      objects: { ...objs, base: '/data/objects' },
    };
  })().catch((e) => { worldParts = null; throw e; });
  return { ...(await worldParts) };
}

/** Строки описания клетки (dt/dd): вода, поверхность, геология, добыча, высота. */
export function surfaceRows(surface, x, y) {
  const c = hexCenter(x, y), a = surface.at(c.X, c.Y);
  const W = { sea: 'море', lake: 'озеро', river: 'река' };
  let rows = '';
  if (a.water) rows += `<dt>Вода</dt><dd class="kind-water">${W[a.water]}</dd>`;
  if (a.surface) rows += `<dt>Поверхность</dt><dd>${SURFACE_NAMES[a.surface]}</dd>`;
  for (const d of visibleDeposits(a.deposits)) { // руды скрыты (js/hidden.js); доменов здесь не знаем
    rows += `<dt>Добыча</dt><dd>${d.resources.map((r) => RESOURCE_NAMES[r]).join(', ')}<br><span class="muted small">${esc(d.origin)}, богатство ${'●'.repeat(d.richness)}${'○'.repeat(3 - d.richness)}</span></dd>`;
  }
  if (a.elevation) rows += `<dt>Высота</dt><dd>${a.elevation[1] == null ? `от ${a.elevation[0]}` : `${a.elevation[0]}–${a.elevation[1]}`} иней</dd>`;
  return rows;
}
