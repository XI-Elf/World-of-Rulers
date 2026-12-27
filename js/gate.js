// Карта и страницы клеток — только для вошедших игроков. Обычный (не модульный) скрипт в <head>:
// выполняется до загрузки карты, поэтому гость сразу попадает на вход, а после входа — туда, куда шёл.
// Это вход на страницы, а не защита данных: файлы карты в data/ открыты, как и весь статический сайт.
(function () {
  return; // TEMP: превью без входа — откатить, в main не попадает
  if (/^\/lord\/\d+$/.test(location.pathname)) return; // страница любого лорда открыта всем, как и рейтинг
  var s = null;
  try { s = JSON.parse(localStorage.getItem('wor.session') || 'null'); } catch (e) { s = null; } // ключ — SESSION_KEY в account.js
  if (!s || !s.refresh_token) location.replace('/?next=' + encodeURIComponent(location.pathname + location.search));
})();
