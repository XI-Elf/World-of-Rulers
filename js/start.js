// Начальная страница: / — вход («Войти», «Регистрация», «Забыл пароль»),
// /register — регистрация, /forgot — восстановление пароля. Переходы между экранами
// без перезагрузки (history), кнопка «назад» браузера работает.
// Справа — число игроков в игре и в сети, последние изменения («Что нового», js/newspage.js) и популярные темы игроков, внизу — день недели.
import { SCREENS, screenFromPath, dayParts, nextPath } from './startstrings.js';
import { loadLobby, validTopic, savedCounts, saveCounts } from './lobby.js';
import { login, register, forgot, newPassword, readEmailLink, signedIn, whoAmI, myLord, checkRegistration } from './auth.js';
import { rollLook, FACES, OUTFITS } from './lordlook.js';
import { cleanName, latinNameOk, nameBanned, LATIN_NAME_RE } from './namerule.js';
import { account } from './account.js';
import { lordPortrait, lordMiniature } from './lordart.js';
import { esc, fmt } from './common.js';
import { ACCOUNT_STRINGS } from './accountstrings.js';
import { TURNSTILE_SITE_KEY } from './serverconfig.js';
import { t, LANGS, getLang, setLang, locale, initPage, onLangChange } from './i18n.js';
import { navigate } from './router.js';
import { newsBlockHtml } from './newspage.js';
import { nm } from './translit.js';
import './legalstrings.js'; // галочка «мне 18, принимаю документы игры»
import { TERMS_VERSION } from './legaltext.js';
import { mountWorldLife } from './worldlife.js';
import { fieldPath } from './coords.js';

// Страница — функция mount: её вызывает js/router.js при каждом заходе в раздел (переходы без перезагрузки).
// signal отменяется, когда игрок уходит из раздела: им снимаются подписки на window/document и язык.
// Тело функции нарочно без лишнего отступа — так правки других задач в этом файле не конфликтуют.
export default async function mount({ signal } = {}) {

initPage();

const $ = (id) => document.getElementById(id);

// ---------- экраны ----------
// Экраны без своего адреса: новый пароль (по ссылке из письма) и «вы вошли» (на / для вошедшего игрока).
const EXTRA = ['newpass', 'me'];
// Карточка лорда «[Имя] из дома [Дом]» с портретом, титулами, «Игрок: …» и «Войти в игру» не показывается
// (просьба автора, 01.01.2027: «як вже війшов в гру тут не потрібно цього»): вошедший игрок уже в игре.
// Экран «me» виден, только пока нужно переименовать лорда, дом или поселения (и сразу после: «Имена сохранены» + «Войти в игру»).
let screenNow = null, meNeeded = false;
const meShown = () => screenNow === 'me' && meNeeded;
function show(screen, push) {
  screenNow = screen;
  for (const k of [...Object.keys(SCREENS), ...EXTRA]) $(`screen-${k}`).hidden = k === 'me' ? !meShown() : k !== screen;
  if (push && location.pathname !== SCREENS[screen]) history.pushState(null, '', SCREENS[screen]);
  const first = $(`screen-${screen}`).querySelector('input');
  if (push && first && matchMedia('(min-width:761px)').matches) first.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-screen]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  show(a.dataset.screen, true);
}, { signal });
addEventListener('popstate', () => show(pick(screenFromPath(location.pathname))), { signal });
// вошедший игрок на «/» видит «вы вошли» вместо формы входа
const pick = (screen) => (screen === 'login' && signedIn() ? 'me' : screen);

// ссылка из письма «Забыл пароль» возвращает с #access_token=…&type=recovery (или #error=… для просроченной)
const emailLink = readEmailLink(location.hash);
if (location.hash) history.replaceState(null, '', location.pathname + location.search); // токен не остаётся в адресе
if (emailLink === 'recovery') show('newpass');
else {
  show(pick(screenFromPath(location.pathname)));
  if (emailLink === 'bad-link') { show('forgot'); message($('screen-forgot').querySelector('form'), 'acc.link.bad'); }
}

