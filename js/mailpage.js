// Почта между персонажами (/mail): «Входящие», «Отправленные», письмо, «Написать письмо». Раздел в адресе после #:
// #in, #out, #new (#new=<номер лорда> — письмо этому лорду), #m<номер> — открытое письмо. Сервер — миграция 0018.
// Письма игры (World of Rulers) приходят на трёх языках и могут нести предложение с кнопками «Принять» и «Отклонить».
import { account } from './account.js';
import { esc } from './common.js';
import { miniatureOf, portraitOf } from './lordface.js';
import { mailError } from './mailstrings.js';
import './unitstrings.js';
import './encsections.js'; // подпись «Карта» для кнопки «←» на телефоне
import { t, getLang, locale, initPage, onLangChange } from './i18n.js';
import { nm } from './translit.js';

/** Тема и текст письма на языке игрока: у писем игры — из i18n, у писем игроков — как написаны. */
export function letterText(m, lang) {
  const tr = m.from_game && m.i18n ? (m.i18n[lang] ?? m.i18n.en) : null;
  return { subject: tr ? tr.subject : m.subject, body: tr ? tr.body : (m.body ?? m.preview ?? '') };
}
/** Раздел страницы по адресу. */
export function mailView(hash) {
  const h = String(hash || '').replace(/^#/, '');
  if (h === 'out') return { box: 'out' };
  if (h === 'new') return { compose: true };
  let m = /^new=(\d{1,15})$/.exec(h);
  if (m) return { compose: true, to: Number(m[1]) };
  m = /^m(\d{1,15})$/.exec(h);
  if (m) return { letter: Number(m[1]) };
  return { box: 'in' };
}
/** Текст письма в HTML: переносы строк, без разметки. */
const paras = (s) => esc(s).replace(/\r?\n/g, '<br>');

export default async function mount({ signal } = {}) {

initPage();
const root = document.getElementById('page');
let flash = '', flashUntil = 0, view = mailView(location.hash), list = null, letter = null, status = 'mail.loading', note = '', compose = { to: null, subject: '', body: '' };

const when = (d) => new Date(d).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const who = (m) => (m.from_game && m.box === 'in' ? `<span class="ml-face ml-game">W</span><b>${t('mail.game')}</b>`
  : m.other ? `<span class="ml-face">${miniatureOf(m.other)}</span><b>${esc(nm(m.other.name))}</b> <span class="dim">${esc(t('unit.house', { house: nm(m.other.house) }))}</span>`
    : `<span class="ml-face"></span><i class="dim">${t('mail.gone.lord')}</i>`);
const tabs = () => `<nav class="ml-tabs">${[['in', '#in'], ['out', '#out'], ['new', '#new']].map(([k, href]) => {
  const on = k === 'new' ? view.compose : view.box === k || (letter && letter.box === k && view.letter);
  return `<a href="${href}"${on ? ' aria-current="page"' : ''}>${t(`mail.${k}`)}</a>`;
}).join('')}</nav>`;

function boxHtml() {
  if (!list) return `<p class="enc-empty">${t(status)}</p>`;
  const top = flash && Date.now() < flashUntil ? `<p role="status" class="pos ml-note">${t(flash)}</p>` : '';
  if (!list.length) return `${top}<p class="dim ml-none">${t(`mail.empty.${view.box}`)}</p>`;
  return `${top}<ul class="ml-list">${list.map((m) => {
    const { subject, body } = letterText(m, getLang());
    return `<li class="${m.box === 'in' && !m.read ? 'ml-unread' : ''}"><a href="#m${m.id}">
      <span class="ml-who">${who(m)}</span><time class="dim">${when(m.sent_at)}</time>
      <span class="ml-subj">${esc(subject || t('mail.noSubject'))}${m.offer_state === 'pending' ? ` <span class="ml-badge">${t('mail.offer.pending')}</span>` : ''}</span>
      <span class="ml-prev dim">${esc(String(body).replace(/\s+/g, ' ').slice(0, 90))}</span></a></li>`;
  }).join('')}</ul>`;
}

function offerHtml(m) {
  if (!m.offer || m.offer.kind !== 'portraits') return '';
  const pics = (m.offer.looks ?? []).map((look) => `<div class="ld-frame ml-pic">${portraitOf({ look, sex: 'm' })}</div>`).join('');
  const state = m.offer_state === 'pending' && m.box === 'in'
    ? `<div class="ml-actions"><button type="button" class="btn" data-answer="1">${t('mail.accept')}</button><button type="button" class="ml-btn2" data-answer="0">${t('mail.decline')}</button></div>`
    : m.offer_state === 'accepted' ? `<p class="pos">${t('mail.offer.accepted')} <a href="/lord#portraits">${t('portrait.change')}</a></p>`
      : m.offer_state === 'declined' ? `<p class="dim">${t('mail.offer.declined')}</p>` : '';
  return `<section class="ml-offer"><h2>${t('mail.offer.portraits')}</h2><div class="ml-pics">${pics}</div>${state}</section>`;
}

function letterHtml() {
  if (!letter) return `<p class="enc-empty">${t(status)}</p>`;
  const m = letter, { subject, body } = letterText(m, getLang());
  const canReply = m.box === 'in' && !m.from_game && m.other;
  return `<article class="ld-card ml-letter">
    <p class="ml-meta"><span class="dim">${t(m.box === 'in' ? 'mail.from' : 'mail.to')}:</span> <span class="ml-who">${who(m)}</span> <time class="dim">${when(m.sent_at)}</time></p>
    <h2>${esc(subject || t('mail.noSubject'))}</h2><div class="ml-body">${paras(body)}</div>${offerHtml(m)}
    <p role="status" class="ml-note">${esc(note)}</p>
    <nav class="ml-foot"><a href="#${m.box}">← ${t('mail.back')}</a>${canReply ? `<a href="#new=${m.other.id}" data-reply>${t('mail.reply')}</a>` : ''}<button type="button" class="ml-btn2" data-remove>${t('mail.remove')}</button></nav></article>`;
}

function composeHtml() {
  const to = compose.to;
  return `<form class="ld-card ml-form" autocomplete="off">
    <label>${t('mail.to')}<span class="ml-to">${to ? `<span class="ml-chip"><span class="ml-face">${miniatureOf(to)}</span><b>${esc(nm(to.name))}</b> <span class="dim">${esc(nm(to.house))}</span><button type="button" data-unpick aria-label="×">×</button></span>`
      : `<input name="to" placeholder="${esc(t('mail.toPh'))}" maxlength="80"><span class="ml-found" role="listbox"></span>`}</span></label>
    <label>${t('mail.subject')}<input name="subject" maxlength="120" value="${esc(compose.subject)}"></label>
    <label>${t('mail.body')}<textarea name="body" rows="9" maxlength="4000">${esc(compose.body)}</textarea></label>
    <button class="btn">${t('mail.send')}</button><p role="status" class="ml-note">${esc(note)}</p></form>`;
}

function render() {
  document.title = `${t('mail.h')} — World of Rulers`;
  root.innerHTML = `<h1 class="enc-h">${t('mail.h')}</h1>${tabs()}${view.compose ? composeHtml() : view.letter ? letterHtml() : boxHtml()}`;
}

async function load() {
  note = '';
  view = mailView(location.hash);
  if (view.compose) {
    compose = { to: null, subject: compose.subject, body: compose.body };
    if (view.to) {
      const l = await account.lord.page(view.to).catch(() => null);
      if (l && !l.mine) compose.to = { id: l.id ?? view.to, name: l.name, house: l.house, sex: l.sex, look: l.look };
    }
    render();
    return;
  }
  list = null; letter = null; status = 'mail.loading'; render();
  try {
    if (view.letter) { letter = await account.mail.get(view.letter); if (!letter) status = 'mail.err.gone'; else dispatchEvent(new Event('wor:mail')); }
    else list = await account.mail.box(view.box);
  } catch (e) { status = e.code === 'mail_no_lord' ? 'mail.err.no_lord' : 'mail.error'; }
  if (!signal?.aborted) render();
}

// «Кому»: подсказки по имени или дому, выбор из списка
let findTimer = 0, found = [];
root.addEventListener('input', (e) => {
  if (e.target.name === 'subject') compose.subject = e.target.value;
  if (e.target.name === 'body') compose.body = e.target.value;
  if (e.target.name !== 'to') return;
  clearTimeout(findTimer);
  const q = e.target.value.trim(), box = root.querySelector('.ml-found');
  if (!q) { box.innerHTML = ''; return; }
  findTimer = setTimeout(async () => {
    found = await account.mail.find(q).catch(() => []);
    if (!box.isConnected) return;
    box.innerHTML = found.map((c, i) => `<button type="button" role="option" data-pick="${i}"><span class="ml-face">${miniatureOf(c)}</span><b>${esc(nm(c.name))}</b> <span class="dim">${esc(nm(c.house))}</span></button>`).join('');
  }, 250);
});
root.addEventListener('click', async (e) => {
  const pick = e.target.closest('[data-pick]');
  if (pick) { compose.to = found[Number(pick.dataset.pick)]; render(); root.querySelector('[name=subject]')?.focus(); return; }
  if (e.target.closest('[data-unpick]')) { compose.to = null; render(); root.querySelector('[name=to]')?.focus(); return; }
  if (e.target.closest('[data-reply]') && letter) {
    const { subject } = letterText(letter, getLang());
    compose.subject = /^re:/i.test(subject) ? subject : t('mail.re', { s: subject }).slice(0, 120);
    compose.body = '';
  }
  const ans = e.target.closest('[data-answer]');
  if (ans && letter) {
    for (const b of root.querySelectorAll('[data-answer]')) b.disabled = true;
    try {
      letter = await account.mail.answer(letter.id, ans.dataset.answer === '1');
      if (ans.dataset.answer === '1') dispatchEvent(new Event('wor:lord')); // новая миниатюра в полосе
    } catch (err) { note = t(mailError(err.code)); }
    render();
    return;
  }
  const rm = e.target.closest('[data-remove]');
  if (rm && letter) {
    rm.disabled = true;
    try { await account.mail.remove(letter.id); const box = letter.box; letter = null; flash = 'mail.removed'; flashUntil = Date.now() + 5000; location.hash = box; } catch (err) { note = t(mailError(err.code)); render(); }
  }
});
root.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target, btn = form.querySelector('.btn');
  const say = (key) => { note = t(key); form.querySelector('.ml-note').textContent = note; };
  if (!compose.to) return say('mail.pick');
  btn.disabled = true;
  try {
    await account.mail.send(compose.to.id, compose.subject, compose.body);
    compose = { to: null, subject: '', body: '' };
    flash = 'mail.sent'; flashUntil = Date.now() + 5000; // «Письмо отправлено» — сразу после отправки
    location.hash = 'out';
  } catch (err) { say(mailError(err.code)); btn.disabled = false; }
});
addEventListener('hashchange', load, { signal });
onLangChange(render, signal);
load();
}
