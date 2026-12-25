// Переходы персонажей по карте: шаги, время, положение в пути. Модуль без зависимостей: его выполняют функция
// `march` на сервере, браузер (js/route.js, js/pawns.js) и тесты в node. Где остановится прерванный переход,
// считает и база: private.march_stop (миграция 0012) — менять вместе.
import { GROUND } from './domainshape.js';

/** Секунд на одну клетку ровной земли (между соседними гексами): 3 — правило автора, 25.12.2026. */
export const STEP_SEC = 3;
/** Во сколько раз дольше идти на клетку: ровная земля; горы, болото, русло; река, озеро. В море хода нет. */
export const COSTS = [1, 2, 4];
const COST = []; // по коду местности
COST[GROUND.GOOD] = 1; COST[GROUND.ROUGH] = 2; COST[GROUND.INLAND] = 4;
export const costOf = (ground) => COST[ground] ?? 0;

// Направления 0–5: В, СВ, СЗ, З, ЮЗ, ЮВ — сдвиг для чётного и нечётного ряда (как в js/coords.js).
export const DIRS = [[[1, 0], [1, 0]], [[0, 1], [1, 1]], [[-1, 1], [0, 1]], [[-1, 0], [-1, 0]], [[-1, -1], [0, -1]], [[0, -1], [1, -1]]];
export function stepTo(x, y, dir) { const [dx, dy] = DIRS[dir][((y % 2) + 2) % 2]; return [x + dx, y + dy]; }

/**
 * Проверяет дорогу (цифры направлений 0–5) по местности и записывает её для базы: буква на шаг,
 * a–f — ровная земля, g–l — трудная, m–r — вода. Длина не ограничена (автор, 24.12.2026).
 * Возвращает { path, x, y, cost } или { code }.
 */
export function checkRoute(ground, x, y, dirs) {
  if (typeof dirs !== 'string' || !/^[0-5]+$/.test(dirs)) return { code: 'bad_request' };
  const path = [];
  let cost = 0;
  for (const d of dirs) {
    [x, y] = stepTo(x, y, Number(d));
    const c = costOf(ground.at(x, y));
    if (!c) return { code: 'sea' };
    path.push(String.fromCharCode(97 + Number(d) + 6 * COSTS.indexOf(c)));
    cost += c;
  }
  return { path: path.join(''), x, y, cost };
}

/** Разбор записанной дороги: cells — все клетки, ends[i] — секунда прихода на клетку i, sec — весь путь. */
export function readRoad({ x, y, path }) {
  const cells = [[x, y]], ends = [0];
  for (let i = 0; i < path.length; i++) {
    const code = path.charCodeAt(i) - 97;
    cells.push(stepTo(...cells[i], code % 6));
    ends.push(ends[i] + COSTS[Math.floor(code / 6)] * STEP_SEC);
  }
  return { cells, ends, sec: ends[path.length] };
}

/** Где идущий через sec секунд после выхода: последняя пройденная клетка done и доля следующего шага part. */
export function roadAt({ cells, ends }, sec) {
  let a = 0, b = ends.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (ends[m] <= sec) a = m; else b = m - 1; }
  return { x: cells[a][0], y: cells[a][1], done: a, part: a < cells.length - 1 ? Math.max(0, sec - ends[a]) / (ends[a + 1] - ends[a]) : 0 };
}