// гость пришёл с карты или клетки: объяснить и запомнить, куда вернуть после входа
const hasNext = new URLSearchParams(location.search).has('next');
const next = nextPath(location.search);
// «Войти в игру» (просьба автора, 31.12.2026): сразу на клетку, где стоит лорд, а не на общую карту;
// гостя, который шёл на определённую страницу, — туда. Лорд без фигуры на карте — карта.
let gameHref = next;
const playBtn = () => $('screen-me').querySelector('a.st-primary');
playBtn().href = gameHref;
async function gamePath() {
  if (hasNext) return next;
  try { const l = await account.lord.me(); if (l && Number.isFinite(l.x) && Number.isFinite(l.y)) return fieldPath(l.x, l.y); } catch { /* сервер недоступен — карта */ }
  return '/map';
}
// сообщение по тому, куда гость шёл: на форум (писать) или на карту и клетки
if (new URLSearchParams(location.search).has('next') && !signedIn()) message($('screen-login').querySelector('form'), next.startsWith('/forum') ? 'start.needLogin.forum' : 'start.needLogin', 'info');

let renderLife = () => {};
async function showMe() {
  const asked = myLord(); // вместе с именем игрока, а не после него
  const me = await whoAmI();
  if (!me) { if (screenNow === 'me') show('login'); return; }
  const el = $('me-name');
  el.dataset.name = me.name;
  el.textContent = me.name ? t('acc.me.as', { name: me.name }) : '';
  meLord = await asked;
  renderMyLord();
  gamePath().then((href) => { gameHref = href; playBtn().href = href; });
  account.lord.me().then((l) => { myHeld = l?.settlements ?? []; renderMyLord(); }, () => {});
  renderLife = mountWorldLife($('life'), () => account.worldLife()); // «Жизнь мира» (js/worldlife.js)
  await loadRename();
}

