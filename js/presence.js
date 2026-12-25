// «Игрок в сети»: на страницах игры вошедший игрок раз в минуту отмечается на сервере (player_touch),
// пока вкладка видна. По этим отметкам начальная страница считает игроков в сети (за последние 5 минут).
import { account } from './account.js';

// Сессия кончилась (или игрок вышел в другой вкладке): со страниц игры — на вход, с возвратом сюда же.
// Страницы с <body data-open> (форум, начальная страница) гость читает дальше.
// «Выйти» в меню лорда (js/usermenu.js) само ведёт на начальную страницу: data-leaving.
const toSignIn = () => 'open' in document.body.dataset || 'leaving' in document.body.dataset || location.replace('/?next=' + encodeURIComponent(location.pathname + location.search));
account.onChange((s) => { if (!s) toSignIn(); });
addEventListener('storage', (e) => { if (e.key === 'wor.session' && !e.newValue) toSignIn(); });

const EVERY = 60_000;
let timer = null;
async function beat() {
  timer = null;
  if (account.session && document.visibilityState !== 'hidden') { try { await account.touch(); } catch (e) { if (e.code === 'signed_out') { await account.signOut(); return; } /* иначе — через минуту */ } }
  timer = setTimeout(beat, EVERY);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && account.session) { clearTimeout(timer); beat(); }
});
beat();
