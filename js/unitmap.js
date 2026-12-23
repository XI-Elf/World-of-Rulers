// Лорд игрока на общей карте: миниатюра на его клетке, дорога и полоса приказов внизу.
// Лорд выбран — касание клетки показывает дорогу и время, «Идти» отправляет его; не выбран — клетка открывается.
import { hexCenter, fieldPath, formatCode } from './coords.js';
import { loadLord, whereIs, routeTo, go, stop, appear, isSelected, select } from './unit.js';
import { marchAt, duration, loadGround } from './march.js';
import { miniatureOf } from './lordface.js';
import { marchError } from './unitstrings.js';
import { GROUND } from '../supabase/functions/_shared/domainshape.js';
import { esc, fmt } from './common.js';
import { t, plural, onLangChange } from './i18n.js';

export function mountUnit(view) {
  const main = view.canvas.parentElement;
  const pin = Object.assign(document.createElement('button'), { type: 'button', className: 'unit-pin', hidden: true });
  const bar = Object.assign(document.createElement('div'), { className: 'unit-bar', hidden: true });
  main.append(pin, bar);
  let lord = null, plan = null, note = '', busy = false, turn = 0;

  const line = (ctx, dpr, cells, color, dash) => {
    const p = cells.map(([x, y]) => { const c = hexCenter(x, y); return view.toScreen(c.X, c.Y); });
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = 'rgba(20,16,10,.75)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
    const [ex, ey] = p[p.length - 1];
    ctx.setLineDash([]); ctx.beginPath(); ctx.arc(ex, ey, 6, 0, 7); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = '#1d140a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  };
  view.onMarks = (ctx, dpr) => {
    if (plan && !plan.path) line(ctx, dpr, [[plan.x, plan.y]], '#f0d9a0', []);
    const at = whereIs(lord);
    pin.hidden = !at;
    if (!at) return;
    const a = hexCenter(at.x, at.y), next = at.cells[at.done + 1], b = next ? hexCenter(...next) : a;
    const X = a.X + (b.X - a.X) * at.part, Y = a.Y + (b.Y - a.Y) * at.part;
    if (isSelected(lord)) {
      if (at.walking) line(ctx, dpr, at.cells.slice(at.done), '#f0d9a0', plan ? [2, 7] : []);
      if (plan?.path) line(ctx, dpr, plan.cells, '#9fd3ff', [8, 7]);
    }
    const [sx, sy] = view.toScreen(X, Y);
    // миниатюра держится над клеткой острым низом; вблизи растёт вместе с картой
    const w = Math.max(38, Math.min(76, view.cam.s * 0.9));
    pin.style.width = `${w}px`;
    pin.style.transform = `translate(${sx - w / 2}px, ${sy - w * 1.1547}px)`;
  };

  const code = (c) => { try { return formatCode(c.x, c.y); } catch { return ''; } };
  const link = (c) => `<a href="${fieldPath(c.x, c.y)}">${code(c)}</a>`;
  function text(at) {
    if (note) return note;
    if (plan?.path) return t('march.plan', { to: link(plan), n: fmt(plan.steps), cells: plural(plan.steps, 'pl.cell'), time: duration(plan.sec) });
    if (plan) return t('march.appearAt', { at: link(plan) });
    if (!at) return t('march.choose');
    return at.walking ? t('march.walking', { to: link(at.to), time: duration(at.rest) }) : t('march.pick', { at: link(at) });
  }
  function draw() {
    const on = isSelected(lord), at = whereIs(lord);
    pin.classList.toggle('on', on);
    bar.hidden = !on;
    main.classList.toggle('has-unit', on);
    if (on) {
      const b = (act, key, kind = '') => `<button type="button" data-act="${act}" class="${kind}"${busy ? ' disabled' : ''}>${t(key)}</button>`;
      bar.innerHTML = `<a class="ub-face" href="/lord/unit" title="${esc(t('unit.manage'))}">${miniatureOf(lord)}</a>
        <div class="ub-text"><b>${esc(lord.name)}</b><span role="status">${text(at)}</span></div>
        <div class="ub-acts">${plan ? b(plan.path ? 'go' : 'appear', plan.path ? 'march.go' : 'march.appear', 'ub-main') + b('cancel', 'march.cancel') : at?.walking ? b('stop', 'march.stop') : ''}
        <button type="button" class="ub-x" data-act="off" title="${esc(t('unit.unselect'))}" aria-label="${esc(t('unit.unselect'))}">×</button></div>`;
    }
    view.draw();
  }
  const setLord = (l) => {
    lord = l;
    if (l) { pin.innerHTML = miniatureOf(l); pin.title = l.name; pin.setAttribute('aria-label', t('unit.find1', { name: l.name })); }
    draw();
  };

  pin.addEventListener('click', () => {
    if (!isSelected(lord)) { select(lord); draw(); return; }
    const at = whereIs(lord);
    if (at) location.assign(fieldPath(at.x, at.y));
  });
  bar.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act || busy) return;
    note = ''; turn++;
    if (act === 'off') { select(null); plan = null; return draw(); }
    if (act === 'cancel') { plan = null; return draw(); }
    busy = true; draw();
    try {
      const l = act === 'stop' ? await stop() : act === 'appear' ? await appear(plan) : await go(lord, plan);
      plan = null; busy = false; setLord(l);
    } catch (err) { plan = null; note = marchError(err.code); busy = false; draw(); }
  });

  const refresh = () => loadLord().then(setLord).catch(() => { /* сервер недоступен: карта без лорда */ });
  refresh();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !busy) refresh(); });
  onLangChange(() => { note = ''; draw(); });
  // идущий лорд двигается сам: дорога и время известны, сервер спрашивать не нужно
  setInterval(() => {
    if (document.visibilityState === 'hidden' || !lord?.place?.path) return;
    const at = whereIs(lord);
    if (isSelected(lord) && !plan && !note && !busy) { const s = bar.querySelector('[role=status]'); if (at.walking && s) s.innerHTML = text(at); else draw(); }
    if (!at.walking) lord = { ...lord, place: { ...lord.place, x: at.x, y: at.y, path: '' } };
    view.draw();
  }, 1000);

  return {
    /** Касание клетки: true — его взял на себя выбранный лорд. */
    pick(f) {
      if (!isSelected(lord)) return false;
      if (busy) return true;
      const my = ++turn;
      note = '';
      const fail = (c) => { plan = null; note = marchError(c); draw(); };
      if (!lord.place) {
        loadGround().then((g) => {
          if (my !== turn) return;
          const c = g.at(f.x, f.y);
          if (c === GROUND.SEA || c === GROUND.INLAND) fail('water'); else { plan = { x: f.x, y: f.y }; draw(); }
        }, () => fail('offline'));
        return true;
      }
      routeTo(lord, f).then((r) => {
        if (my !== turn) return;
        if (r.code) return fail(r.code);
        const at = whereIs(lord);
        plan = { x: f.x, y: f.y, ...r, cells: marchAt({ x: at.x, y: at.y, path: r.path }, 0).cells };
        draw();
      }, () => fail('offline'));
      return true;
    },
  };
}
