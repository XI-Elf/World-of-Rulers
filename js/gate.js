// TEMP: test build with a fake server for pawns (revert before merge).
(function () {
  var KEY = 'wor.mock';
  var S = JSON.parse(sessionStorage.getItem(KEY) || 'null') || { seq: 100, actions: [], chars: [
    { id: 1, name: 'Eleonora', house: 'Bauglir', sex: 'f', look: '253', x: null, y: null, slot: null, mine: true },
    { id: 2, name: 'Aldric', house: 'Bauglir', sex: 'm', look: '2a1', x: null, y: null, slot: null, mine: true },
    { id: 7, name: 'Bor', house: 'Oak', sex: 'm', look: '241', x: 1490, y: 1365, slot: 2, mine: false }] };
  var save = function () { sessionStorage.setItem(KEY, JSON.stringify(S)); };
  localStorage.setItem('wor.session', JSON.stringify({ access_token: 'mock', refresh_token: 'mock', expires_at: Date.now() + 1e10, user: { id: 'u1', email: 'test@example.com' } }));
  var real = window.fetch.bind(window);
  var reply = function (j, status) { return Promise.resolve(new Response(JSON.stringify(j), { status: status || 200, headers: { 'Content-Type': 'application/json' } })); };
  window.fetch = function (url, o) {
    var u = String(url && url.url || url);
    if (u.indexOf('supabase.co') < 0) return real(url, o);
    var m = /\/rpc\/(\w+)/.exec(u), name = m ? m[1] : '', a = {};
    try { a = JSON.parse(o && o.body || '{}') || {}; } catch (e) { a = {}; }
    var placed = S.chars.filter(function (c) { return c.x != null; });
    if (name === 'pawns_map') return reply({ seq: S.seq, pawns: placed });
    if (name === 'my_pawns') return reply(S.chars.filter(function (c) { return c.mine; }));
    if (name === 'pawn_move') {
      var c = S.chars.filter(function (q) { return q.id === a.p_character; })[0];
      if (!c || !c.mine) return reply({ message: 'pawn: not_yours' }, 400);
      var slot = a.p_slot;
      if (slot == null) { for (slot = 0; slot < 7; slot++) if (!S.chars.some(function (q) { return q !== c && q.x === a.p_x && q.y === a.p_y && q.slot === slot; })) break; if (slot > 6) slot = 0; }
      c.x = a.p_x; c.y = a.p_y; c.slot = slot; S.seq++; S.actions.push({ id: S.seq, player: 'Test', kind: 'pawn.move', payload: { c: c.id, x: c.x, y: c.y, s: slot }, created_at: new Date().toISOString() }); save();
      return reply({ x: c.x, y: c.y, slot: slot });
    }
    if (name === 'world_actions_since') return reply(S.actions.filter(function (q) { return q.id > (a.p_after || 0); }));
    if (name === 'settlements_map') return reply({ total: 0, settlements: [] });
    if (name === 'settlement_me') return reply({ lord: true, count: 0, limit: 5, next_at: null });
    if (name === 'my_characters') return reply(S.chars.filter(function (q) { return q.mine; }));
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
  var s = null;
  try { s = JSON.parse(localStorage.getItem('wor.session') || 'null'); } catch (e) { s = null; } // ключ — SESSION_KEY в account.js
  if (!s || !s.refresh_token) location.replace('/?next=' + encodeURIComponent(location.pathname + location.search));
})();
