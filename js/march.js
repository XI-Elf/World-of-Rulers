// Переходы пешек (клиент): дорога к клетке, вид клетки для первого появления и подписи времени. Модуль без DOM.
import { GROUND } from '../supabase/functions/_shared/domainshape.js';
import { loadGround, findRoute } from './route.js';
import { t, locale } from './i18n.js';

let worker = null, seq = 0;
const waits = new Map();
function start() {
  const w = new Worker(new URL('./routeworker.js', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }) => { waits.get(data.id)?.done(data.road); waits.delete(data.id); };
  w.onerror = () => { // поток не запустился (старый браузер): дорогу ищет сама страница
    worker = null; w.terminate();
    for (const [id, { from, to, done }] of waits) { waits.delete(id); here(from, to).then(done); }
    broken = true;
  };
  return w;
}
let broken = typeof Worker === 'undefined';
const here = (from, to) => loadGround().then((g) => findRoute(g, from, to), () => ({ code: 'offline' }));

/** Дорога от клетки from к клетке to: { dirs, path, cost, steps, sec } или { code } (js/route.js). */
export function routeTo(from, to) {
  const a = { x: from.x, y: from.y }, b = { x: to.x, y: to.y };
  if (broken) return here(a, b);
  worker ??= start();
  return new Promise((done) => { const id = ++seq; waits.set(id, { from: a, to: b, done }); worker.postMessage({ id, from: a, to: b }); });
}

/** Можно ли появиться в клетке: null — да, иначе код ошибки. */
export async function landCode(at) {
  try { const g = (await loadGround()).at(at.x, at.y); return g === GROUND.GOOD || g === GROUND.ROUGH ? null : 'water'; } catch { return 'offline'; }
}

/** Время пути: «25″», «6′ 24″», «1 ч 20′», «2 д 3 ч». */
export function duration(sec) {
  const s = Math.max(0, Math.ceil(sec - 1e-6)), m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d) return `${t('time.d', { n: d })} ${t('time.h', { n: h % 24 })}`;
  if (h) return `${t('time.h', { n: h })} ${m % 60}′`;
  return m ? `${m}′ ${s % 60}″` : `${s}″`;
}

/** Время прибытия через sec секунд: «Сегодня 20:41:06», «Завтра 08:00:00», «27 декабря 08:00:00». */
export function arrival(sec, now = new Date()) {
  const at = new Date(now.getTime() + sec * 1000), day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(at) - day(now)) / 86400e3);
  const date = days === 0 ? t('time.today') : days === 1 ? t('time.tomorrow') : at.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
  return `${date} ${at.toLocaleTimeString('en-GB')}`;
}
