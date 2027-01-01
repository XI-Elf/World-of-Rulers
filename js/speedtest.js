// Замер скорости карты на самом устройстве: /map?speed. Сама двигает и приближает карту на разных масштабах,
// потом просит потрогать её и показывает отчёт, который можно скопировать. Нужен, потому что видеокарту
// телефона нельзя проверить ни в облаке, ни на компьютере. Ничего никуда не отправляет.
import { BUILD } from './buildinfo.js';
import { glReason, probeGL, probeText } from './terrain/glcheck.js';

const GOAL = 200; // мс: дольше — игрок замечает задержку ответа (порог «хорошо» у INP)
const PLACE = [2700, 1000]; // лес в середине материка: здесь на карте больше всего деревьев
const SCALES = [0.4, 1, 3, 10, 30, 60, 100]; // css-пикселей на инь: от всего материка до самого крупного плана
const DRAG_MS = 1200, TOUCH_S = 15;

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const frame = () => new Promise((ok) => requestAnimationFrame(ok));

/** Сводка по промежуткам между кадрами, мс. */
export function summary(gaps) {
  const s = [...gaps].sort((a, b) => a - b), n = s.length;
  if (!n) return { avg: 0, p95: 0, worst: 0 };
  return { avg: s.reduce((a, b) => a + b, 0) / n, p95: s[Math.min(n - 1, Math.floor(n * 0.95))], worst: s[n - 1] };
}

/** Текст отчёта из результатов замера. */
export function report(r) {
  const ms = (v) => `${Math.round(v)} мс`;
  const worst = Math.max(0, ...r.steps.flatMap((s) => [s.zoom, s.touch]));
  const verdict = (v) => (v <= GOAL ? 'цель выполнена' : 'дольше цели');
  return [
    `Скорость карты World of Rulers, выкладка ${r.build}`,
    `Видеокарта: ${r.gpu}`,
    ...(r.flat ? [`Карта рисуется без WebGL. Причина: ${r.flat.reason || 'не записана'}`, ...r.flat.probe] : []),
    `Экран: ${r.screen}; браузер: ${r.agent}`,
    `Карта готова через ${(r.ready / 1000).toFixed(1)} с; остановки при загрузке: ${r.load.length ? `${r.load.length}, худшая ${ms(Math.max(...r.load))}` : 'нет'}`,
    ...r.steps.map((s) => `×${s.scale}: кадр ${s.drag.avg.toFixed(1)} мс (95 %: ${ms(s.drag.p95)}, худший ${ms(s.drag.worst)}), касание ${ms(s.touch)}, зум ${ms(s.zoom)}, чёткость ${Math.round(s.quality * 100)} %`),
    `Ответ карты, худший: ${ms(worst)} — ${verdict(worst)} (${GOAL} мс)`,
    r.inp == null ? 'Касания рукой: не измерены' : `Касания рукой (INP), худшее: ${ms(r.inp)} — ${verdict(r.inp)}`,
  ].join('\n');
}

/** Ждёт, пока видеокарта закончит всё, что ей поручено: до этого картинки на экране ещё нет. Без WebGL (gl — null) — до следующего кадра. */
async function gpuDone(gl) {
  if (!gl) { await frame(); return; }
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  for (let i = 0; i < 2000; i++) {
    const s = gl.clientWaitSync(f, 0, 0);
    if (s !== gl.TIMEOUT_EXPIRED) break;
    await sleep(1);
  }
  gl.deleteSync(f);
}
/** Время от действия до готового кадра. */
async function response(gl, act) {
  const t0 = performance.now();
  act();
  await frame(); await sleep(0); // кадр карты нарисован в этом же requestAnimationFrame
  await gpuDone(gl);
  return performance.now() - t0;
}

