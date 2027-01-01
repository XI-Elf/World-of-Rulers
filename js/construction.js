// Стройка по спецификации автора (01.01.2027): кошторис, ход работ, пауза, ремонт, склады. Разметка без DOM; данные —
// economy_hex (options, project) и economy_settlement (projects, buildings, storages, reserved, worker), миграция
// construction_system; правила и расчёты — на сервере (docs/construction-system.md), здесь только показ и прогноз.
import { esc, fmt } from './common.js';
import { t } from './i18n.js';
import { duration } from './march.js';
import './pawnstrings.js'; // подписи времени
import './constructionstrings.js';

const bld = (code) => t(`eco.b.${code}`), good = (code) => t(`eco.r.${code}`), job = (code) => t(`eco.job.${code}`);
const pct = (bp) => Math.floor(bp / 100);
/** Тысячные товара словами: целые — без дробей, подробные — до тысячной («4,8»). */
const qty = (milli) => (milli / 1000).toLocaleString(undefined, { maximumFractionDigits: 3 });
const list = (use) => Object.entries(use ?? {}).map(([r, q]) => `${good(r).toLowerCase()} ${qty(q)}`).join(', ');

/** Скорость работы юнита, б. п.: (5000 + 100 × навык) × здоровье / 10000 — как в economy.advance. */
export const rate = (skill, health = 10000) => Math.floor(((5000 + 100 * (skill ?? 0)) * health) / 10000);

/**
 * Сколько секунд займут работы у одного исполнителя: навыки по видам работ, выносливость сейчас (б. п.). Отдых — как на
 * сервере: −5 б. п. в минуту работы, на 2000 — отдых до 8000 (+20 в минуту). Прогноз, а не обещание: сервер считает сам.
 */
export function forecast(jobs, skills = {}, energy = 10000) {
  let secs = 0, e = energy * 60; // б. п. × 60, как на сервере
  for (const j of jobs ?? []) {
    const r = rate(skills[j.job]);
    if (r <= 0) return Infinity;
    let left = Math.ceil((j.work * 10000) / r); // секунд работы
    while (left > 0) {
      if (e <= 120000) { const rest = Math.ceil((480000 - e) / 20); secs += rest; e += rest * 20; }
      const k = Math.min(left, Math.ceil((e - 120000) / 5));
      secs += k; left -= k; e -= 5 * k;
    }
  }
  return secs;
}

/** Недостающее по кошторису сервера (need: { товар: [нужно, есть] }): [[товар, единиц]]. */
export const shortOf = (opt) => Object.entries(opt?.need ?? {}).map(([r, [n, have]]) => [r, Math.ceil((n - have) / 1000)]).filter(([, n]) => n > 0);
/** Цена недостающего у купца, микромонеты: по позиции вверх до микромонеты, как в economy_do (supply). */
export const shortCost = (cat, opt) => shortOf(opt).reduce((sum, [r, n]) => sum + Math.ceil((n * cat.resources.find((v) => v.code === r).price * cat.supply_bp) / 1e4), 0);

/** Работы кошториса: вид, база в минутах, материалы; итог и прогноз времени лорда. */
function jobsList(opt, worker) {
  const rows = opt.jobs.map((j) => `<li>${job(j.job)}<span>${list(j.use) || t('eco.job.free')}</span><small>${duration(j.work)}</small></li>`).join('');
  const secs = forecast(opt.jobs, opt.skill, worker?.energy ?? 10000), total = {};
  for (const j of opt.jobs) for (const [r, q] of Object.entries(j.use ?? {})) total[r] = (total[r] || 0) + q;
  return `<ul class="bld-jobs">${rows}</ul><p class="dim">${Number.isFinite(secs) ? t('con.forecast', { time: duration(secs) }) : t('eco.err.skill')}${Object.keys(total).length ? `. ${t('eco.total', { list: list(total) })}` : ''}</p>`;
}

