// Переходы лорда по карте: шаги, время, положение в пути. Модуль без зависимостей: его выполняют функция
// `march` на сервере, браузер (js/march.js) и тесты в node. То же положение в базе считает private.lord_cell
// (миграция 0007) — менять вместе.
import { GROUND } from './domainshape.js';

/** Секунд на одну клетку ровной земли: 1 инь = 33,33 м, пешком 5 км/ч. */
export const STEP_SEC = 24;
/** Самый длинный переход за один приказ, шагов. */
export const MAX_STEPS = 2000;
/** Во сколько раз дольше идти на клетку: ровная земля; горы, болото, русло; река, озеро. В море хода нет. */
export const COSTS = [1, 2, 4];
export const costOf = (ground) => ({ [GROUND.GOOD]: 1, [GROUND.ROUGH]: 2, [GROUND.INLAND]: 4 })[ground] ?? 0;

// Направления 0–5: В, СВ, СЗ, З, ЮЗ, ЮВ — сдвиг для чётного и нечётного ряда (как в js/coords.js).
const DIRS = [[[1, 0], [1, 0]], [[0, 1], [1, 1]], [[-1, 1], [0, 1]], [[-1, 0], [-1, 0]], [[-1, -1], [0, -1]], [[0, -1], [1, -1]]];
export function stepTo(x, y, dir) { const [dx, dy] = DIRS[dir][((y % 2) + 2) % 2]; return [x + dx, y + dy]; }

/**
 * Проверяет дорогу (цифры направлений 0–5) по местности и записывает её для базы: буква на шаг,
 * a–f — ровная земля, g–l — трудная, m–r — вода. Возвращает { path, x, y, cost } или { code }.
 */
export function checkRoute(ground, x, y, dirs) {
  if (typeof dirs !== 'string' || !/^[0-5]+$/.test(dirs)) return { code: 'bad_request' };
  if (dirs.length > MAX_STEPS) return { code: 'far' };
  let path = '', cost = 0;
  for (const d of dirs) {
    [x, y] = stepTo(x, y, Number(d));
    const c = costOf(ground.at(x, y));
    if (!c) return { code: 'sea' };
    path += String.fromCharCode(97 + Number(d) + 6 * COSTS.indexOf(c));
    cost += c;
  }
  return { path, x, y, cost };
}

/**
 * Где лорд через sec секунд после выхода. Возвращает клетку (x, y), сколько шагов пройдено, долю следующего
 * шага, остаток пути в секундах и все клетки дороги.
 */
export function marchAt({ x, y, path }, sec) {
  const cells = [[x, y]];
  let left = Math.max(0, sec) / STEP_SEC, done = 0, part = 0, rest = 0, going = true;
  for (let i = 0; i < path.length; i++) {
    const code = path.charCodeAt(i) - 97, cost = COSTS[Math.floor(code / 6)];
    cells.push(stepTo(...cells[i], code % 6));
    if (going && left >= cost) { left -= cost; done++; } else if (going) { part = left / cost; rest = cost - left; going = false; } else rest += cost;
  }
  return { x: cells[done][0], y: cells[done][1], done, part, rest: rest * STEP_SEC, cells };
}
