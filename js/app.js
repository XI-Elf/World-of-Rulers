// Общая карта: /map. Клик по гексу открывает страницу клетки /map/<код> (js/cell.js) — без
// перезагрузки (js/router.js). Ссылка «к общей карте» со страницы клетки ведёт на
// /map?at=<код>: карта приближается к этой клетке и выделяет её.
// Карта создаётся один раз за заход на сайт и живёт, пока игрок в других разделах (скрыта),
// поэтому возвращение на неё мгновенное. Её же js/router.js заранее собирает в фоне (hidden),
// пока игрок на стартовой странице, форуме или в энциклопедии.
import { parseCode, formatCode, fieldPath, hexCenter, hexAt } from './coords.js';
import { terrainOf, weather } from './cellinfo.js';
import { MapView } from './mapview.js';
import { $, fmt, KIND, loadWorld, esc } from './common.js';
import { startTerrain, startTreeCells } from './terrain/terrain.js';
import { t, initPage, onLangChange } from './i18n.js';
import { loadTrees } from './trees.js';
import { account } from './account.js';
import { navigate } from './router.js';
import { mySettlements, viewOf } from './mydomains.js';
import './settlestrings.js';
import { watchPawns, pawnsState, selectedPawn, selectPawn, onSelect, movePawn, mapOffset } from './pawns.js';
import { pawnError } from './pawnstrings.js';
import { lordMiniature } from './lordart.js';

// Тело функции без лишнего отступа — так правки других задач в этом файле не конфликтуют.
/** hidden — собрать карту в фоне, не показывая; возвращает { show(url), hide() } для js/router.js. */
export default async function mount({ hidden = false } = {}) {

initPage(); // язык: статичные строки и переключатель на слове «World»

const AT_SCALE = 28; // пикселей на инь при возврате к клетке
const open = (path) => navigate(path);
let shown = !hidden;
if (shown && location.pathname !== '/map') history.replaceState(null, '', '/map' + location.search);

const world = await loadWorld();
const { props, grid, sfc, objects } = world;

if (shown) document.title = t('title.map'); // боковой панели сведений больше нет (решение автора игры, 2026-12-22)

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
document.addEventListener('visibilitychange', () => { if (shown && document.visibilityState === 'visible') loadSettlements(); });
let lastHover = null;
view.onHover = (f) => {
  lastHover = f;
  if (!f) { $('hover').textContent = ''; return; }
  let code = ''; try { code = formatCode(f.x, f.y); } catch { /* вне формата */ }
  $('hover').textContent = code ? t('hover', { code, x: fmt(f.x), y: fmt(f.y), kind: KIND[grid.kind(f.x, f.y)] }) : '';
};
// пешки (js/pawns.js): касание своей пешки выбирает её (синяя подсветка); пока пешка выбрана, касание
// клетки предлагает переместить её туда — внизу панель «Переместить … на …?»; «Открыть клетку» там же.
let pawnTarget = null, pawnBusy = false, pawnNote = '';
const selMine = () => { const id = selectedPawn(); return id ? pawnsState().mine.find((p) => p.id === id) || null : null; };
const codeOf = (x, y) => { try { return formatCode(x, y); } catch { return ''; } };
const onWater = (f) => { if (grid.kind(f.x, f.y) !== 'land') return true; const c = hexCenter(f.x, f.y); return !!world.surface.at(c.X, c.Y).water; };
const bar = $('pawn-bar');
function renderBar() {
  const p = selMine();
  view.setPawns(pawnsState().pawns, p ? p.id : null, p ? pawnTarget : null);
  bar.hidden = !p;
  if (!p) return;
  const name = esc(p.name), mini = `<span class="pb-mini">${lordMiniature(p.look, p.sex) || ''}</span>`;
  let text, buttons;
  if (pawnTarget) {
    const water = onWater(pawnTarget);
    text = water ? t('pawn.water') : t('pawn.map.confirm', { name, code: codeOf(pawnTarget.x, pawnTarget.y) });
    buttons = (water ? '' : `<button type="button" class="pb-go" data-pb="go"${pawnBusy ? ' disabled' : ''}>${t(pawnBusy ? 'pawn.busy' : 'pawn.map.go')}</button>`)
      + `<button type="button" data-pb="open">${t('pawn.map.open')}</button><button type="button" data-pb="cancel">${t('pawn.map.cancel')}</button>`;
  } else {
    text = pawnNote || t('pawn.map.pick', { name });
    buttons = (p.x != null ? `<button type="button" data-pb="show">${t('pawn.map.show')}</button>` : '')
      + `<button type="button" data-pb="unselect" aria-label="${t('pawn.map.unselect')}" title="${t('pawn.map.unselect')}">×</button>`;
  }
  bar.innerHTML = `${mini}<span class="pb-text">${text}</span><span class="pb-btns">${buttons}</span>`;
}
bar.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pb]'), p = selMine();
  if (!b || !p) return;
  const act = b.dataset.pb;
  if (act === 'unselect') { selectPawn(null); return; }
  if (act === 'cancel') { pawnTarget = null; pawnNote = ''; renderBar(); return; }
  if (act === 'open' && pawnTarget) { const f = pawnTarget; pawnTarget = null; renderBar(); try { open(fieldPath(f.x, f.y)); } catch { /* вне формата */ } return; }
  if (act === 'show' && p.x != null) { const c = hexCenter(p.x, p.y), o = mapOffset(p.slot); view.flyTo(c.X + o.dx, c.Y + o.dy, Math.max(view.cam.s, 60)); return; }
  if (act === 'go' && pawnTarget && !pawnBusy) {
    const f = pawnTarget;
    pawnBusy = true; renderBar();
    try { await movePawn(p.id, f.x, f.y); pawnTarget = null; pawnNote = t('pawn.map.done', { name: esc(p.name), code: codeOf(f.x, f.y) }); } catch (err) { pawnNote = pawnError(err.code); pawnTarget = null; }
    pawnBusy = false; renderBar();
  }
});
onSelect(() => { pawnTarget = null; pawnNote = ''; renderBar(); });
watchPawns(() => renderBar());
view.onPick = (f, pt) => {
  const hit = pt ? view.pawnAt(pt[0], pt[1]) : null;
  if (hit) { selectPawn(selectedPawn() === hit ? null : hit); return; }
  if (selMine()) { pawnTarget = f; pawnNote = ''; renderBar(); return; }
  try { open(fieldPath(f.x, f.y)); } catch { /* вне формата */ }
};
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => view.zoomBy(Number(b.dataset.zoom))));
document.querySelector('[data-fit]').addEventListener('click', () => view.fit());
const geoBtn = document.querySelector('[data-geology]');
geoBtn.addEventListener('click', () => { const on = !view.showGeology; view.setGeology(on); geoBtn.classList.toggle('on', on); });

