// Пешки — персонажи игроков на карте (просьба автора игры, 24.12.2026, образец — Lands of Lords).
// Пешка стоит на одной клетке, в одном из 7 мест её внутреннего гекса (места поля js/fieldslots.js:
// центр и кольцо вокруг него), то есть занимает 1/7 внутреннего гекса. Игрок выбирает свою пешку
// (на поле клетки, в списке персонажей или на общей карте; выбранная подсвечена синим), затем
// нажимает другую точку — пешка переходит туда. Перетаскиванием её можно переставить на другое место
// внутри клетки. Действия на клетке доступны, только если пешка стоит на ней.
// Время в пути, скорость и цена хода — ещё не правила игры: ход мгновенный.
// Положение хранится на сервере (supabase/migrations/0009_pawns.sql); каждый ход попадает в общий журнал
// действий, по нему все игроки видят один и тот же мир (syncActions в js/account.js).
import { fieldSlots, SLOT_R } from './fieldslots.js';
import { account, syncActions } from './account.js';

const SQ3 = Math.sqrt(3);

// 7 мест пешки: 0 — центр, 1…6 — по кругу от востока по часовой стрелке (на поле y идёт вниз).
const RING_ORDER = [[1, 0], [0.5, SQ3 / 2], [-0.5, SQ3 / 2], [-1, 0], [-0.5, -SQ3 / 2], [0.5, -SQ3 / 2]];
const ALL = fieldSlots();
export const PAWN_SLOTS = [[0, 0], ...RING_ORDER].map(([x, y], i) => {
  const sl = ALL.find((s) => Math.abs(s.x - x) < 1e-6 && Math.abs(s.y - y) < 1e-6);
  return { i, x, y, field: sl.id };
});
export const PAWN_COUNT = PAWN_SLOTS.length;

/** Ближайшее место пешки к точке поля (единицы поля, y вниз); null — точка вне внутреннего гекса. */
export function slotNear(x, y) {
  let best = null, bd = Infinity;
  for (const s of PAWN_SLOTS) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return bd <= 0.62 ? best.i : null; // чуть дальше радиуса места (1/√3): попадание по краю тоже считается
}

/**
 * Пешка на общей карте: смещение места от центра гекса в инях (север вверх) и радиус пешки.
 * Гекс карты (радиус 1/√3 иня) уменьшен в √7 раз — 1/7 площади, как на поле; места чуть сдвинуты
 * к центру, чтобы группа из 7 не вылезала за края клетки.
 */
export const MAP_PAWN_R = (1 / SQ3) / Math.sqrt(7);
const MAP_K = (MAP_PAWN_R / SLOT_R) * 0.88;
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
const state = { pawns: [], mine: [], loaded: false, error: null };
const listeners = new Set();
let loading = null, follower = null, again = false;

async function reload() {
  if (loading) { again = true; return loading; }
  loading = (async () => {
    try {
      const [m, mine] = await Promise.all([account.pawns.map(), account.pawns.mine()]);
      Object.assign(state, { pawns: m.pawns || [], mine: mine || [], loaded: true, error: null });
      startFollow(Number(m.seq) || 0);
    } catch (e) { state.error = e; }
    for (const fn of listeners) { try { fn(state); } catch { /* ошибка подписчика */ } }
  })();
  await loading;
  loading = null;
  if (again) { again = false; return reload(); }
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
    if (!listeners.size && follower) { follower.stop(); follower = null; }
  }, { once: true });
  if (state.loaded) fn(state);
  reload();
}
export const pawnsState = () => state;
export const pawnById = (id) => state.mine.find((p) => p.id === id) || state.pawns.find((p) => p.id === id) || null;
export const pawnsAt = (x, y) => state.pawns.filter((p) => p.x === x && p.y === y);
/** Свой лорд (первый персонаж — им основывают поселения, как на сервере). */
export const myLord = () => state.mine[0] || null;

/** Переставить свою пешку: на клетку (x, y), на место slot (null — первое свободное). Сразу показывает новое место. */
export async function movePawn(id, x, y, slot = null) {
  const before = JSON.stringify(state);
  const patch = (list) => list.map((p) => (p.id === id ? { ...p, x, y, slot: slot ?? p.slot ?? 0 } : p));
  state.mine = patch(state.mine);
  const me = state.mine.find((p) => p.id === id);
  state.pawns = state.pawns.some((p) => p.id === id) ? patch(state.pawns) : me ? [...state.pawns, me] : state.pawns;
  for (const fn of listeners) fn(state);
  try {
    const r = await account.pawns.move(id, x, y, slot);
    await reload();
    return r;
  } catch (e) {
    Object.assign(state, JSON.parse(before));
    for (const fn of listeners) fn(state);
    throw e;
  }
}