async function measure(view, gl, scale) {
  const c = view.canvas, r = c.getBoundingClientRect();
  view.flyTo(...PLACE, scale, true);
  await sleep(700);
  const at = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: r.left + x, clientY: r.top + y }));
  const x0 = r.width * 0.7, y0 = r.height * 0.7, step = (t) => [x0 - (r.width * 0.45 * t) / DRAG_MS, y0 - (r.height * 0.45 * t) / DRAG_MS];
  at('pointerdown', x0, y0);
  const touch = await response(gl, () => at('pointermove', x0 - 20, y0 - 20));
  const gaps = [], t0 = performance.now();
  for (let last = await frame(), now; (now = await frame()) - t0 < DRAG_MS; last = now) { gaps.push(now - last); at('pointermove', ...step(now - t0)); }
  const quality = view.terrain?.pace.quality ?? 1;
  at('pointerup', ...step(DRAG_MS));
  await sleep(600);
  const zoom = await response(gl, () => view.zoomBy(1.3));
  await sleep(500);
  return { scale, drag: summary(gaps), touch, zoom, quality };
}

/** Касания рукой: худшее время ответа за seconds секунд; null — браузер не умеет или касаний не было. */
async function byHand(seconds, tick) {
  let worst = null, po;
  try {
    po = new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) worst = Math.max(worst ?? 0, e.duration); });
    po.observe({ type: 'event', durationThreshold: 16 });
  } catch { return null; }
  for (let s = seconds; s > 0; s--) { tick(s); await sleep(1000); }
  po.disconnect();
  return worst;
}

export async function speedTest(view, system) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:60;max-width:560px;max-height:60vh;overflow:auto;padding:10px 12px;border-radius:8px;background:#fffffff2;color:#222;font:14px/1.4 system-ui,sans-serif;box-shadow:0 2px 12px #0006';
  document.body.append(box);
  const text = document.createElement('div'), row = document.createElement('div');
  text.style.cssText = 'white-space:pre-wrap;user-select:text'; row.style.cssText = 'display:flex;gap:8px;margin-top:8px';
  box.append(text, row);
  const button = (label, fn) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label }); b.style.cssText = 'padding:10px 14px;font:inherit'; b.onclick = fn; row.append(b); return b; };
  // без WebGL меряем 2D-карту: её и видит игрок; в отчёте — почему WebGL не запустился
  const gl = system ? system.gl.gl : null, readyAt = system ? system.readyAt : performance.now();
  const flat = system ? null : { reason: glReason(), probe: probeText(probeGL()) };
  text.textContent = 'Замер скорости карты: готовлю лес…';
  for (let i = 0; i < 120 && !(system ? system.gl.trees : view.treeFallback); i++) await sleep(250);
  const load = [];
  try { const po = new PerformanceObserver((l) => load.push(...l.getEntries().map((e) => e.duration))); po.observe({ type: 'longtask', buffered: true }); await sleep(100); po.disconnect(); } catch { /* браузер не умеет */ }
  text.textContent = (flat ? `Карта рисуется без WebGL. Причина: ${flat.reason}\n${flat.probe.join('\n')}\n\n` : '') + 'Замер скорости карты займёт около 40 секунд. Пока карта двигается сама, не трогайте экран.';
  await new Promise((ok) => button('Начать', ok));
  row.replaceChildren();
  const pick = view.onPick;
  view.onPick = () => {}; // касания во время замера не открывают клетки
  const steps = [];
  for (const [i, s] of SCALES.entries()) { text.textContent = `Замер ${i + 1} из ${SCALES.length}…`; steps.push(await measure(view, gl, s)); }
  view.flyTo(...PLACE, 30, true);
  const inp = await byHand(TOUCH_S, (s) => { text.textContent = `Теперь потрогайте карту: двигайте, приближайте, нажимайте + и −. Осталось ${s} с`; });
  view.onPick = pick;
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const out = report({
    build: BUILD, gpu: gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'не используется', flat,
    screen: `${view.W}×${view.H}, плотность ${devicePixelRatio}`, agent: navigator.userAgent,
    ready: readyAt, load, steps, inp,
  });
  text.textContent = out;
  const copy = button('Скопировать', async () => {
    try { await navigator.clipboard.writeText(out); copy.textContent = 'Скопировано'; }
    catch { getSelection().selectAllChildren(text); copy.textContent = 'Выделено: скопируйте вручную'; }
  });
  button('Закрыть', () => box.remove());
  return out;
}