// возврат со страницы клетки: /map?at=<код>
const atOf = (search) => { try { const a = new URLSearchParams(search).get('at'); return a ? parseCode(a) : null; } catch { return null; /* неверный код — просто общая карта */ } };
const goTo = (at) => {
  const c = hexCenter(at.x, at.y);
  view.setSelected({ x: at.x, y: at.y });
  view.flyTo(c.X, c.Y, AT_SCALE, true);
};
const at = shown ? atOf(location.search) : null;
if (at) goTo(at);
else if (matchMedia('(max-width:760px)').matches) {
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
onLangChange(() => { if (shown) document.title = t('title.map'); view.onHover(lastHover); hudKey = ''; view.invalidate(true); renderBar(); });
setInterval(() => {
  if (!shown || !$('hud').offsetParent) return; // блок скрыт (на компьютере виден только код, под датой и временем)
  const h = hexAt(view.cam.x, view.cam.y), key = `${h.x},${h.y}`;
  if (key === hudKey) return;
  hudKey = key;
  let code = ''; try { code = formatCode(h.x, h.y); } catch { /* вне формата */ }
  $('hud-code').textContent = code;
  if (grid.kind(h.x, h.y) === 'outside') { $('hud-weather').innerHTML = ''; return; }
  const c = hexCenter(h.x, h.y), a = world.surface.at(c.X, c.Y), w = weather(h.x, h.y, new Date(), a, terrainOf(a));
  $('hud-weather').innerHTML = `<span class="wi">${w.icon}</span><span>${w.temp > 0 ? '+' : ''}${w.temp} °C</span>`;
}, 300);

return {
  /** Карту снова показали (url — адрес /map, возможно с ?at=<код>). */
  show(url) {
    shown = true;
    document.title = t('title.map');
    if (url.pathname !== '/map') history.replaceState(null, '', '/map' + url.search);
    const a = atOf(url.search);
    if (a) { autoHome = false; goTo(a); }
    loadSettlements(); // за время в других разделах могли основать поселения
  },
  hide() { shown = false; view.onHover(null); },
};
}
