// Аккаунты игроков и общий журнал действий (клиент). Принцип как в Amber Tails:
// email и пароль хранит Supabase Auth, аккаунт создаёт серверная функция `signup` (защита от ботов),
// вход, выход и «Забыл пароль» — запросы к Supabase Auth, данные игры — только через функции базы.
// Модуль без DOM и без библиотек: всё через fetch, поэтому проверяется тестами в node (createAccount({ fetch, storage })).
import { SERVER_URL, SERVER_KEY } from './serverconfig.js';

const SESSION_KEY = 'wor.session';

/** Ошибка с кодом; текст на языке игрока даёт accountError(code) из accountstrings.js. */
export class AccountError extends Error {
  constructor(code, status = 0) { super(code); this.code = code; this.status = status; }
}

// Ответы Supabase Auth → наши коды.
function authCode(status, j) {
  const m = String(j?.error_code || j?.code || j?.error || j?.msg || j?.message || '').toLowerCase();
  if (m.includes('invalid_credentials') || m.includes('invalid login') || m === 'invalid_grant') return 'bad_login';
  if (m.includes('rate') || status === 429) return 'rate';
  if (m.includes('weak') || m.includes('password')) return 'bad_password';
  if (m.includes('same_password')) return 'same_password';
  if (status === 401 || status === 403) return 'signed_out';
  return 'server';
}

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export function createAccount({ url = SERVER_URL, key = SERVER_KEY, fetch: fetchFn, storage, now = () => Date.now() } = {}) {
  const f = (...args) => (fetchFn ?? globalThis.fetch)(...args); // the page's fetch at call time
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : memoryStorage());
  const base = url.replace(/\/+$/, '');
  const listeners = new Set();
  let session = null;
  try { session = JSON.parse(store.getItem(SESSION_KEY) || 'null'); } catch { session = null; }
  let refreshing = null;
  let rules = null; // { at, answer } — правила хозяйства, одни на всех: спрашиваются раз в 10 минут, а не на каждом гексе
  const warmed = new Map(); // серверная функция → когда её будили

  const configured = () => !!(base && key);
  const need = () => { if (!configured()) throw new AccountError('not_configured'); };
  const emit = () => { for (const fn of listeners) { try { fn(session); } catch { /* listener error */ } } };

  function save(s) {
    session = s;
    if (s) store.setItem(SESSION_KEY, JSON.stringify(s)); else store.removeItem(SESSION_KEY);
    emit();
  }
  // Ответ Supabase Auth с токенами → наша сессия (expires_at в мс).
  const fromToken = (j) => ({
    access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: j.expires_at ? j.expires_at * 1000 : now() + (j.expires_in || 3600) * 1000,
    user: j.user ? { id: j.user.id, email: j.user.email } : session?.user ?? null,
  });

  async function call(path, { method = 'POST', body, token, query = '' } = {}) {
    need();
    let r;
    try {
      r = await f(`${base}${path}${query}`, {
        method,
        headers: token ? { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${token}` } : { 'Content-Type': 'application/json', apikey: key },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch { throw new AccountError('offline'); }
    const text = await r.text();
    let j = null;
    try { j = text ? JSON.parse(text) : null; } catch { j = null; }
    return { ok: r.ok, status: r.status, j };
  }

  async function refresh() {
    if (!session?.refresh_token) return null;
    if (!refreshing) refreshing = (async () => {
      const { ok, status, j } = await call('/auth/v1/token', { query: '?grant_type=refresh_token', body: { refresh_token: session.refresh_token } });
      if (!ok) { if (status === 400 || status === 401) save(null); throw new AccountError(status === 400 || status === 401 ? 'signed_out' : authCode(status, j), status); }
      save(fromToken(j));
      return session;
    })().finally(() => { refreshing = null; });
    return refreshing;
  }

  /** Действующий токен игрока (обновляется за минуту до конца) или null. */
  async function token() {
    if (!session) return null;
    if (session.expires_at - now() < 60_000) await refresh();
    return session?.access_token ?? null;
  }

  // auth: true — только вошедший игрок; 'maybe' — открыто всем, но вошедшего сервер узнаёт.
  async function rpc(name, args = {}, { auth = false } = {}) {
    const t = auth === 'maybe' ? await token().catch(() => null) : auth ? await token() : null;
    if (auth === true && !t) throw new AccountError('signed_out');
    const { ok, status, j } = await call(`/rest/v1/rpc/${name}`, { body: args, token: t || undefined });
    if (ok) return j;
    const msg = String(j?.message || '');
    if (status === 401 || msg.includes('not signed in')) throw new AccountError('signed_out', status);
    const forum = /^(?:forum|rename|edit): (\w+)$/.exec(msg);
    if (forum) throw new AccountError(forum[1], status);
    const pawn = /^pawn: (\w+)$/.exec(msg);
    if (pawn) throw new AccountError(`pawn_${pawn[1]}`, status);
    const mail = /^mail: (\w+)$/.exec(msg);
    if (mail) throw new AccountError(`mail_${mail[1]}`, status);
    const eco = /^economy: (\w+)$/.exec(msg);
    if (eco) throw new AccountError(`eco_${eco[1]}`, status);
    const tok = /^tokens: (\w+)$/.exec(msg); // жетоны: js/tokens.js
    if (tok) throw new AccountError(`tokens_${tok[1]}`, status);
    if (msg.includes('too many')) throw new AccountError('rate', status);
    if (msg.includes('unknown action') || msg.includes('bad payload')) throw new AccountError('bad_action', status);
    throw new AccountError('server', status);
  }

  async function march(body) {
    const t = await token();
    if (!t) throw new AccountError('signed_out');
    const { ok, status, j } = await call('/functions/v1/march', { token: t, body });
    if (!ok) throw new AccountError(j?.code ? `pawn_${j.code}` : 'server', status);
  }

  async function economyFn(body) {
    const t = await token();
    if (!t) throw new AccountError('signed_out');
    const { ok, status, j } = await call('/functions/v1/economy', { token: t, body });
    if (!ok) throw new AccountError(j?.code ? `eco_${j.code}` : 'server', status);
  }

  /** Разбудить серверную функцию заранее: первый ответ заснувшей ждут на полсекунды дольше. Простой GET без предварительного запроса; не чаще раза в минуту. */
  function warm(name) {
    if (!configured() || !session || now() - (warmed.get(name) ?? -Infinity) < 60_000) return;
    warmed.set(name, now());
    f(`${base}/functions/v1/${name}`).catch(() => { /* приказ пойдёт и без этого */ });
  }

  return {
    configured,
    get session() { return session; },
    get user() { return session?.user ?? null; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    token,

    /**
     * Регистрация через серверную функцию signup; затем сразу вход.
     * name — имя игрока (обязательно), terms — принятая редакция документов игры (TERMS_VERSION из legaltext.js), character — первый персонаж { name, house, sex: 'm' | 'f', look: код внешности из lordlook.js } (можно не давать).
     */
    async signUp({ email, password, name, character, captcha = '', website = '', terms = '' }) {
      const { ok, status, j } = await call('/functions/v1/signup', { body: { email, password, name, character, captcha, website, terms } });
      if (!ok) throw new AccountError(j?.code || 'failed', status);
      return this.signIn({ login: email, password });
    },

    /** Вход по имени игрока или email (функция signin: email по имени ищет сервер и браузеру не отдаёт). */
    async signIn({ login, email, password }) {
      const { ok, status, j } = await call('/functions/v1/signin', { body: { login: String(login ?? email ?? '').trim(), password } });
      if (!ok || !j?.access_token) throw new AccountError(j?.code || authCode(status, j), status);
      save(fromToken(j));
      return session.user;
    },

    async signOut() {
      const t = session?.access_token;
      save(null);
      if (t && configured()) { try { await call('/auth/v1/logout', { token: t }); } catch { /* local sign-out is enough */ } }
    },

    /** «Забыл пароль»: письмо со ссылкой; ссылка вернёт игрока на redirectTo. Ответ одинаковый, есть такой адрес или нет. */
    async resetPassword(email, redirectTo) {
      const q = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : '';
      const { ok, status, j } = await call('/auth/v1/recover', { query: q, body: { email: String(email).trim() } });
      if (!ok && status !== 400 && status !== 404) throw new AccountError(authCode(status, j), status);
    },

    /**
     * Ссылка из письма открывает сайт с #access_token=…&type=recovery: забираем сессию из адреса.
     * Возвращает true, если это была ссылка смены пароля (тогда показать форму нового пароля).
     */
    takeRecoveryFromUrl(hash) {
      const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
      if (!p.get('access_token')) return false;
      save(fromToken({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user: null }));
      return p.get('type') === 'recovery';
    },

    async setPassword(password) {
      const t = await token();
      if (!t) throw new AccountError('signed_out');
      const { ok, status, j } = await call('/auth/v1/user', { method: 'PUT', token: t, body: { password } });
      if (!ok) throw new AccountError(authCode(status, j), status);
      if (j?.id) save({ ...session, user: { id: j.id, email: j.email } });
    },

    /** «Я в игре»: отмечает игрока в сети, возвращает его имя и дату регистрации. */
    async touch() { const rows = await rpc('player_touch', {}, { auth: true }); return rows?.[0] ?? null; },
    /** Персонажи вошедшего игрока. */
    /** Можно ли играть: все имена лорда, дома и поселений подходят под правила (миграция 0020). */
    async namesFine() { return (await rpc('my_names_fine', {}, { auth: true })) !== false; },
    async myCharacters() { return (await rpc('my_characters', {}, { auth: true })) ?? []; },
    /** Новое имя и/или дом лорда, если старые не подходят под правило имён (null — оставить); миграция 0007. */
    async renameLord({ name = null, house = null }) { await rpc('lord_rename', { p_name: name, p_house: house }, { auth: true }); },
    /** Новое имя лорда в любое время (карандаш в меню лорда; миграция lord_set_name). Дом не меняется. */
    async setLordName(name) { await rpc('lord_set_name', { p_name: name }, { auth: true }); },
    async nameFree(name) { return !!(await rpc('player_name_free', { p_name: name })); },
    /** Сколько игроков в игре и сколько в сети (за последние 5 минут). */
    async stats() { const rows = await rpc('world_stats'); const r = rows?.[0] ?? {}; return { players: Number(r.players) || 0, online: Number(r.online) || 0 }; },
    /** Рейтинг «Старость»: место, лорд, дней прожил. Открыт всем; вошедшему сервер отмечает его лордов (mine). */
    async ratingAge() {
      const ask = (auth) => rpc('rating_age', {}, { auth });
      if (!session) return (await ask(false)) ?? [];
      return (await ask(true).catch((e) => { if (e.code === 'signed_out') return ask(false); throw e; })) ?? [];
    },
    /** Действие игрока в общем мире; сервер проверяет вид действия и лимит. Возвращает номер действия. */
    async act(kind, payload = {}) { return Number(await rpc('world_act', { p_kind: kind, p_payload: payload }, { auth: true })); },
    /** Действия всех игроков после номера after, по порядку. */
    async actionsSince(after = 0, limit = 200) { return (await rpc('world_actions_since', { p_after: after, p_limit: limit })) ?? []; },
    /** Форум (миграция 0004). Читают все, пишут вошедшие; коды ошибок — forum.err.* в forumstrings.js. */
    forum: {
      async list(section, lang = null, page = 1, size = 30) { return (await rpc('forum_list', { p_section: section, p_lang: lang, p_page: page, p_size: size })) ?? []; },
      async topic(id) { return (await rpc('forum_topic', { p_topic: id }, { auth: 'maybe' }))?.[0] ?? null; },
      async posts(id, page = 1) { return (await rpc('forum_posts_of', { p_topic: id, p_page: page }, { auth: 'maybe' })) ?? []; },
      async popular() { return (await rpc('forum_popular')) ?? []; },
      async me() { return (await rpc('forum_me', {}, { auth: true }))?.[0] ?? null; },
      async start(section, lang, title, body) { return Number(await rpc('forum_start', { p_section: section, p_lang: lang, p_title: title, p_body: body }, { auth: true })); },
      async reply(id, body) { return Number(await rpc('forum_reply', { p_topic: id, p_body: body }, { auth: true })); },
      async edit(post, body) { await rpc('forum_edit', { p_post: post, p_body: body }, { auth: true }); },
      /** true — вместе с записью исчезла вся тема. */
      async remove(post, reason = null) { return !!(await rpc('forum_remove', reason ? { p_post: post, p_reason: reason } : { p_post: post }, { auth: true })); },
      async history(post) { return (await rpc('forum_post_history', { p_post: post }, { auth: 'maybe' })) ?? []; },
      async acceptRules(version) { await rpc('forum_accept_rules', { p_version: version }, { auth: true }); },
      async close(id, close) { await rpc('forum_close', { p_topic: id, p_close: close }, { auth: true }); },
      async moderate(id, action) { await rpc('forum_moderate', { p_topic: id, p_action: action }, { auth: true }); },
    },
    /** Поселения (миграция 0006, функция settle); коды ошибок основания — settle.err.* в settlestrings.js. */
    settlements: {
      /** { total, settlements } — все или только с центром не дальше r иней от клетки. */
      async map(near = null) { return rpc('settlements_map', near ? { p_x: near.x, p_y: near.y, p_r: near.r } : {}, { auth: true }); },
      /** Постройки на гексах для карты: [[x, y, type, стройка]] — все или не дальше r клеток (js/builtarea.js, 20261230082530_places_map.sql). */
      async places(near = null) { return (await rpc('places_map', near ? { p_x: near.x, p_y: near.y, p_r: near.r } : {}, { auth: true })) ?? []; },
      /** Гексы, где деревья вырублены: [[x, y]] — все или не дальше r клеток (js/builtarea.js, миграция felling). */
      async felled(near = null) { return (await rpc('felled_map', near ? { p_x: near.x, p_y: near.y, p_r: near.r } : {}, { auth: true })) ?? []; },
      /** { lord, count, limit, next_at } — что может лорд игрока. */
      async me() { return rpc('settlement_me', {}, { auth: true }); },
      /** Новое название своего поселения, если старое не подходит под правило имён; миграция 0007. */
      async rename(id, name) { await rpc('settlement_rename', { p_id: id, p_name: name }, { auth: true }); },
      /** Поселение для его страницы (миграция 0011) или null. */
      async get(id) { return rpc('settlement_get', { p_id: id }, { auth: true }); },
      /** Название и девиз своего поселения; ошибки — коды edit: gone, bad_name, bad_motto. */
      async edit(id, name, motto = '', shield = null) { await rpc('settlement_edit', { p_id: id, p_name: name, p_motto: motto, p_shield: shield }, { auth: true }); },
      warm: () => warm('settle'),
      /** Основать поселение; возвращает его номер. */
      async found(x, y, name) {
        const t = await token();
        if (!t) throw new AccountError('signed_out');
        const { ok, status, j } = await call('/functions/v1/settle', { token: t, body: { x, y, name } });
        if (!ok) throw new AccountError(j?.code || 'server', status);
        return Number(j.id);
      },
    },
    pawns: {
      /** { seq, next, pawns } — стоящие пешки (все или в квадрате ±r клеток), последний номер общего журнала, через сколько секунд кто-то придёт. */
      async map(near = null) { return rpc('pawns_map', near ? { p_x: near.x, p_y: near.y, p_r: near.r } : {}, { auth: true }); },
      /** Свои персонажи: где стоит каждый (x, y, slot — null, если ещё не на карте) или куда идёт (walk: { x, y, path, sec } — дорога). */
      async mine() { return (await rpc('my_pawns', {}, { auth: true })) ?? []; },
      /** Переставить свою пешку на другое место slot 0…6 той же клетки (x, y). */
      async move(id, x, y, slot) { return rpc('pawn_move', { p_character: id, p_x: x, p_y: y, p_slot: slot }, { auth: true }); },
      /** Отменить переход: пешка встаёт на последнюю пройденную клетку суши. */
      async stop(id) { return rpc('pawn_stop', { p_character: id }, { auth: true }); },
      /** Журнал клетки, новое сверху: [{ at, kind: 'arrive' | 'found', lord, name, settlement, title }]; null — на ней нет своего персонажа (миграция 0014). */
      async log(x, y) { return rpc('cell_log', { p_x: x, p_y: y }, { auth: true }); },
      warm: () => warm('march'),
      /** Первое появление на карте в клетке [x, y] (один раз). */
      async appear(id, cell) { await march({ pawn: id, appear: cell }); },
      /** Идти из клетки from по направлениям dirs (цифры 0–5). */
      async march(id, from, dirs) { await march({ pawn: id, from, dirs }); },
    },
    /** Хозяйство поселений (миграция 0015, функция economy); ошибки — eco_<code>, тексты в economystrings.js. */
    economy: {
      /** Хозяйство поселения ({ open: false } — ещё не открыто); чужое — только жители, жильё и постройки. */
      async get(id) { return rpc('economy_settlement', { p_id: id }, { auth: true }); },
      /** Правила: товары, постройки, числа. */
      /** То же для гекса и что на нём можно построить (миграция 0016); null — гекс ничей. */
      async hex(x, y) { return rpc('economy_hex', { p_x: x, p_y: y }, { auth: true }); },
      catalog() {
        if (rules && now() - rules.at < 600_000) return rules.answer;
        const asked = rules = { at: now(), answer: rpc('economy_catalog', {}, { auth: true }) };
        asked.answer.catch(() => { if (rules === asked) rules = null; });
        return asked.answer;
      },
      /** Рынок поселения: { goods, near, own }. */
      async market(id) { return rpc('market_view', { p_id: id }, { auth: true }); },
      /** Действие лорда; key — номер команды (uuid): повтор с тем же номером ничего не меняет. Возвращает хозяйство после действия. */
      async act(id, action, args, key) { return rpc('economy_do', { p_id: id, p_action: action, p_args: args, p_command: key }, { auth: true }); },
      /** Что продают другие лорды: [{ id, price, quality, units, seller, market, road, way }] (миграция construction_works). */
      async offers(id, code) { return rpc('economy_offers', { p_id: id, p_resource: code }, { auth: true }); },
      /** Открыть хозяйство: сервер считает землю домена. */
      async open(id) { await economyFn({ open: id }); },
      /** Лорд игрока как работник: силы, инструмент, навыки, где занят (миграция construction_works). */
      async worker() { return rpc('lord_work', {}, { auth: true }); },
      /** Дорога между поселениями по направлениям dirs (цифры 0–5). */
      async road(a, b, dirs) { await economyFn({ road: [a, b], dirs }); },
    },
    /** Жетоны игрока и ускорение за них (миграция tokens, docs/tokens.md); ошибки — tokens_<код>. */
    tokens: {
      /** { balance, minute } — сколько жетонов и сколько стоит минута. */
      async me() { return rpc('tokens_me', {}, { auth: true }); },
      /** Ускорить: kind 'site' | 'march' | 'cart', ref — номер, minutes — на сколько минут (null — до конца), key — номер команды (uuid). */
      async rush(kind, ref, minutes, key) { return rpc('tokens_rush', { p_kind: kind, p_ref: ref, p_minutes: minutes, p_command: key }, { auth: true }); },
    },
    /** Страницы лорда (миграция 0013). */
    lord: {
      /** Лорд игрока: { id, name, house, sex, look, created_at, x, y, walk, settlements } или null. */
      async me() { return rpc('lord_me', {}, { auth: true }); },
      /** Любой лорд по номеру (открыто всем) или null; settlements — только вошедшему игроку. */
      async page(id) { return rpc('lord_page', { p_id: id }, { auth: 'maybe' }); },
    },
    /** Жизнь мира (миграция 20261229154446_world_life): { lords: [{ id, name, house, sex, look, born }], domains: [...] | null (гость) }. */
    async worldLife(limit = 5) { return rpc('world_life', { p_limit: limit }, { auth: 'maybe' }); },
    /** Гербовник (миграция 20261226113426_armorial): все дома игроков и страница дома; домены — только вошедшему игроку. */
    houses: {
      /** [{ house, members, domains (null для гостя), mine }] по алфавиту. */
      async list() { return (await rpc('houses_list', {}, { auth: 'maybe' })) ?? []; },
      /** { house, mine, members: [{ id, name, sex, look }], domains: [{ id, name, level, x, y, lord_id, lord }] | null } или null. */
      async page(name) { return rpc('house_page', { p_house: name }, { auth: 'maybe' }); },
    },
    /** Почта между персонажами и портреты лорда (миграция 0018); ошибки — mail_<код>, тексты в mailstrings.js. */
    mail: {
      /** Папка 'in' (входящие) или 'out' (отправленные), новые сверху, по 30. */
      async box(box = 'in', page = 1) { return (await rpc('mail_box', { p_box: box, p_page: page }, { auth: true })) ?? []; },
      async unread() { return Number(await rpc('mail_unread', {}, { auth: true })) || 0; },
      /** Письмо с текстом (входящее при этом становится прочитанным) или null. */
      async get(id) { return rpc('mail_get', { p_id: id }, { auth: true }); },
      async send(to, subject, body) { return Number(await rpc('mail_send', { p_to: to, p_subject: subject, p_body: body }, { auth: true })); },
      async remove(id) { await rpc('mail_remove', { p_id: id }, { auth: true }); },
      /** Принять (true) или отклонить предложение письма; возвращает письмо после ответа. */
      async answer(id, accept) { return rpc('mail_answer', { p_id: id, p_accept: !!accept }, { auth: true }); },
      /** Лорды для поля «Кому»: до 8, по имени или дому. */
      async find(q) { return (await rpc('mail_find', { p_q: q }, { auth: true })) ?? []; },
    },
    portraits: {
      /** Портреты своего лорда [{ look, current }]; пусто — выбирать не из чего. */
      async list() { return (await rpc('portrait_list', {}, { auth: true })) ?? []; },
      async set(look) { await rpc('portrait_set', { p_look: look }, { auth: true }); },
    },
    async deleteAccount() { await rpc('delete_my_account', {}, { auth: true }); save(null); },
  };
}

/**
 * Синхронизация: читает общий журнал действий с последнего номера и отдаёт новые действия по порядку.
 * Опрос раз в interval мс, после ошибки — через 2 с, 5 с, затем 15 с (как в Amber Tails); на скрытой вкладке пауза.
 */
export function syncActions(account, onActions, { interval = 3000, after = 0, hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden', setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const BACKOFF = [2000, 5000, 15000];
  let last = after, fails = 0, timer = null, stopped = false;
  async function step() {
    timer = null;
    if (stopped) return;
    if (hidden()) { timer = setTimer(step, interval); return; }
    try {
      let rows;
      do {
        rows = await account.actionsSince(last, 200);
        if (rows.length) { last = rows[rows.length - 1].id; onActions(rows); }
      } while (rows.length === 200 && !stopped);
      fails = 0;
    } catch { fails++; }
    if (!stopped) timer = setTimer(step, fails ? BACKOFF[Math.min(fails, BACKOFF.length) - 1] : interval);
  }
  timer = setTimer(step, 0);
  return { stop() { stopped = true; if (timer) clearTimer(timer); }, get last() { return last; }, now: () => { if (timer) clearTimer(timer); return step(); } };
}

/** Общий экземпляр для страниц сайта. */
export const account = createAccount();