// ---------- переименование: имена, сделанные до правила «только латиница» (24.12.2026) ----------
// название поселения: до 45 букв (первый домен — дом + stead), правило как у сервера (миграция 0020)
const settlementNameOk = (n) => n.length >= 2 && n.length <= 45 && LATIN_NAME_RE.test(n) && !nameBanned(n);
let renameList = []; // [{ kind: 'name' | 'house' | 'settlement', id?, old }]
async function loadRename() {
  const list = [];
  if (meLord && (!latinNameOk(meLord.name) || nameBanned(meLord.name))) list.push({ kind: 'name', old: meLord.name });
  if (meLord && (!latinNameOk(meLord.house) || nameBanned(meLord.house))) list.push({ kind: 'house', old: meLord.house });
  if (meLord) {
    try {
      const m = await account.settlements.map();
      for (const st of m?.settlements ?? []) if (st.mine && !settlementNameOk(st.name)) list.push({ kind: 'settlement', id: st.id, old: st.name });
    } catch { /* без списка поселений форма покажет только лорда */ }
  }
  renameList = list;
  renderRename();
  return list.length > 0;
}
function renameLabel(r) {
  if (r.kind === 'settlement') return t('acc.rename.settlement', { name: r.old });
  return `${t(r.kind === 'name' ? 'start.reg.charName' : 'start.reg.house')} «${r.old}»`;
}
function renderRename() {
  const form = $('rename');
  form.hidden = !renameList.length;
  setRenamed(false);
  if (renameList.length) meNeeded = true; // после сохранения имён экран остаётся: «Имена сохранены» и «Войти в игру»
  $('screen-me').hidden = !meShown();
  // пока имена не исправлены, игра закрыта: кнопки «Войти в игру» нет (сервер тоже не примет игровых действий)
  $('screen-me').querySelector('a.st-primary').style.display = renameList.length ? 'none' : '';
  const keep = Object.fromEntries([...form.querySelectorAll('input')].map((i) => [i.dataset.key, i.value])); // введённое — по тому, что переименовывают: список мог стать короче
  $('rename-fields').innerHTML = renameList.map((r, i) =>
    `<label><span>${esc(renameLabel(r))}</span><input name="r${i}" data-key="${r.kind}${r.id ?? ''}" required maxlength="40" value="${esc(keep[`${r.kind}${r.id ?? ''}`] ?? '')}"></label>`).join('');
}
/** Всё переименовано: от формы остаётся только «Имена сохранены», ниже — «Войти в игру». */
function setRenamed(done) {
  for (const el of $('rename').querySelectorAll('fieldset, button[type="submit"]')) el.hidden = done;
}
$('rename').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  if (form.dataset.busy) return;
  message(form, null);
  const vals = renameList.map((r, i) => cleanName(form.elements[`r${i}`].value));
  const bad = renameList.findIndex((r, i) => !latinNameOk(vals[i]));
  if (bad >= 0) {
    form.elements[`r${bad}`].focus();
    return message(form, renameList[bad].kind === 'house' ? 'acc.err.bad_house' : renameList[bad].kind === 'name' ? 'acc.err.bad_char_name' : 'acc.err.bad_name');
  }
  const banned = vals.findIndex((v) => nameBanned(v));
  if (banned >= 0) { form.elements[`r${banned}`].focus(); return message(form, 'acc.err.banned_name'); }
  const btn = form.querySelector('button[type="submit"]');
  form.dataset.busy = '1'; btn.disabled = true;
  try {
    const lord = {};
    renameList.forEach((r, i) => { if (r.kind !== 'settlement') lord[r.kind] = vals[i]; });
    if (lord.name || lord.house) { await account.renameLord(lord); dispatchEvent(new Event('wor:lord')); } // меню в шапке (js/usermenu.js)
    for (const [i, r] of renameList.entries()) if (r.kind === 'settlement') await account.settlements.rename(r.id, vals[i]);
  } catch (err) {
    // часть имён могла сохраниться до отказа: повторно сервер их не примет, поэтому в форме остаются только остальные
    const now = await myLord().catch(() => null);
    if (now) { meLord = now; renderMyLord(); await loadRename(); }
    const key = `acc.err.${err.code}`;
    message(form, key in ACCOUNT_STRINGS.en ? key : 'acc.err.server');
    return;
  } finally {
    delete form.dataset.busy; btn.disabled = false;
  }
  form.reset();
  meLord = await myLord();
  renderMyLord();
  await loadRename();
  message($('rename'), 'acc.rename.done', 'info');
  $('rename').hidden = false; // показать «Имена сохранены», пока игрок не ушёл с экрана
  setRenamed(!renameList.length);
});
let meLord = null;
let myHeld = []; // поселения, которые лорд держит: его титулы («глава поселения …»), ничего не придумывается
// Вошедший игрок (просьба автора, 31.12.2026): вместо «Вы вошли» — «[Имя] из дома [Дом]», под портретом — титулы.
// «Выйти» — в меню портрета в верхней полосе (js/usermenu.js).
function renderMyLord() {
  const face = meLord?.look ? lordPortrait(meLord.look, meLord.sex, { label: t('lord.portrait') }) : '';
  $('me-h').textContent = meLord ? t('start.me.of', { name: nm(meLord.name), house: nm(meLord.house) }) : '';
  $('me-lord').hidden = !face;
  $('me-lord').innerHTML = face;
  const titles = meLord ? myHeld.map((d) => `<li>${t('start.me.head', { place: `<a href="/settlement/${Number(d.id)}">${esc(nm(d.name))}</a>` })}</li>`) : [];
  $('me-titles').innerHTML = titles.join('');
  $('me-titles').hidden = !titles.length;
}
if (signedIn()) showMe();
addEventListener('wor:lord', () => { if (signedIn()) myLord().then((l) => { meLord = l; renderMyLord(); }); }, { signal });