/**
 * Один вариант на гексе (ответ economy_hex, options[]): новая постройка, следующая стадия или ремонт. Кнопка — только если
 * сервер не назвал причину; при нехватке материалов — докупка у купца.
 */
export function optionRow(cat, eco, opt, { busy = false, icon = () => '', gives: about = () => '' } = {}) {
  const b = cat.buildings.find((x) => x.code === opt.type), off = busy ? ' disabled' : '';
  const head = opt.kind === 'repair' ? t('con.repair.title', { n: pct(10000 - opt.deficit) }) : bld(opt.type);
  const verb = opt.kind === 'repair' ? 'con.repair' : opt.kind === 'upgrade' ? 'eco.hex.upgrade' : opt.type === 'market' ? 'eco.hex.rebuild' : 'eco.hex.build';
  const data = opt.kind === 'repair' ? 'data-bld="repair"' : `data-bld="build" data-type="${esc(opt.type)}" data-version="${opt.version}"`;
  const gives = opt.kind === 'repair' ? t('con.repair.gives') : b ? about(b) : '';
  let why = '';
  if (opt.why === 'no_goods') {
    const short = shortOf(opt), cost = shortCost(cat, opt), market = !!eco.works?.market;
    why = `<p class="neg small">${t('eco.miss', { list: short.map(([r, n]) => `${good(r).toLowerCase()} ${fmt(n)}`).join(', ') })}</p>${market && cost <= eco.cash
      ? `<button type="button" class="btn pawn-go" data-bld="supply" ${opt.kind === 'repair' ? 'data-repair="1"' : `data-type="${esc(opt.type)}"`} data-max="${cost}"${off}>${t('eco.supply', { cost: `${(cost / 1e6).toLocaleString()} ${t('eco.coins')}` })}</button>`
      : `<p class="dim small">${t(market ? 'eco.err.no_money' : 'eco.supply.market')}</p>`}`;
  } else if (opt.why) why = ` <span class="neg small">${t(`eco.err.${opt.why}`)}</span>`;
  return `<li>${icon(opt.type)}<div><b>${head}</b>${gives ? `<p>${gives}</p>` : ''}${jobsList(opt, eco.worker)}
    <button type="button" class="btn pawn-go" ${data}${opt.why || busy ? ' disabled' : ''}>${t(verb)}</button>${why}</div></li>`;
}

/** Сколько базовых секунд осталось и за сколько настоящих при нынешней скорости (rate — б. п. всех работающих). */
export function left(p) {
  const rest = p.jobs.reduce((n, j) => n + j.work - j.done, 0);
  return { rest, secs: p.rate > 0 ? Math.ceil((rest * 10000) / p.rate) : null };
}
/** Доля сделанного у проекта, 0–1. */
export const share = (p) => { const all = p.jobs.reduce((n, j) => n + j.work, 0); return all ? p.jobs.reduce((n, j) => n + j.done, 0) / all : 0; };

/**
 * Работа на гексе (ответ economy_hex, project; или строка projects страницы поселения): вид и стадия, что сейчас делают,
 * доля готового, материалы, кто работает, почему стоит; кнопки — пауза, вернуться, взять инструмент, отменить.
 * here — лорд стоит на этом гексе (вернуться к работе можно только так).
 */
