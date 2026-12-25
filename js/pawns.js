// Пешки — персонажи игроков на карте (просьба автора игры, 24.12.2026, образец — Lands of Lords).
// Пешка стоит на одной клетке, в одном из 19 мест её гекса (места поля js/fieldslots.js: центр, кольцо вокруг него и,
// по просьбе автора 25.12.2026, внешнее кольцо), то есть занимает 1/7 внутреннего гекса. Игрок выбирает свою пешку
// (на поле клетки, в списке персонажей или на общей карте; выбранная подсвечена синим), затем
// открывает другую клетку или нажимает её на карте — пешка идёт туда. Перетаскиванием её можно сразу переставить
// на другое место внутри клетки, а за грань гекса — отправить на соседний (js/cell.js). Действия на клетке доступны, только если пешка стоит на ней.
// Переход занимает время, его длина не ограничена; в пути пешки на карте нет (правила автора, 24.12.2026):
// дорогу видит только её игрок. Отменённый переход оставляет её там, куда она дошла.
// Положение хранится на сервере (supabase/migrations/0009_pawns.sql, 0013_march.sql); каждый ход попадает в общий
// журнал действий, по нему все игроки видят один и тот же мир (syncActions в js/account.js).
import { fieldSlots, SLOT_R } from './fieldslots.js';
import { hexCenter } from './coords.js';
import { account, syncActions } from './account.js';
import { readRoad, roadAt } from '../supabase/functions/_shared/march.js';
import { routeTo } from './march.js';

const SQ3 = Math.sqrt(3);

// 19 мест пешки: 0 — центр, 1…6 — внутреннее кольцо, 7…18 — внешнее; каждое кольцо — от востока по часовой стрелке
// (на поле y идёт вниз). Номера хранит сервер: не менять.
const turn = (s) => (Math.atan2(s.y, s.x) + 2 * Math.PI + 1e-9) % (2 * Math.PI);
export const PAWN_SLOTS = fieldSlots().sort((a, b) => a.ring - b.ring || turn(a) - turn(b)).map((s, i) => ({ i, x: s.x, y: s.y, ring: s.ring, field: s.id }));
export const PAWN_COUNT = PAWN_SLOTS.length;

const AXES = [[1, 0], [0.5, SQ3 / 2], [-0.5, SQ3 / 2]]; // направления граней гекса места
/** Место пешки под точкой поля (единицы поля, y вниз); null — точка за внешней гранью гекса. */
export function slotNear(x, y) {
  const s = PAWN_SLOTS.find((q) => AXES.every(([ax, ay]) => Math.abs((x - q.x) * ax + (y - q.y) * ay) <= 0.5 + 1e-9));
  return s ? s.i : null;
}

// Соседи клетки по кругу от востока по часовой стрелке: ключи neighbor() из js/coords.js.
const SIDES = ['E', 'SE', 'SW', 'W', 'NW', 'NE'];
/** В какую сторону от середины гекса лежит точка поля: ключ соседа. */
export const sideOf = (x, y) => SIDES[(Math.round(Math.atan2(y, x) / (Math.PI / 3)) + 6) % 6];

/**
 * Пешка на общей карте: смещение места от центра гекса в инях (север вверх) и радиус гекса, где она встанет.
 * Все 19 мест поля уменьшены так, чтобы и внешние оставались внутри клетки.
 */
export const MAP_PAWN_R = (1 / SQ3) / Math.sqrt(7);
const MAP_K = 0.193;
export const mapOffset = (slot) => { const s = PAWN_SLOTS[slot] ?? PAWN_SLOTS[0]; return { dx: s.x * MAP_K, dy: -s.y * MAP_K }; };

