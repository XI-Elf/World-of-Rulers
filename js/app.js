// Общая карта: /map. Клик по гексу открывает страницу клетки /map/<код> — новой страницей
// в той же вкладке (js/cell.js). Ссылка «к общей карте» со страницы клетки ведёт на
// /map?at=<код>: карта приближается к этой клетке и выделяет её.
import { parseCode, formatCode, fieldPath, hexCenter, hexAt } from './coords.js';
import { terrainOf, weather } from './cellinfo.js';
import { MapView } from './mapview.js';
import { $, fmt, KIND, loadWorld } from './common.js';
import { startTerrain, startTreeCells } from './terrain/terrain.js';
import { t, initPage, onLangChange } from './i18n.js';
import { loadTrees } from './trees.js';
import { account } from './account.js';
import { mySettlements, viewOf } from './mydomains.js';
import './settlestrings.js';

initPage(); // язык: статичные строки и переключатель на слове «World»

const AT_SCALE = 28; // пикселей на инь при возврате к клетке
const open = (path) => location.assign(path);

if (location.pathname !== '/map') history.replaceState(null, '', '/map' + location.search);
const world = await loadWorld();
const { props, grid, sfc, objects } = world;

document.title = t('title.map'); // боковой панели сведений больше нет (решение автора игры, 2026-12-22)

const view = new MapView($('map'), { grid, surface: sfc, objects, relief: '/data/relief.png' });
window.__view = view; // для замеров производительности
loadTrees().then((l) => { if (l) view.invalidate(true); }); // слой лесов (js/trees.js)
// домены и названия поселений; после возвращения на вкладку — свежие
// «Мои владения»: при первом открытии карты (без ?at и пока игрок сам не двигал карту) — к своему
// домену; кнопка ⌂ ведёт к своим поселениям по очереди. Нет поселений — кнопки нет, карта как была.
const HOME_MAX_SCALE = 28; // не крупнее, чем при возврате к клетке
let mine = [], homeIdx = -1, autoHome = !new URLSearchParams(location.search).get('at');
const homeBtn = document.querySelector('[data-home]');
const goHome = (instant = false) => {
  if (!mine.length) return;
  homeIdx = (homeIdx + 1) % mine.length;
  const s = mine[homeIdx];
  view.setSelected({ x: s.x, y: s.y });
  view.flyToRect(viewOf(s), HOME_MAX_SCALE, instant);
};
homeBtn.addEventListener('click', () => goHome());
for (const ev of ['pointerdown', 'wheel']) $('map').addEventListener(ev, () => { autoHome = false; }, { once: true, passive: true });
const loadSettlements = () => account.settlements.map().then((m) => {
  view.setSettlements(m.settlements);
  mine = mySettlements(m.settlements);
  homeBtn.hidden = !mine.length;
  if (homeIdx >= mine.length) homeIdx = -1;
  if (autoHome && mine.length) { autoHome = false; goHome(); }
}).catch(() => { /* сервер недоступен — карта без доменов */ });
loadSettlements();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadSettlements(); });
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
  if (!t) { startTreeCells(view, world); return; } // 2D-карта: гексы для деревьев всё равно строим в фоне
  // для проверок из консоли разработчика: данные гексов, сохранение изменений
  window.__world = { store: t.store, updater: t.updater, gl: t.gl, buildMs: t.buildMs, readyMs: t.readyMs };
});

// телефон: в углу — погода и код клетки в центре экрана
let hudKey = '';
// смена языка: заголовок, подпись под курсором, подписи месторождений на карте
onLangChange(() => { document.title = t('title.map'); view.onHover(lastHover); hudKey = ''; view.invalidate(true); });
setInterval(() => {
  if (!$('hud').offsetParent) return; // блок скрыт (на компьютере виден только код, под датой и временем)
  const h = hexAt(view.cam.x, view.cam.y), key = `${h.x},${h.y}`;
  if (key === hudKey) return;
  hudKey = key;
  let code = ''; try { code = formatCode(h.x, h.y); } catch { /* вне формата */ }
  $('hud-code').textContent = code;
  if (grid.kind(h.x, h.y) === 'outside') { $('hud-weather').innerHTML = ''; return; }
  const c = hexCenter(h.x, h.y), a = world.surface.at(c.X, c.Y), w = weather(h.x, h.y, new Date(), a, terrainOf(a));
  $('hud-weather').innerHTML = `<span class="wi">${w.icon}</span><span>${w.temp > 0 ? '+' : ''}${w.temp} °C</span>`;
}, 300);
