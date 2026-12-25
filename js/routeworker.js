// Поиск дороги в отдельном потоке: длинный путь считается секунды, страница при этом не замирает.
// Сообщение { id, from, to } — ответ { id, road } (см. findRoute в js/route.js); road.code 'offline' — нет данных местности.
import { loadGround, findRoute } from './route.js';

onmessage = async ({ data: { id, from, to } }) => {
  let road;
  try { road = findRoute(await loadGround(), from, to); } catch { road = { code: 'offline' }; }
  postMessage({ id, road });
};