/** Где на поле рисовать пешки клетки: у нескольких на одном месте — лёгкий сдвиг, чтобы были видны все. */
export function layoutOnField(list) {
  const by = new Map();
  for (const p of [...list].sort((a, b) => a.id - b.id)) { const k = p.slot ?? 0; by.set(k, [...(by.get(k) || []), p]); }
  const out = [];
  for (const [slot, ps] of by) {
    const s = PAWN_SLOTS[slot] ?? PAWN_SLOTS[0];
    ps.forEach((p, k) => out.push({ pawn: p, x: s.x + k * 0.12, y: s.y - k * 0.08 }));
  }
  return out;
}

// ---------- выбранная пешка: помнится в пределах вкладки браузера (переход клетка → карта не сбрасывает) ----------
const SEL_KEY = 'wor-pawn';
const selListeners = new Set();
let selected = (() => { try { return Number(sessionStorage.getItem(SEL_KEY)) || null; } catch { return null; } })();
export const selectedPawn = () => selected;
export function selectPawn(id) {
  if ((id || null) !== selected) setPendingMove(null);
  selected = id || null;
  try { selected ? sessionStorage.setItem(SEL_KEY, String(selected)) : sessionStorage.removeItem(SEL_KEY); } catch { /* без хранилища */ }
  for (const fn of selListeners) { try { fn(selected); } catch { /* ошибка подписчика */ } }
}
// клетка, куда игрок собрался вести выбранную пешку (нажал её на общей карте): к ней на карте — путь огоньками
const TO_KEY = 'wor-pawn-to';
let pending = (() => { try { return JSON.parse(sessionStorage.getItem(TO_KEY) || 'null'); } catch { return null; } })();
export const pendingMove = () => pending;
export function setPendingMove(to) {
  pending = to ? { x: to.x, y: to.y } : null;
  try { pending ? sessionStorage.setItem(TO_KEY, JSON.stringify(pending)) : sessionStorage.removeItem(TO_KEY); } catch { /* без хранилища */ }
}

/** fn(id) после каждой смены выбора; signal снимает подписку. */
export function onSelect(fn, signal) {
  selListeners.add(fn);
  signal?.addEventListener('abort', () => selListeners.delete(fn), { once: true });
}

// ---------- общие данные: все пешки на карте и свои персонажи, обновляются по общему журналу ----------
// pawns — стоящие на карте; mine — свои, у идущей walk — дорога и секунды в пути по часам сервера на момент at.
const state = { pawns: [], mine: [], loaded: false, error: null, at: 0 };
const listeners = new Set();
let loading = null, follower = null, again = false, timer = null;
const tell = () => { for (const fn of listeners) { try { fn(state); } catch (e) { console.error(e); } } };

export async function reload() {
  if (loading) { again = true; return loading; }
  loading = (async () => {
    try {
      const [m, mine] = await Promise.all([account.pawns.map(), account.pawns.mine()]);
      Object.assign(state, { pawns: m.pawns || [], mine: mine || [], loaded: true, error: null, at: performance.now() });
      startFollow(Number(m.seq) || 0);
      wakeAt(m.next);
    } catch (e) { state.error = e; }
    tell();
  })();
  await loading;
  loading = null;
  if (again) { again = false; return reload(); }
}

/** Прибытия в журнал не попадают: к ближайшему (через next секунд) положение запрашивается снова. */
function wakeAt(next) {
  clearTimeout(timer);
  if (next == null || !listeners.size) return;
  timer = setTimeout(() => { if (listeners.size) reload(); }, Math.min(Math.max(Number(next), 1) * 1000 + 300, 3600e3));
}

function startFollow(seq) {
  if (follower || !listeners.size) return;
  follower = syncActions(account, (rows) => { if (rows.some((r) => r.kind === 'pawn.move')) reload(); }, { after: seq });
}

