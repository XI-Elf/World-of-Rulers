// «Игрок в сети»: на страницах игры вошедший игрок раз в минуту отмечается на сервере (player_touch),
// пока вкладка видна. По этим отметкам начальная страница считает игроков в сети (за последние 5 минут).
import { account } from './account.js';

const EVERY = 60_000;
let timer = null;
async function beat() {
  timer = null;
  if (account.session && document.visibilityState !== 'hidden') { try { await account.touch(); } catch { /* next minute */ } }
  timer = setTimeout(beat, EVERY);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && account.session) { clearTimeout(timer); beat(); }
});
beat();
