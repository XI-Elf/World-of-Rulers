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
import { watchPawns, pawnsState, minePawn, whereIs, selectedPawn, selectPawn, onSelect, stopPawn, marchPawn, appearPawn, mapOffset, pendingMove, setPendingMove, myLord } from './pawns.js';
import { routeTo, landCode, duration, arrival } from './march.js';
import { readRoad } from '../supabase/functions/_shared/march.js';
import { pawnError } from './pawnstrings.js';
import { lordMiniature } from './lordart.js';
import { mountFirstSteps } from './firststeps.js';
import { nm } from './translit.js';
import { setBuilt, setCleared, maskGLTrees } from './builtarea.js';
import { breath } from './breath.js';
import { mountMapUi } from './mapui.js';
import { mountGeoMode } from './geomode.js';
import { busyBadge } from './pawnwork.js';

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
await breath(); // карта собрана — остальное запуска отдельным шагом
loadTrees().then((l) => { if (l && view.relief) view.invalidate(true); }); // слой лесов на 2D-карте (js/trees.js)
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
// начало игры: письмо и подсказки «Первые шаги» (js/firststeps.js)
const firstSteps = mountFirstSteps($('map').parentElement, () => account.myCharacters().then((l) => l[0] ?? null));
let mineLoaded = false;
const stepsUpdate = () => { if (mineLoaded) firstSteps(mine, account.user?.id ?? null, shown); };
const loadSettlements = () => account.settlements.map().then((m) => {
  view.setSettlements(m.settlements);
  mine = mySettlements(m.settlements);
  mineLoaded = true; stepsUpdate();
  homeBtn.hidden = !mine.length;
  if (homeIdx >= mine.length) homeIdx = -1;
  if (autoHome && mine.length) { autoHome = false; goHome(); }
}).catch(() => { /* сервер недоступен — карта без доменов */ });
loadSettlements();
// постройки игроков (js/builtarea.js): шестиугольник по гексу, деревья на нём не рисуются; снесённой постройки в списке нет
let treesWait = null;
const builtTrees = () => {
  clearInterval(treesWait); treesWait = null;
  if (maskGLTrees(view.terrain?.trees)) { view.invalidate(true); return; }
  let tries = 0; // деревья WebGL ещё строятся (или карта 2D — тогда деревья пропускает сама js/mapview.js)
  treesWait = setInterval(() => {
    const done = maskGLTrees(view.terrain?.trees);
    if (done) view.invalidate(true);
    if (done || view.terrain === null || ++tries > 120) { clearInterval(treesWait); treesWait = null; }
  }, 1000);
};
const loadBuilt = () => {
  account.settlements.places().then((list) => { if (setBuilt(list)) { view.builtChanged(); builtTrees(); } }).catch(() => { /* сервер недоступен — карта без построек */ });
  account.settlements.felled().then((list) => { if (setCleared(list)) { view.builtChanged(); builtTrees(); } }).catch(() => { /* старый сервер или нет связи — без вырубки */ });
};
loadBuilt();
document.addEventListener('visibilitychange', () => { if (shown && document.visibilityState === 'visible') { loadSettlements(); loadBuilt(); } });
let lastHover = null;
view.onHover = (f) => {
  lastHover = f;
  if (!f) { $('hover').textContent = ''; return; }
  let code = ''; try { code = formatCode(f.x, f.y); } catch { /* вне формата */ }
  $('hover').textContent = code ? t('hover', { code, x: fmt(f.x), y: fmt(f.y), kind: KIND[grid.kind(f.x, f.y)] }) : '';
};
// пешки (js/pawns.js): касание своей пешки выбирает её (синяя подсветка); пока пешка выбрана, касание клетки
// намечает цель: на карте дорога огоньками, на панели снизу — «Отправить» и «Открыть клетку» с панелью «Движение».
let plan = null, pawnBusy = false, pawnNote = ''; // plan: { x, y, road } — road ещё ищется: null
const selMine = () => { const id = selectedPawn(); return id ? minePawn(id) : null; };
const codeOf = (x, y) => { try { return formatCode(x, y); } catch { return ''; } };
const bar = $('pawn-bar');
const pawnText = (p, at) => {
  const name = esc(nm(p.name));
  if (plan) {
    const way = t('pawn.map.way', { name, code: codeOf(plan.x, plan.y) });
    if (plan.road?.code) return pawnError(plan.road.code);
    if (!at) return way;
    return plan.road ? `${way}<br><span class="dim">${duration(plan.road.sec)} · ${t('pawn.move.arrival')}: ${arrival(plan.road.sec)}</span>` : t('pawn.move.search');
  }
  if (pawnNote) return pawnNote;
  if (at?.walking) return `${name}: ${t('pawn.walks', { code: codeOf(at.to.x, at.to.y), time: duration(at.left) })}<br><span class="dim">${t('pawn.move.arrival')}: ${arrival(at.left)}</span>`;
  return t('pawn.map.pick', { name });
};
function renderBar() {
  const p = selMine(), { pawns, mine: own } = pawnsState();
  const walkers = own.filter((q) => q.walk).map((q) => ({ id: q.id, slot: q.slot, where: () => whereIs(q) }));
  if (shown) view.setPawns(pawns, walkers, p ? p.id : null, p ? plan : null, plan?.cells); else view.setPawns([]);
  bar.hidden = !p;
  if (!p) return;
  const at = whereIs(p), btn = (act, key, cls = '') => `<button type="button" class="${cls}" data-pb="${act}"${pawnBusy ? ' disabled' : ''}>${t(key)}</button>`;
  const ready = plan && plan.road && !plan.road.code && (p.x == null || plan.road.dirs);
  const buttons = plan ? (ready ? btn('go', pawnBusy ? 'pawn.busy' : 'pawn.map.go', 'pb-go') : '') + btn('open', 'pawn.map.open', ready ? '' : 'pb-go') + btn('cancel', 'pawn.map.cancel')
    : (at ? btn('show', 'pawn.map.show') : '') + (at?.walking ? btn('stop', 'pawn.move.stop') : '')
      + `<button type="button" data-pb="unselect" aria-label="${t('pawn.map.unselect')}" title="${t('pawn.map.unselect')}">×</button>`;
  bar.innerHTML = `<span class="pb-mini">${lordMiniature(p.look, p.sex) || ''}${busyBadge(p, pawnsState().at)}</span><span class="pb-text">${pawnText(p, at)}</span><span class="pb-btns">${buttons}</span>`;
}
bar.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pb]'), p = selMine();
  if (!b || !p || pawnBusy) return;
  const act = b.dataset.pb;
  if (act === 'unselect') { selectPawn(null); return; }
  if (act === 'open') { try { open(fieldPath(plan.x, plan.y)); } catch { /* вне формата */ } return; }
  if (act === 'go') { // отправить прямо с карты: карта остаётся на месте, вслед за пешкой не переходит (автор, 25.12.2026)
    const to = { x: plan.x, y: plan.y }, road = plan.road;
    pawnNote = ''; pawnBusy = true; renderBar();
    try { if (p.x == null) await appearPawn(p.id, to); else await marchPawn(p.id, to, road); setPendingMove(null); plan = null; }
    catch (err) { pawnNote = pawnError(err.code); plan = null; }
    pawnBusy = false; renderBar();
    return;
  }
  if (act === 'show') { const at = whereIs(p), c = hexCenter(at.x, at.y), o = mapOffset(at.walking ? 0 : p.slot); view.flyTo(c.X + o.dx, c.Y + o.dy, Math.max(view.cam.s, 60)); return; }
  pawnNote = '';
  if (act === 'cancel') setPendingMove(null);
  else {
    pawnBusy = true; renderBar();
    try { await stopPawn(p.id); } catch (err) { pawnNote = pawnError(err.code); }
    pawnBusy = false;
  }
  plan = null; renderBar();
});
onSelect(() => { plan = null; pawnNote = ''; renderBar(); });
// цель помнится в пределах вкладки: после перезагрузки или возврата на карту дорога к ней на месте
const syncPlan = () => { const p = selMine(), to = pendingMove(); if (!p || p.walk || !to) { plan = null; return; } if (plan?.x !== to.x || plan.y !== to.y || plan.from !== p.x + ',' + p.y) planTo(p, to); };
watchPawns(() => { syncPlan(); renderBar(); });
setInterval(() => { // сколько осталось идти
  const p = selMine(), text = bar.querySelector('.pb-text');
  if (shown && text && p?.walk && !plan) text.innerHTML = pawnText(p, whereIs(p));
}, 1000);
async function planTo(p, f) {
  const my = plan = { x: f.x, y: f.y, road: null, from: p.x + ',' + p.y };
  pawnNote = ''; renderBar();
  const road = p.x == null ? { code: await landCode(f) } : await routeTo(p, f);
  if (plan !== my) return; // игрок уже выбрал другое
  my.road = road;
  if (road.path) my.cells = readRoad({ x: p.x, y: p.y, path: road.path }).cells;
  renderBar();
}
view.onPick = (f, pt) => {
  const hit = pt ? view.pawnAt(pt[0], pt[1]) : null;
  if (hit) { selectPawn(selectedPawn() === hit ? null : hit); return; }
  const p = selMine();
  // с выбранной пешкой касание только намечает цель: карта остаётся на месте (автор, 25.12.2026), отправить —
  // кнопкой на панели снизу или со страницы клетки
  if (p && !p.walk) { setPendingMove(f); planTo(p, f); return; }
  try { open(fieldPath(f.x, f.y)); } catch { /* вне формата */ }
};
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => view.zoomBy(Number(b.dataset.zoom))));
document.querySelector('[data-fit]').addEventListener('click', () => view.fit());
mountGeoMode({ view, button: document.querySelector('[data-geology]'), account }); // слой геологии — только администратору
mountMapUi({ view, toLord: goLord }); // виньетка, роза ветров и подсказки снизу

