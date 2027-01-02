// TEMP: test build with a fake server for pawns (revert before merge).
(function () {
  var KEY = 'wor.mock2';
  var S = JSON.parse(sessionStorage.getItem(KEY) || 'null') || { seq: 100, actions: [], t0: Date.now(), chars: [
    { id: 1, name: 'Helga', house: 'Bauglir', sex: 'f', look: '253', x: 1490, y: 1365, slot: 0, mine: true },
    { id: 2, name: 'Aldric', house: 'Bauglir', sex: 'm', look: '2a1', x: 1490, y: 1365, slot: 3, mine: true, walk: { x: 1484, y: 1365, path: 'aaaaaa' } },
    { id: 7, name: 'Bor', house: 'Oak', sex: 'm', look: '241', x: 1490, y: 1365, slot: 2, mine: false }] };
  var save = function () { sessionStorage.setItem(KEY, JSON.stringify(S)); };
  localStorage.setItem('wor.session', JSON.stringify({ access_token: 'mock', refresh_token: 'mock', expires_at: Date.now() + 1e10, user: { id: 'u1', email: 'test@example.com' } }));
  var real = window.fetch.bind(window);
  var reply = function (j, status) { return Promise.resolve(new Response(JSON.stringify(j), { status: status || 200, headers: { 'Content-Type': 'application/json' } })); };
  var walkOf = function (c) { if (!c.walk) return null; var sec = ((Date.now() - S.t0) / 1000) % 18; return { x: c.walk.x, y: c.walk.y, path: c.walk.path, sec: sec }; };
  var pub = function (c) { var o = {}; for (var k in c) o[k] = c[k]; o.walk = walkOf(c); return o; };
  window.fetch = function (url, o) {
    var u = String(url && url.url || url);
    if (u.indexOf('supabase.co') < 0) return real(url, o);
    var m = /\/rpc\/(\w+)/.exec(u), name = m ? m[1] : '', a = {};
    try { a = JSON.parse(o && o.body || '{}') || {}; } catch (e) { a = {}; }
    if (u.indexOf('/functions/v1/march') >= 0) return reply({ ok: true });
    if (name === 'pawns_map') return reply({ seq: S.seq, next: null, pawns: S.chars.filter(function (c) { return c.x != null && !c.walk; }) });
    if (name === 'my_pawns') return reply(S.chars.filter(function (c) { return c.mine; }).map(pub));
    if (name === 'pawn_move') {
      var c = S.chars.filter(function (q) { return q.id === a.p_character; })[0];
      if (!c || !c.mine) return reply({ message: 'pawn: not_yours' }, 400);
      c.slot = a.p_slot; S.seq++; S.actions.push({ id: S.seq, player: 'Test', kind: 'pawn.move', payload: { c: c.id }, created_at: new Date().toISOString() }); save();
      return reply({ x: c.x, y: c.y, slot: c.slot });
    }
    if (name === 'world_actions_since') return reply(S.actions.filter(function (q) { return q.id > (a.p_after || 0); }));
    if (name === 'settlements_map') return reply({ total: 1, settlements: [{ id: 5, name: 'Bauglirstead', x: 1492, y: 1367, mine: true, level: 1, runs: [] }] });
    if (name === 'tokens_me') return reply({ balance: 10000, minute: 1 });
    if (name === 'lord_set_name') { S.chars[0].name = a.p_name; save(); return reply(null); }
    if (name === 'settlement_me') return reply({ lord: true, count: 0, limit: 5, next_at: null });
    if (name === 'lord_me') return reply({ id: 1, name: 'Helga', house: 'Bauglir', sex: 'f', look: '253', x: 1490, y: 1365, walk: null, settlements: [] });
    if (name === 'my_characters') return reply(S.chars.filter(function (q) { return q.mine; }));
    if (name === 'names_fine' || name === 'my_names_fine') return reply(true);
    if (name === 'cell_log') return reply([]);
    if (name === 'world_stats') return reply([{ players: 2, online: 1 }]);
    if (name === 'player_touch') return reply([{ name: 'Test' }]);
    return reply([]);
  };
  save();
})();
// Карта и страницы клеток — только для вошедших игроков. Обычный (не модульный) скрипт в <head>:
// выполняется до загрузки карты, поэтому гость сразу попадает на вход, а после входа — туда, куда шёл.
// Это вход на страницы, а не защита данных: файлы карты в data/ открыты, как и весь статический сайт.
(function () {
  if (/^\/lord\/\d+$/.test(location.pathname)) return; // страница любого лорда открыта всем, как и рейтинг
  var s = null;
  try { s = JSON.parse(localStorage.getItem('wor.session') || 'null'); } catch (e) { s = null; } // ключ — SESSION_KEY в account.js
  if (!s || !s.refresh_token) location.replace('/?next=' + encodeURIComponent(location.pathname + location.search));
})();