// ---------- внешность лорда: игрок выбирает пол, остальное бросок ----------
const regForm = $('screen-register').querySelector('form');
const looks = {}; // последний бросок для каждого пола: переключение туда и обратно не теряет лицо
const loaded = new Set();
/** Картинки этого пола грузятся сразу после выбора: иначе при броске портрет мигал бы, собираясь по частям. */
function preload(sex) {
  if (loaded.has(sex)) return;
  loaded.add(sex);
  for (const [kind, n] of [['face', FACES], ['outfit', OUTFITS], ['collar', OUTFITS], ['shade', OUTFITS]]) for (let i = 0; i < n; i++) new Image().src = `/assets/lords/${sex}-${kind}-${i}.webp`;
}
const regSex = () => regForm.elements.sex.value;
function renderLord() {
  const sex = regSex();
  $('lord-roll').disabled = !sex;
  if (!sex) return;
  preload(sex);
  looks[sex] ??= rollLook(sex);
  $('lord-face').innerHTML = lordPortrait(looks[sex], sex, { label: t('lord.portrait') });
  $('lord-mini').innerHTML = lordMiniature(looks[sex], sex, { label: t('lord.mini') });
}
regForm.addEventListener('change', (e) => { if (e.target.name === 'sex') renderLord(); });
$('lord-roll').addEventListener('click', () => { const sex = regSex(); looks[sex] = rollLook(sex, looks[sex]); renderLord(); });

// ---------- формы ----------
function message(form, key, kind = 'err') {
  const p = form.querySelector('.st-msg');
  p.hidden = !key;
  p.className = `st-msg st-${kind}`;
  p.dataset.key = key || '';
  p.textContent = key ? t(key) : '';
}
const ERR = { 'not-ready': 'start.notReady' };

// ---------- капча при регистрации (Cloudflare Turnstile), только если задан ключ сайта ----------
let captchaToken = '';
let captchaWidget = null;
function resetCaptcha() { captchaToken = ''; if (captchaWidget !== null) window.turnstile?.reset(captchaWidget); }
if (TURNSTILE_SITE_KEY) {
  const box = $('captcha');
  box.hidden = false;
  window.onTurnstileLoad = () => {
    captchaWidget = window.turnstile.render(box, {
      sitekey: TURNSTILE_SITE_KEY, theme: 'dark', language: getLang(),
      callback: (tok) => { captchaToken = tok; }, 'expired-callback': () => { captchaToken = ''; }, 'error-callback': () => { captchaToken = ''; },
    });
  };
  signal?.addEventListener('abort', () => { if (captchaWidget !== null) window.turnstile?.remove(captchaWidget); }, { once: true });
  if (window.turnstile) window.onTurnstileLoad(); // капча уже загружена при прошлом заходе на страницу
  else if (!document.querySelector('script[data-turnstile]')) {
    const sc = document.createElement('script');
    sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit';
    sc.async = true;
    sc.dataset.turnstile = '';
    document.head.append(sc);
  }
}

for (const form of document.querySelectorAll('form[data-form]')) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    message(form, null);
    if (form.dataset.busy) return; // запрос уже идёт: второй клик ничего не отправляет
    if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    const kind = form.dataset.form;
    if (kind === 'register' || kind === 'newpass') {
      const bad = checkRegistration(v);
      if (bad) return message(form, bad);
    }
    if (kind === 'register' && v.terms !== TERMS_VERSION) return message(form, 'acc.err.terms');
    if (kind === 'register' && TURNSTILE_SITE_KEY && !captchaToken) return message(form, 'acc.err.captcha');
    const btn = form.querySelector('button[type="submit"]');
    form.dataset.busy = '1';
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    let res;
    try {
      if (kind === 'login') res = await login(v);
      else if (kind === 'forgot') res = await forgot(v);
      else if (kind === 'newpass') res = await newPassword(v);
      else res = await register({ email: v.email, password: v.password, captcha: captchaToken, terms: v.terms,
        character: { name: cleanName(v.charName), house: cleanName(v.house), sex: v.sex, look: looks[v.sex] } });
    } finally {
      delete form.dataset.busy;
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
    if (kind === 'register') resetCaptcha(); // токен капчи одноразовый
    if (!res.ok) return message(form, ERR[res.error] || res.message || 'start.notReady', res.error === 'not-ready' ? 'info' : 'err');
    if (kind === 'forgot') return message(form, res.message, 'info');
    if (kind === 'newpass') form.reset(); // новый пароль сохранён: как после входа — в игру (или к переименованию)
    if (kind === 'login' || kind === 'newpass') { meLord = await myLord(); if (await loadRename()) { show('me', true); showMe(); return; } }
    navigate(await gamePath()); // вошёл (или зарегистрировался и вошёл): в игру, на клетку лорда
  });
}