// возврат со страницы клетки: /map?at=<код>
const atOf = (search) => { try { const a = new URLSearchParams(search).get('at'); return a ? parseCode(a) : null; } catch { return null; /* неверный код — просто общая карта */ } };
const goTo = (at) => {
  const c = hexCenter(at.x, at.y);
  view.setSelected({ x: at.x, y: at.y });
  view.flyTo(c.X, c.Y, AT_SCALE, true);
};
// роза ветров в меню лорда (js/usermenu.js): /map?lord — сразу к своему лорду; ещё не на карте — к своему домену
const wantsLord = (search) => new URLSearchParams(search).has('lord');
let lordWait = false;
function goLord() {
  autoHome = false;
  if (wantsLord(location.search)) history.replaceState(null, '', '/map');
  const st = pawnsState();
  if (!st.loaded) { lordWait = true; return; } // пешки ещё грузятся: полетим, когда придут (watchPawns ниже)
  lordWait = false;
  const p = myLord(), w = p ? whereIs(p) : null;
  if (!w) { autoHome = true; goHome(true); return; }
  const c = hexCenter(w.x, w.y), o = mapOffset(w.walking ? 0 : p.slot);
  view.flyTo(c.X + o.dx, c.Y + o.dy, Math.max(view.cam.s, 60), true);
}
watchPawns(() => { if (lordWait) goLord(); });
const at = shown ? atOf(location.search) : null;
const startView = () => {
  if (matchMedia('(max-width:760px)').matches) {
    // телефон: материк вытянут вширь, поэтому крупнее — по высоте экрана, с центра материка
    const h = $('map').clientHeight || innerHeight;
    view.flyTo(props.width_yin / 2, props.height_yin / 2, h / props.height_yin, true);
  } else view.fit(true);
};
if (shown && wantsLord(location.search)) { goLord(); if (lordWait) startView(); } // пока пешки грузятся — обычный вид
else if (at) goTo(at);
else startView();

