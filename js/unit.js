// Лорд игрока на карте: данные с сервера (lord_me), где он сейчас, выбран ли он, приказы.
// Общее для карты (unitmap.js), страницы клетки (unitcell.js) и страниц лорда (lordpage.js). Модуль без DOM.
import { account } from './account.js';
import { marchAt, loadGround, findRoute } from './march.js';

const KEY = 'wor.unit'; // номер выбранного лорда: выбор помнится при переходе между страницами
const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export const isSelected = (lord) => !!lord && store()?.getItem(KEY) === String(lord.id);
export function select(lord) { if (lord) store()?.setItem(KEY, String(lord.id)); else store()?.removeItem(KEY); }

/** Лорд вошедшего игрока или null. at — время получения: дальше дорогу считает сам браузер. */
export async function loadLord() {
  const lord = await account.lord.me();
  return lord && { ...lord, at: performance.now() };
}

/** Где лорд сейчас: { x, y, walking, part, rest, cells, done, to } или null, если его ещё нет на карте. */
export function whereIs(lord) {
  if (!lord?.place) return null;
  const m = marchAt(lord.place, Number(lord.place.sec) + (performance.now() - lord.at) / 1000);
  const [x, y] = m.cells[m.cells.length - 1];
  return { ...m, walking: m.done < m.cells.length - 1, to: { x, y } };
}

/** Дорога от нынешней клетки лорда: см. findRoute. */
export async function routeTo(lord, to) { return findRoute(await loadGround(), whereIs(lord), to); }

/** Идти в клетку. Пока игрок думал, лорд мог уйти дальше по старой дороге: тогда новая считается ещё раз. */
export async function go(lord, to) {
  for (let i = 0; ; i++) {
    const here = whereIs(lord), road = await routeTo(lord, to);
    if (road.code) throw Object.assign(new Error(road.code), { code: road.code });
    try { await account.lord.march([here.x, here.y], road.dirs); return loadLord(); } catch (e) {
      if (e.code !== 'moved' || i) throw e;
      lord = await loadLord();
    }
  }
}
export async function appear(at) { await account.lord.appear([at.x, at.y]); return loadLord(); }
export async function stop() { await account.lord.stop(); return loadLord(); }