/** Подписка на пешки: fn(state) сразу (если уже загружены) и после каждого изменения; signal — отписка. */
export function watchPawns(fn, signal) {
  listeners.add(fn);
  signal?.addEventListener('abort', () => {
    listeners.delete(fn);
    if (!listeners.size) { clearTimeout(timer); if (follower) { follower.stop(); follower = null; } }
  }, { once: true });
  if (state.loaded) fn(state);
  reload();
}
export const pawnsState = () => state;
export const minePawn = (id) => state.mine.find((p) => p.id === id) || null;
export const pawnsAt = (x, y) => state.pawns.filter((p) => p.x === x && p.y === y);
/** Свой лорд (первый персонаж — им основывают поселения, как на сервере). */
export const myLord = () => state.mine[0] || null;

const roads = new WeakMap(); // walk -> разобранная дорога
/**
 * Где своя пешка сейчас: null — ещё не на карте; стоит — { x, y }; идёт — { walking, x, y (клетка пути), next, part,
 * to, left (секунд осталось), road, done }. at — performance.now() на момент ответа сервера.
 */
export function whereIs(p, at = state.at) {
  if (!p || p.x == null) return null;
  if (!p.walk) return { x: p.x, y: p.y, walking: false };
  let road = roads.get(p.walk);
  if (!road) { road = readRoad(p.walk); roads.set(p.walk, road); }
  const sec = Number(p.walk.sec) + (performance.now() - at) / 1000, now = roadAt(road, sec);
  return { ...now, walking: true, next: road.cells[now.done + 1] ?? null, to: { x: p.x, y: p.y }, left: Math.max(0, road.sec - sec), road };
}

/**
 * Точки пешек для миникарт: [{ id, X, Y, sel }] в инях. Стоящие — все, каждая на своём месте клетки; из идущих — только
 * свои, там, где они сейчас (чужих в пути сервер не присылает). Выбранная — последней, поверх остальных.
 */
export function pawnDots(st = state, sel = selected) {
  const out = st.pawns.map((p) => { const c = hexCenter(p.x, p.y), o = mapOffset(p.slot); return { id: p.id, X: c.X + o.dx, Y: c.Y + o.dy, sel: !!p.mine && p.id === sel }; });
  for (const p of st.mine) {
    if (!p.walk) continue;
    const at = whereIs(p, st.at), a = hexCenter(at.x, at.y), b = at.next ? hexCenter(...at.next) : a;
    out.push({ id: p.id, X: a.X + (b.X - a.X) * at.part, Y: a.Y + (b.Y - a.Y) * at.part, sel: p.id === sel });
  }
  return out.sort((a, b) => a.sel - b.sel);
}

/** Переставить свою пешку на другое место slot той же клетки. Сразу показывает новое место. */
export async function movePawn(id, slot) {
  const me = minePawn(id), old = { mine: state.mine, pawns: state.pawns };
  const patch = (list) => list.map((p) => (p.id === id ? { ...p, slot } : p));
  state.mine = patch(old.mine); state.pawns = patch(old.pawns);
  tell();
  try { await account.pawns.move(id, me.x, me.y, slot); } catch (e) { Object.assign(state, old); tell(); throw e; }
  await reload();
}
/** Отправить пешку в клетку to по дороге road (js/march.js routeTo); успела сдвинуться в другой вкладке — дорога ищется заново (reroute: false — отказ: шаг на соседний гекс не должен стать дальним). */
export async function marchPawn(id, to, road, reroute = true) {
  const me = minePawn(id);
  try { await account.pawns.march(id, [me.x, me.y], road.dirs); } catch (e) {
    await reload();
    const now = minePawn(id);
    if (!reroute || e.code !== 'pawn_moved' || !now || now.walk) throw e;
    const anew = await routeTo(now, to);
    if (anew.code) throw Object.assign(new Error(anew.code), { code: `pawn_${anew.code}` });
    await account.pawns.march(id, [now.x, now.y], anew.dirs);
  }
  await reload();
}
export async function appearPawn(id, at) { await account.pawns.appear(id, [at.x, at.y]); await reload(); }
export async function stopPawn(id) { await account.pawns.stop(id); await reload(); }