// новый ландшафт (WebGL): строится в фоне, до готовности — прежняя карта
startTerrain(view, world).then((t) => {
  // /map?speed — замер скорости карты на этом устройстве (js/speedtest.js)
  if (shown && new URLSearchParams(location.search).has('speed')) import('./speedtest.js').then((m) => m.speedTest(view, t));
  if (!t) { view.loadGround(); startTreeCells(view, world); return; } // 2D-карта: гексы для деревьев всё равно строим в фоне
  // для проверок из консоли разработчика: данные гексов, сохранение изменений
  window.__world = { store: t.store, updater: t.updater, gl: t.gl, buildMs: t.buildMs, readyMs: t.readyMs };
});

// герб домена под камерой (автор, 26.12.2026): слева, под координатами и погодой, полупрозрачный квадрат с гексом-гербом, пока центр
// экрана в границах домена; нажатие — страница домена. Своих гербов у домов пока нет — гекс пустой.
let armsAt = null;
const domainUnder = (X, Y) => {
  const h = hexAt(X, Y);
  return (view.settlements || []).find((d) => d.box[0] <= X && X <= d.box[2] && d.box[1] <= Y && Y <= d.box[3] && d.runs.some(([y, a, b]) => y === h.y && h.x >= a && h.x <= b));
};
// стоит ниже координат и погоды (автор, 26.12.2026): сразу под блоком #hud, какой бы высоты он ни был
const ARMS_GAP = 8, ARMS_TOP = 12;
const placeArms = (el) => {
  const hud = $('hud'), r = hud?.offsetParent ? hud.getBoundingClientRect() : null, box = el.parentElement.getBoundingClientRect();
  const top = `${Math.round(r && r.height ? r.bottom - box.top + ARMS_GAP : ARMS_TOP)}px`;
  if (el.style.top !== top) el.style.top = top;
};
const showArms = () => {
  const el = $('map-arms');
  if (!el) return;
  const d = shown ? domainUnder(view.cam.x, view.cam.y) : null;
  if (d) placeArms(el);
  const key = d ? `${d.id}:${d.name}:${d.hue}` : null;
  if (key === armsAt) return;
  armsAt = key;
  el.hidden = !d;
  if (!d) return;
  el.href = `/settlement/${d.id}`;
  el.style.setProperty('--arms-hue', d.hue);
  el.title = t('settle.arms', { name: nm(d.name) }); el.setAttribute('aria-label', el.title);
};
setInterval(showArms, 300);
// телефон: в углу — погода и код клетки в центре экрана
let hudKey = '';
// смена языка: заголовок, подпись под курсором, подписи месторождений на карте
onLangChange(() => { if (shown) document.title = t('title.map'); view.onHover(lastHover); hudKey = ''; armsAt = null; view.invalidate(true); renderBar(); });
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
    if (wantsLord(url.search)) goLord();
    else if (a) { autoHome = false; goTo(a); }
    syncPlan(); renderBar();
    loadSettlements(); loadBuilt(); // за время в других разделах могли основать поселения, построить или снести
  },
  hide() { shown = false; view.onHover(null); renderBar(); stepsUpdate(); },
};
}