export function projectPanel(cat, eco, p, { busy = false, here = false, now = Date.now() } = {}) {
  const off = busy ? ' disabled' : '', cur = p.jobs.find((j) => j.done < j.work), { secs } = left(p), d = share(p);
  const title = t(`con.kind.${p.kind}`, { name: bld(p.type), was: p.was ? bld(p.was) : '' });
  const jobs = `<ol class="con-jobs">${p.jobs.map((j) => `<li class="${j.done >= j.work ? 'done' : j === cur ? 'now' : ''}">${job(j.job)} <small>${Math.floor((100 * j.done) / j.work)} %</small></li>`).join('')}</ol>`;
  const goods = Object.entries(p.goods ?? {}).map(([r, [res, used]]) => `${good(r).toLowerCase()} ${t('con.used', { used: qty(used), all: qty(res) })}`).join(', ');
  const units = (p.units ?? []).map((u) => t('con.unit', { e: pct(u.energy), tool: u.tool == null ? '—' : `${pct(u.tool)} %` }) + (u.resting ? ` ${t('con.resting')}` : '')).join('; ');
  const state = p.why ? `<p class="neg small">${t(`con.why.${p.why}`)}</p>` : secs != null ? `<p>${t('con.left', { left: `<b data-ends="${Math.round(now + secs * 1000)}">${duration(secs)}</b>` })}</p>` : '';
  const btn = (kind, text, extra = '') => `<button type="button" class="btn pawn-go" data-bld="${kind}" data-project="${p.id}"${extra}${off}>${t(text)}</button>`;
  const tools = [
    p.status === 'running' && !p.why ? btn('pause', 'con.pause') : '',
    (p.why === 'manual' || p.why === 'nobody') ? btn('resume', 'con.resume', here ? '' : ' disabled') : '',
    p.why === 'no_tool' ? btn('equip', 'con.equip') : '',
    btn('cancel_build', 'con.cancel'),
  ].join(' ');
  return `<div class="con-project"><p><b>${title}</b>: ${t('eco.sites.done', { n: Math.floor(100 * d) })}</p><progress max="1" value="${d.toFixed(3)}"></progress>
    ${jobs}${cur ? `<p class="small">${t('con.now', { job: job(cur.job) })}</p>` : ''}${state}${goods ? `<p class="dim small">${t('con.goods', { list: goods })}</p>` : ''}
    ${units ? `<p class="dim small">${units}</p>` : ''}${p.kind === 'new' || !p.why ? `<p class="dim small">${t(p.kind === 'repair' ? 'con.serves.repair' : p.kind === 'upgrade' ? 'con.serves' : 'con.site')}</p>` : ''}
    <p>${tools}</p></div>`;
}

/** Качество и состояние готовой постройки (buildings[] страницы): строка под названием. */
export function buildingState(b) {
  if (!b) return '';
  const q = b.baseline ? t('con.quality.base', { n: pct(b.quality) }) : t('con.quality', { n: pct(b.quality) });
  return `${q}, ${t('con.condition', { n: (b.condition / 100).toLocaleString(undefined, { maximumFractionDigits: 1 }) })}`;
}

/** Склады поселения: класс, вместимость, занято (резервы строек — часть занятого), в пути, свободно; служебный запас отдельно. */
export function storagesCard(eco) {
  const inn = (nano) => (nano / 1e9).toLocaleString(undefined, { maximumFractionDigits: 3 });
  const rows = (eco.storages ?? []).map((s) => {
    if (s.class === 'legacy') return `<li><span>${t('con.store.legacy')}</span><b>${inn(s.used)} ${t('con.inn')}</b><p class="dim small">${t('con.store.legacy.note')}</p></li>`;
    const free = Math.max(0, s.capacity - s.used - s.inbound);
    return `<li><span>${t(`con.store.${s.class}`)}${s.x != null ? ` <small>${s.x}, ${s.y}</small>` : ''}</span><b>${t('con.store.row', { used: inn(s.used), all: inn(s.capacity), free: inn(free) })}</b>${s.inbound ? `<p class="dim small">${t('con.store.inbound', { n: inn(s.inbound) })}</p>` : ''}</li>`;
  }).join('');
  const res = Object.entries(eco.reserved ?? {}).map(([r, q]) => `${good(r).toLowerCase()} ${qty(q)}`).join(', ');
  return `${rows ? `<ul class="eco-lines con-stores">${rows}</ul>` : `<p class="dim">${t('con.store.none')}</p>`}${res ? `<p class="small">${t('con.reserved', { list: res })}</p>` : ''}`;
}