// ---------- языки: внизу страницы (просьба автора, 31.12.2026; у вошедшего игрока язык есть и в настройках аккаунта) ----------
function langs() {
  document.querySelector('.st-langs').innerHTML = LANGS.map((l) =>
    `<button type="button" data-lang="${l.code}" aria-pressed="${l.code === getLang()}"><b>${l.code.toUpperCase()}</b> ${esc(l.name)}</button>`).join('');
}
document.querySelector('.st-langs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang]');
  if (b) setLang(b.dataset.lang);
});

// ---------- день недели ----------
function day() {
  const d = dayParts(new Date(), locale());
  const el = $('day');
  el.setAttribute('aria-label', t('start.day.aria', { date: d.full }));
  el.innerHTML = `<div class="st-cal" aria-hidden="true"><span class="st-cal-m">${esc(d.month)}</span><span class="st-cal-d">${d.day}</span></div>
    <div class="st-day-t" aria-hidden="true"><b>${esc(d.weekday)}</b></div>`;
}
function scheduleMidnight() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
  const timer = setTimeout(() => { day(); scheduleMidnight(); }, next - now);
  signal?.addEventListener('abort', () => clearTimeout(timer), { once: true });
}

// ---------- игроки и темы ----------
let lobby = null;
// Числа: свежие сохранённые сразу, иначе «…» до ответа сервера; сервер недоступен и чисел нет — «—».
// Ноль до ответа сервера не показывается: его легко принять за пустую игру.
let counts = savedCounts();
let countsDown = false;
function renderCounts() {
  for (const k of ['players', 'online']) {
    const el = $(k);
    el.textContent = counts ? fmt(counts[k]) : countsDown ? '—' : '…';
    el.classList.toggle('st-pill-wait', !counts && !countsDown);
    el.setAttribute('aria-busy', String(!counts && !countsDown));
  }
}
function renderLobby() {
  renderCounts();
  if (!lobby) return;
  const topics = lobby.topics.filter(validTopic);
  $('topics').innerHTML = topics.length
    ? topics.map((x) => `<article class="st-topic">
        <a class="st-topic-t" href="${esc(x.href)}">${esc(x.title)}</a>
        <time datetime="${esc(x.at || '')}">${x.at ? esc(new Date(x.at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })) : ''}</time>
        <span class="st-topic-by">${t('start.topics.by', { who: x.author.href ? `<a href="${esc(x.author.href)}">${esc(nm(x.author.name))}</a>` : `<b>${esc(nm(x.author.name))}</b>` })}</span>
      </article>`).join('')
    : `<p class="st-empty">${esc(t('start.topics.empty'))}</p>`;
}

function renderNewsBlock() { $('news').innerHTML = newsBlockHtml(3); }
addEventListener('wor:news', renderNewsBlock, { signal });

function rerender() {
  langs(); day(); renderNewsBlock(); renderLobby(); renderLord(); renderMyLord(); renderRename(); renderLife();
  const me = $('me-name'); if (me.dataset.name) me.textContent = t('acc.me.as', { name: me.dataset.name });
  for (const form of document.querySelectorAll('form[data-form], #rename')) {
    const p = form.querySelector('.st-msg');
    if (!p.hidden && p.dataset.key) p.textContent = t(p.dataset.key);
  }
}
onLangChange(rerender, signal);
rerender();
scheduleMidnight();
// числа показываются, как только сервер их дал, не дожидаясь тем форума
const stats = account.stats();
stats.then((c) => { counts = c; saveCounts(c); renderCounts(); }, () => { countsDown = true; renderCounts(); });
loadLobby({ stats: () => stats, forum: account.forum }).then((d) => { lobby = d; renderLobby(); });
}
