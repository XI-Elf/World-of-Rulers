// TEMP: test build with a fake server for mail (recipient by house) (revert before merge).
(function () {
  var KEY = 'wor.mockmail4';
  var I18N = {"en": {"subject": "First tester, get ready", "body": "Greetings, Ruler!\n\nThe World of Rulers values your contribution to the game and thanks you for your feedback and the work you have done. It offers you the ancient portrait of the Northern King Bars, as well as the portrait of his Queen Irbis.\n\nIf you accept, the portrait of the Northern King Bars will be shown on the map, on the forum and in the rating. You can switch to the portrait of Queen Irbis, or back to your current portrait, at any time on your lord’s page.\n\nKind regards,\nWorld of Rulers"}, "uk": {"subject": "Першому тестеру приготуватися", "body": "Вітаємо Вас, Правителю!\n\nСвіт Правителів цінує ваш внесок у гру, дякує вам за ваш відгук і виконану роботу та пропонує вам давній портрет Північного Короля Барса, а також портрет його Королеви Ірбіс.\n\nЯкщо ви приймете пропозицію, на мапі, на форумі та в рейтингу буде видно портрет Північного Короля Барса. Змінити його на портрет Королеви Ірбіс або повернути нинішній портрет можна будь-коли на сторінці вашого лорда.\n\nЗ повагою,\nWorld of Rulers"}, "ru": {"subject": "Первому тестеру приготовиться", "body": "Приветствуем Вас, Правитель!\n\nМир Правителей ценит ваш вклад в игру, и благодарит вас за ваш отзыв, и проделанную работу, предлагает вам древний портрет Северного Короля Барса, а также портрет его Королевы Ирбис.\n\nЕсли вы примете предложение, на карте, на форуме и в рейтинге будет виден портрет Северного Короля Барса. Сменить его на портрет Королевы Ирбис или вернуть нынешний портрет можно в любое время на странице вашего лорда.\n\nС уважением,\nWorld of Rulers"}};
  var me = { id: 3, name: 'Test Lord', house: 'Preview', sex: 'm', look: '291' };
  var others = [{ id: 7, name: 'Aldric', house: 'Oak', sex: 'm', look: '2a1' }, { id: 8, name: 'Helena', house: 'Ash', sex: 'f', look: '253' }, { id: 9, name: 'Oakes', house: 'Oakley', sex: 'm', look: '233' }, { id: 10, name: 'Brana', house: 'Ashford', sex: 'f', look: '2b2' }];
  var S = JSON.parse(sessionStorage.getItem(KEY) || 'null') || { seq: 2, look: '291', owned: [], mail: [
    { id: 1, from_game: true, to: 3, from: null, subject: I18N.en.subject, body: I18N.en.body, i18n: I18N, offer: { kind: 'portraits', looks: ['x01', 'x02'] }, offer_state: 'pending', sent_at: new Date().toISOString(), read: false, rm_in: false, rm_out: false }] };
  var save = function () { sessionStorage.setItem(KEY, JSON.stringify(S)); };
  localStorage.setItem('wor.session', JSON.stringify({ access_token: 'mock', refresh_token: 'mock', expires_at: Date.now() + 1e10, user: { id: 'u1', email: 'test@example.com' } }));
  var real = window.fetch.bind(window);
  var reply = function (j, status) { return Promise.resolve(new Response(JSON.stringify(j), { status: status || 200, headers: { 'Content-Type': 'application/json' } })); };
  var fail = function (code) { return reply({ message: 'mail: ' + code }, 400); };
  var lordOf = function (id) { if (id === 3) { var o = {}; for (var k in me) o[k] = me[k]; o.look = S.look; return o; } return others.filter(function (c) { return c.id === id; })[0] || null; };
  var row = function (m, full) {
    var box = m.to === 3 ? 'in' : 'out';
    var r = { id: m.id, box: box, from_game: m.from_game, sent_at: m.sent_at, read: m.read, subject: m.subject, i18n: m.i18n || null, offer: m.offer || null, offer_state: m.offer_state || null,
      other: m.from_game && box === 'in' ? null : lordOf(box === 'in' ? m.from : m.to) };
    if (full) r.body = m.body; else r.preview = m.body.replace(/\s+/g, ' ').slice(0, 90);
    return r;
  };
  window.fetch = function (url, o) {
    var u = String(url && url.url || url);
    if (u.indexOf('supabase.co') < 0) return real(url, o);
    var m = /\/rpc\/(\w+)/.exec(u), name = m ? m[1] : '', a = {};
    try { a = JSON.parse(o && o.body || '{}') || {}; } catch (e) { a = {}; }
    var mine = function (x) { return (x.to === 3 && !x.rm_in) || (x.from === 3 && !x.from_game && !x.rm_out); };
    if (name === 'mail_box') return reply(S.mail.filter(function (x) { return a.p_box === 'out' ? x.from === 3 && !x.rm_out : x.to === 3 && !x.rm_in; }).sort(function (p, q) { return q.id - p.id; }).map(function (x) { return row(x, false); }));
    if (name === 'mail_unread') return reply(S.mail.filter(function (x) { return x.to === 3 && !x.rm_in && !x.read; }).length);
    if (name === 'mail_get') { var g = S.mail.filter(function (x) { return x.id === a.p_id && mine(x); })[0]; if (!g) return reply(null); if (g.to === 3) g.read = true; save(); return reply(row(g, true)); }
    if (name === 'mail_send') {
      if (a.p_to === 3) return fail('self');
      if (!lordOf(a.p_to)) return fail('no_recipient');
      if (!String(a.p_body || '').trim()) return fail('empty');
      S.mail.push({ id: ++S.seq, from_game: false, from: 3, to: a.p_to, subject: String(a.p_subject || '').trim(), body: String(a.p_body).trim(), sent_at: new Date().toISOString(), read: false, rm_in: false, rm_out: false }); save();
      return reply(S.seq);
    }
    if (name === 'mail_remove') { S.mail.forEach(function (x) { if (x.id === a.p_id) { if (x.to === 3) x.rm_in = true; if (x.from === 3) x.rm_out = true; } }); save(); return reply(null); }
    if (name === 'mail_answer') {
      var l = S.mail.filter(function (x) { return x.id === a.p_id && x.to === 3 && !x.rm_in; })[0];
      if (!l) return fail('gone');
      if (l.offer_state !== 'pending') return fail('answered');
      if (a.p_accept) { if (S.owned.indexOf(S.look) < 0) S.owned.push(S.look); l.offer.looks.forEach(function (k) { if (S.owned.indexOf(k) < 0) S.owned.push(k); }); S.look = l.offer.looks[0]; }
      l.offer_state = a.p_accept ? 'accepted' : 'declined'; l.read = true; save();
      return reply(row(l, true));
    }
    if (name === 'mail_find') { var q = String(a.p_q || '').trim().replace(/\s+/g, ' ').toLowerCase(); var rank = function (c) { var h = c.house.toLowerCase(), f = (c.name + ' ' + c.house).toLowerCase(); return h === q ? 0 : f === q ? 1 : h.indexOf(q) === 0 ? 2 : c.name.toLowerCase().indexOf(q) === 0 ? 3 : 4; };
      return reply(others.filter(function (c) { return (c.name + ' ' + c.house).toLowerCase().indexOf(q) >= 0; }).sort(function (x, y) { return rank(x) - rank(y); }).map(function (c) { var o = {}; for (var k in c) o[k] = c[k]; o.exact = rank(c) < 2; return o; })); }
    if (name === 'portrait_list') return reply(S.owned.map(function (k) { return { look: k, current: k === S.look }; }));
    if (name === 'portrait_set') { if (S.owned.indexOf(a.p_look) < 0) return fail('not_owned'); S.look = a.p_look; save(); return reply(null); }
    if (name === 'my_characters') return reply([lordOf(3)]);
    if (name === 'lord_me') { var me2 = lordOf(3); me2.created_at = '2026-12-24'; me2.x = null; me2.y = null; me2.walk = null; me2.settlements = []; return reply(me2); }
    if (name === 'lord_page') { var lp = lordOf(a.p_id); if (!lp) return reply(null); var r2 = {}; for (var k2 in lp) r2[k2] = lp[k2]; r2.created_at = '2026-12-24'; r2.mine = a.p_id === 3; r2.settlements = []; return reply(r2); }
    if (name === 'my_pawns') return reply([]);
    if (name === 'pawns_map') return reply({ seq: 0, next: null, pawns: [] });
    if (name === 'settlements_map') return reply({ total: 0, settlements: [] });
    if (name === 'settlement_me') return reply({ lord: true, count: 0, limit: 5, next_at: null });
    if (name === 'world_actions_since') return reply([]);
    if (name === 'world_stats') return reply([{ players: 3, online: 1 }]);
    if (name === 'player_touch') return reply([{ name: 'Test' }]);
    if (name === 'rating_age') return reply([{ place: 1, id: 3, name: me.name, house: me.house, sex: 'm', look: S.look, days: 1, mine: true }]);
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
