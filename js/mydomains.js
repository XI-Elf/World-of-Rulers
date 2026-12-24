// «Мои владения» на общей карте: поселения вошедшего игрока (флаг mine из settlements_map)
// по порядку основания и прямоугольник, который показывает домен целиком. Модуль без DOM.
import { boundsOf } from './settlements.js';
import { hexCenter } from './coords.js';

/** Поселения вошедшего игрока, от первого основанного. */
export const mySettlements = (list) => (list || []).filter((s) => s.mine).sort((a, b) => a.id - b.id);

/** Что показать для поселения: весь домен, а без контура — клетку-центр с запасом в район хутора. */
export function viewOf(s) {
  if (s.runs && s.runs.length) return boundsOf(s.runs);
  const c = hexCenter(s.x, s.y);
  return [c.X - 24, c.Y - 24, c.X + 24, c.Y + 24];
}
