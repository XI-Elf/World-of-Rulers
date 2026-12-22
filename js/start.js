// Начальная страница: / — вход («Войти», «Регистрация», «Забыл пароль»),
// /register — регистрация, /forgot — восстановление пароля. Переходы между экранами
// без перезагрузки (history), кнопка «назад» браузера работает.
// Справа — число игроков в игре и в сети и популярные темы игроков, внизу — день недели.
import { SCREENS, screenFromPath, dayParts } from './startstrings.js';
import { loadLobby, validTopic } from './lobby.js';
import { login, register, forgot, checkRegistration } from './auth.js';
import { esc, fmt } from './common.js';
import './accountstrings.js';
import { t, LANGS, getLang, setLang, locale, initPage, onLangChange } from './i18n.js';

initPage();

const $ = (id) => document.getElementById(id);

// ---------- экраны ----------
function show(screen, push) {
  for (const k of Object.keys(SCREENS)) $(`screen-${k}`).hidden = k !== screen;
  if (push && location.pathname !== SCREENS[screen]) history.pushState(null, '', SCREENS[screen]);
  const first = $(`screen-${screen}`).querySelector('input');
  if (push && first && matchMedia('(min-width:761px)').matches) first.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-screen]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  show(a.dataset.screen, true);
});
addEventListener('popstate', () => show(screenFromPath(location.pathname)));
show(screenFromPath(location.pathname));

// ---------- формы ----------
function message(form, key, kind = 'err') {
  const p = form.querySelector('.st-msg');
  p.hidden = !key;
  p.className = `st-msg st-${kind}`;
  p.dataset.key = key || '';
  p.textContent = key ? t(key) : '';
}
const ERR = { 'not-ready': 'start.notReady' };

for (const form of document.querySelectorAll('form[data-form]')) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    message(form, null);
    if (!form.reportValidity()) return;
    const v = Object.fromEntries(new FormData(form));
    let res;
    if (form.dataset.form === 'login') res = await login(v);
    else if (form.dataset.form === 'forgot') res = await forgot(v);
    else {
      const bad = checkRegistration(v);
      if (bad) return message(form, bad);
      res = await register({ name: v.name, email: v.email, password: v.password,
        character: { name: v.charName, house: v.house, sex: v.sex } });
    }
    if (!res.ok) return message(form, ERR[res.error] || res.message || 'start.notReady', res.error === 'not-ready' ? 'info' : 'err');
    if (form.dataset.form === 'forgot') return message(form, res.message, 'info');
    location.assign('/map'); // вошёл (или зарегистрировался и вошёл): в игру
  });
}

// ---------- языки слева ----------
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
  setTimeout(() => { day(); scheduleMidnight(); }, next - now);
}

// ---------- игроки и темы ----------
let lobby = null;
function renderLobby() {
  if (!lobby) return;
  $('players').textContent = fmt(lobby.players);
  $('online').textContent = fmt(lobby.online);
  const topics = lobby.topics.filter(validTopic);
  $('topics').innerHTML = topics.length
    ? topics.map((x) => `<article class="st-topic">
        <a class="st-topic-t" href="${esc(x.href)}">${esc(x.title)}</a>
        <time datetime="${esc(x.at || '')}">${x.at ? esc(new Date(x.at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })) : ''}</time>
        <span class="st-topic-by">${t('start.topics.by', { who: `<a href="${esc(x.author.href)}">${esc(x.author.name)}</a>` })}</span>
      </article>`).join('')
    : `<p class="st-empty">${esc(t('start.topics.empty'))}</p>`;
}

function rerender() {
  langs(); day(); renderLobby();
  for (const form of document.querySelectorAll('form[data-form]')) {
    const p = form.querySelector('.st-msg');
    if (!p.hidden && p.dataset.key) p.textContent = t(p.dataset.key);
  }
}
onLangChange(rerender);
rerender();
scheduleMidnight();
loadLobby().then((d) => { lobby = d; renderLobby(); });
