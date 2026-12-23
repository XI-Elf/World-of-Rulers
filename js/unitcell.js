// Лорды на странице клетки: миниатюры на местах поля, «Выбранные юниты» слева и действие «Идти сюда» под полем.
import { parseCode, fieldPath, formatCode } from './coords.js';
import { fieldSlots, FIELD_W } from './fieldslots.js';
import { account } from './account.js';
import { loadLord, whereIs, routeTo, go, stop, appear, isSelected, select } from './unit.js';
import { duration } from './march.js';
import { miniatureOf } from './lordface.js';
import { marchError } from './unitstrings.js';
import { $, esc, fmt } from './common.js';
import { t, plural, onLangChange } from './i18n.js';

let cell = null;
try { cell = parseCode(decodeURIComponent(location.pathname.replace(/^\/map\//, ''))); } catch { /* ошибку показывает cell.js */ }

if (cell) {
  let lord = null, here = [], road = null, note = '', busy = false, failed = false;
  const slots = fieldSlots().sort((a, b) => a.ring - b.ring); // сначала середина, потом внутренний гекс, потом внешнее кольцо
  const layer = Object.assign(document.createElement('div'), { className: 'field-lords' });
  const link = (c) => `<a href="${fieldPath(c.x, c.y)}">${formatCode(c.x, c.y)}</a>`;
  const isHere = (at) => at && at.x === cell.x && at.y === cell.y;

  function drawField() {
    layer.innerHTML = here.map((l, i) => {
      const s = slots[i], name = esc(`${l.name}, ${t('unit.house', { house: l.house })}`), href = l.mine ? '/lord' : `/lord/${Number(l.id)}`;
      return `<a href="${href}" class="field-lord" title="${name}" style="left:${s.left}%;top:${s.top}%;width:${100 / FIELD_W}%">${miniatureOf(l, name)}</a>`;
    }).join('');
    if ($('field').querySelector('.field-svg')) $('field').append(layer);
  }

  function state(at) {
    if (!at) return t('march.noPlace');
    return at.walking ? t('march.walking', { to: link(at.to), time: duration(at.rest) }) : t('march.stands', { at: link(at) });
  }
  function drawUnits() {
    const at = whereIs(lord), on = isSelected(lord);
    $('units').innerHTML = !lord ? `<p class="dim">${t('units.none')}</p>`
      : `<div class="unit-row"><a class="unit-face" href="/lord/unit" title="${esc(t('unit.manage'))}">${miniatureOf(lord)}</a>
        <div><b>${esc(lord.name)}</b><p class="dim">${on ? state(at) : t('units.none')}</p>
        <button type="button" class="link" data-act="${on ? 'off' : 'on'}">${t(on ? 'unit.unselect' : 'unit.select')}</button></div></div>`;
  }
  function drawActions() {
    const panel = $('act-panel'), on = isSelected(lord), at = whereIs(lord), tabs = document.querySelector('.act-tabs');
    tabs.setAttribute('aria-disabled', String(!on));
    tabs.firstElementChild.classList.toggle('on', on);
    tabs.firstElementChild.textContent = on ? '👣' : '';
    if (on) panel.removeAttribute('data-i18n'); else panel.dataset.i18n = 'act.none';
    if (!on) { panel.textContent = t(failed ? 'march.err.offline' : 'act.none'); return; }
    const btn = (act, key) => `<button type="button" class="btn" data-act="${act}"${busy ? ' disabled' : ''}>${t(key)}</button>`;
    let html;
    if (!at) html = `<p>${t('march.first')}</p>${btn('appear', 'march.appear')}`;
    else if (isHere(at) && !at.walking) html = `<p>${t('march.here')}</p>`;
    else {
      html = !road ? `<p>${t('march.search')}</p>` : road.code === 'here' ? '' : road.code ? `<p>${esc(marchError(road.code))}</p>`
        : `<p>${t('march.cost', { n: fmt(road.steps), cells: plural(road.steps, 'pl.cell'), time: duration(road.sec) })}</p>${isHere(at.to) ? '' : btn('go', 'march.goHere')}`;
      if (at.walking) html += `<p>${state(at)}</p>${btn('stop', 'march.stop')}`;
    }
    panel.innerHTML = `${html}${note ? `<p class="neg" role="alert">${esc(note)}</p>` : ''}`;
  }
  const draw = () => { drawUnits(); drawActions(); };

  async function look() {
    if (!isSelected(lord) || !lord.place) return;
    try { road = await routeTo(lord, cell); } catch { road = { code: 'offline' }; }
    drawActions();
  }
  async function refresh(order = null) { // после приказа — кто на клетке уже по-новому
    const l = await (order ?? loadLord()), h = await account.lord.here(cell.x, cell.y);
    if (order) road = null;
    lord = l; here = h; failed = false;
    drawField(); draw(); look();
  }
  async function act(kind) {
    if (busy) return;
    note = '';
    if (kind === 'on' || kind === 'off') { select(kind === 'on' ? lord : null); draw(); look(); return; }
    busy = true; draw();
    try { await refresh(kind === 'stop' ? stop() : kind === 'appear' ? appear(cell) : go(lord, cell)); } catch (e) { note = marchError(e.code); }
    busy = false; draw();
  }
  for (const id of ['units', 'act-panel']) $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });

  document.addEventListener('field-drawn', drawField);
  const load = () => refresh().catch(() => { failed = true; draw(); });
  load();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !busy) load(); });
  setInterval(() => { if (document.visibilityState !== 'hidden' && !busy) load(); }, 30000); // кто пришёл и ушёл
  onLangChange(() => { drawField(); draw(); });
}
