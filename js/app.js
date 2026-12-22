// Общая карта: /map. Клик по гексу открывает страницу клетки /map/<код> — новой страницей
// в той же вкладке (js/cell.js). Ссылка «к общей карте» со страницы клетки ведёт на
// /map?at=<код>: карта приближается к этой клетке и выделяет её.
import { parseCode, formatCode, fieldPath, hexCenter, hexAt } from './coords.js';
import { terrainOf, weather } from './cellinfo.js';
import { GEOLOGY_NAMES, RESOURCE_NAMES, SURFACE_NAMES } from './surface.js';
import { MapView, GEOLOGY_COLORS, RESOURCE_COLORS } from './mapview.js';
import { isHidden } from './hidden.js';
import { $, fmt, KIND, loadWorld } from './common.js';
import { startTerrain } from './terrain/terrain.js';
import { t, initPage, onLangChange } from './i18n.js';

initPage(); // язык: статичные строки и переключатель на слове «World»

const AT_SCALE = 28; // пикселей на инь при возврате к клетке
const open = (path) => location.assign(path);

const LEGEND = () => [['#cfc48a', 'plain'], ['#b5c37a', 'meadow'], ['#d9c58f', 'steppe'], ['#8f9c84', 'marsh'], ['#e8dcae', 'sand'], ['#dccb93', 'coast'], ['#a8b585', 'bank'], ['#b99a6a', 'drybed'],
  ['#9c8c7d', 'granite'], ['#3c3b3a', 'basalt'], ['#bfaa8a', 'limestone'], ['#bc7d4c', 'sandstone'], ['#d7d7d8', 'marble'], ['#b9744f', 'clay']]
  .map(([c, k]) => [c, SURFACE_NAMES[k]])
  .concat([['#2f6585', t('legend.water')]])
  .map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
const GEO_LEGEND = () => Object.entries(GEOLOGY_NAMES).map(([k, n]) => `<span><i style="background:${GEOLOGY_COLORS[k]}"></i>${n}</span>`).join('');
const RES_LEGEND = () => Object.entries(RESOURCE_NAMES).filter(([k]) => !isHidden(k)).map(([k, n]) => `<span><i class="dia" style="background:${RESOURCE_COLORS[k]}"></i>${n}</span>`).join('');

if (location.pathname !== '/map') history.replaceState(null, '', '/map' + location.search);
const world = await loadWorld();
const { props, grid, sfc, objects } = world;

function renderPanel() {
  document.title = t('title.map');
  $('content').innerHTML = `
  <h2>${t('continent')}</h2>
  <dl>
    <dt>${t('width')}</dt><dd>${fmt(props.width_yin, 2)} ${t('yin')}</dd>
    <dt>${t('height')}</dt><dd>${fmt(props.height_yin, 2)} ${t('yin')}</dd>
    <dt>${t('area')}</dt><dd>${fmt(props.area_qing, 1)} ${t('qing')}</dd>
    <dt>${t('landCells')}</dt><dd>${fmt(grid.landCount)}</dd>
    <dt>${t('cells')}</dt><dd>${t('cellsRange', { x: grid.maxX, y: grid.maxY })}</dd>
  </dl>
  <p class="muted small">${t('panel.note', { link: '<a href="/map/02900E01000N">/map/02900E01000N</a>' })}</p>
  <div class="legend">${LEGEND()}</div>
  <div><label>${t('legend.geology')}</label><div class="legend">${GEO_LEGEND()}</div></div>
  <div><label>${t('legend.deposits')}</label><div class="legend">${RES_LEGEND()}</div></div>`;
}
renderPanel();

const view = new MapView($('map'), { grid, surface: sfc, objects, relief: '/data/relief.png' });
window.__view = view; // для замеров производительности
let lastHover = null;
view.onHover = (f) => {
  lastHover = f;
  if (!f) { $('hover').textContent = ''; return; }
  let code = ''; try { code = formatCode(f.x, f.y); } catch { /* вне формата */ }
  $('hover').textContent = code ? t('hover', { code, x: fmt(f.x), y: fmt(f.y), kind: KIND[grid.kind(f.x, f.y)] }) : '';
};
view.onPick = (f) => { try { open(fieldPath(f.x, f.y)); } catch { /* вне формата */ } };
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => view.zoomBy(Number(b.dataset.zoom))));
document.querySelector('[data-fit]').addEventListener('click', () => view.fit());
const geoBtn = document.querySelector('[data-geology]');
geoBtn.addEventListener('click', () => { const on = !view.showGeology; view.setGeology(on); geoBtn.classList.toggle('on', on); });
$('goto').onsubmit = (e) => {
  e.preventDefault();
  const v = $('goto-code').value.trim();
  if (v) open(`/map/${encodeURIComponent(v.toUpperCase())}`);
};

// возврат со страницы клетки: /map?at=<код>
let at = null;
try { const a = new URLSearchParams(location.search).get('at'); if (a) at = parseCode(a); } catch { /* неверный код — просто общая карта */ }
if (at) {
  const c = hexCenter(at.x, at.y);
  view.setSelected({ x: at.x, y: at.y });
  view.flyTo(c.X, c.Y, AT_SCALE, true);
} else if (matchMedia('(max-width:760px)').matches) {
  // телефон: материк вытянут вширь, поэтому крупнее — по высоте экрана, с центра материка
  const h = $('map').clientHeight || innerHeight;
  view.flyTo(props.width_yin / 2, props.height_yin / 2, h / props.height_yin, true);
} else view.fit(true);

// новый ландшафт (WebGL): строится в фоне, до готовности — прежняя карта
startTerrain(view, world).then((t) => {
  if (!t) return;
  // для проверок из консоли разработчика: данные гексов, сохранение изменений
  window.__world = { store: t.store, updater: t.updater, gl: t.gl, buildMs: t.buildMs, readyMs: t.readyMs };
});

// телефон: меню открывает панель сведений поверх карты; в углу — погода и код клетки в центре экрана
$('menu').addEventListener('click', () => {
  const on = document.body.classList.toggle('panel-open');
  $('menu').setAttribute('aria-expanded', String(on));
});
let hudKey = '';
// смена языка: панель, подпись под курсором, подписи месторождений на карте
onLangChange(() => { renderPanel(); view.onHover(lastHover); hudKey = ''; view.invalidate(true); });
setInterval(() => {
  if (!$('hud').offsetParent) return; // на широком экране блок скрыт
  const h = hexAt(view.cam.x, view.cam.y), key = `${h.x},${h.y}`;
  if (key === hudKey) return;
  hudKey = key;
  let code = ''; try { code = formatCode(h.x, h.y); } catch { /* вне формата */ }
  $('hud-code').textContent = code;
  if (grid.kind(h.x, h.y) === 'outside') { $('hud-weather').innerHTML = ''; return; }
  const c = hexCenter(h.x, h.y), a = world.surface.at(c.X, c.Y), w = weather(h.x, h.y, new Date(), a, terrainOf(a));
  $('hud-weather').innerHTML = `<span class="wi">${w.icon}</span><span>${w.temp > 0 ? '+' : ''}${w.temp} °C</span>`;
}, 300);
