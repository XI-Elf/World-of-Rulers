// Общая карта: /map. Клик по гексу открывает страницу клетки /map/<код> — новой страницей
// в той же вкладке (js/cell.js). Ссылка «к общей карте» со страницы клетки ведёт на
// /map?at=<код>: карта приближается к этой клетке и выделяет её.
import { parseCode, formatCode, fieldPath, hexCenter, hexAt } from './coords.js';
import { terrainOf, weather } from './cellinfo.js';
import { GEOLOGY_NAMES, RESOURCE_NAMES } from './surface.js';
import { MapView, GEOLOGY_COLORS, RESOURCE_COLORS } from './mapview.js';
import { $, fmt, KIND, loadWorld } from './common.js';
import { startTerrain } from './terrain/terrain.js';

const AT_SCALE = 28; // пикселей на инь при возврате к клетке
const open = (path) => location.assign(path);

const LEGEND = [['#cfc48a', 'равнина'], ['#b5c37a', 'луг'], ['#d9c58f', 'степь'], ['#8f9c84', 'болото'], ['#e8dcae', 'песок'], ['#a49d92', 'скалы'], ['#2f6585', 'вода']]
  .map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
const GEO_LEGEND = Object.entries(GEOLOGY_NAMES).map(([k, n]) => `<span><i style="background:${GEOLOGY_COLORS[k]}"></i>${n}</span>`).join('');
const RES_LEGEND = Object.entries(RESOURCE_NAMES).map(([k, n]) => `<span><i class="dia" style="background:${RESOURCE_COLORS[k]}"></i>${n}</span>`).join('');

if (location.pathname !== '/map') history.replaceState(null, '', '/map' + location.search);
const world = await loadWorld();
const { props, grid, sfc, objects } = world;

document.title = 'World of Rulers — карта материка';
$('content').innerHTML = `
  <h2>Материк</h2>
  <dl>
    <dt>Ширина</dt><dd>${fmt(props.width_yin, 2)} иней</dd>
    <dt>Высота</dt><dd>${fmt(props.height_yin, 2)} иней</dd>
    <dt>Площадь</dt><dd>${fmt(props.area_qing, 1)} цин</dd>
    <dt>Клеток суши</dt><dd>${fmt(grid.landCount)}</dd>
    <dt>Клетки</dt><dd>x 0…${grid.maxX}, ряды 0…${grid.maxY}</dd>
  </dl>
  <p class="muted small">Каждая клетка открывается отдельной страницей по своему адресу, например
    <a href="/map/02900E01000N">/map/02900E01000N</a>. Удерживайте палец или кнопку мыши на карте, чтобы увидеть границы клетки.</p>
  <div class="legend">${LEGEND}</div>
  <div><label>Геология (кнопка «Г» на карте)</label><div class="legend">${GEO_LEGEND}</div></div>
  <div><label>Месторождения (ромбы на карте)</label><div class="legend">${RES_LEGEND}</div></div>`;

const view = new MapView($('map'), { grid, surface: sfc, objects, relief: '/data/relief.png' });
window.__view = view; // для замеров производительности
view.onHover = (f) => {
  if (!f) { $('hover').textContent = ''; return; }
  let code = ''; try { code = formatCode(f.x, f.y); } catch { /* вне формата */ }
  $('hover').textContent = code ? `${code} · клетка x ${fmt(f.x)}, ряд ${fmt(f.y)} · ${KIND[grid.kind(f.x, f.y)]}` : '';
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
