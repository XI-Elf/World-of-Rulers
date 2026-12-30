// Подготовка картинок для видеопамяти: распаковка, уменьшение, чтение пикселей. На телефоне это сотни
// миллисекунд, поэтому делает их фоновый поток (texworker.js), а страница только отдаёт готовые пиксели
// видеокарте — по одной картинке, без долгих остановок. Нет OffscreenCanvas — те же функции на странице.

/** Ячейки атласа деревьев: 1–4 дерева × 12 строк (6 живых стадий, затем 6 мёртвых; js/trees.js). */
export const COLS = 4, ROWS = 12;

const LIN = Float64Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });

/** Средний цвет картинки в линейном пространстве (каждый четвёртый пиксель). */
export function meanLinear(d) {
  const m = [0, 0, 0];
  for (let i = 0; i < d.length; i += 16) { m[0] += LIN[d[i]]; m[1] += LIN[d[i + 1]]; m[2] += LIN[d[i + 2]]; }
  return m.map((v) => v / (d.length / 16));
}

/** Цвет умножается на прозрачность: так картинки с прозрачным краем смешиваются без тёмной каймы. */
export function premultiply(d) {
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 255) { d[i] = d[i] * a / 255; d[i + 1] = d[i + 1] * a / 255; d[i + 2] = d[i + 2] * a / 255; }
  }
  return d;
}

const canvasOf = (w, h) => (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));

/** Рисунок поверхности → пиксели tw × th и средний цвет. */
export function groundPixels(img, [tw, th]) {
  const cx = canvasOf(tw, th).getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, tw, th); // 1026×1533 → ближайший удобный размер, узор остаётся бесшовным
  const d = cx.getImageData(0, 0, tw, th).data;
  return { px: new Uint8Array(d.buffer), mean: meanLinear(d) };
}

/** Атлас породы → ячейки cw × ch столбиком (слои массива текстур подряд). */
export function atlasPixels(img, [cw, ch]) {
  const n = COLS * ROWS, W = (img.naturalWidth || img.width) / COLS, H = (img.naturalHeight || img.height) / ROWS;
  const cx = canvasOf(cw, ch * n).getContext('2d', { willReadFrequently: true });
  cx.imageSmoothingQuality = 'high';
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cx.drawImage(img, c * W, r * H, W, H, 0, (r * COLS + c) * ch, cw, ch);
  return { px: new Uint8Array(premultiply(cx.getImageData(0, 0, cw, ch * n).data).buffer) };
}

export const MAKE = { ground: groundPixels, atlas: atlasPixels };

const loadImage = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const nextTask = () => new Promise((ok) => setTimeout(ok, 0));

/** Сколько потоков готовят картинки: на слабых телефонах один, на компьютере до трёх — иначе карта ждёт их очередь. */
export const poolSize = (jobs, { hardwareConcurrency: cores = 2, deviceMemory: gb = 8 } = {}) =>
  Math.max(1, Math.min(3, jobs, gb <= 4 ? 1 : Math.floor(cores / 3)));

/**
 * Готовит картинки jobs [{ kind: 'ground' | 'atlas', url, size }] и отдаёт каждую в onReady(i, { px, mean }), как только
 * она готова (порядок любой). Обещание исполняется, когда отданы все.
 */
export function loadPixels(jobs, onReady) {
  const onPage = async (list) => { for (const i of list) { const j = jobs[i]; onReady(i, MAKE[j.kind](await loadImage(j.url), j.size)); await nextTask(); } };
  const all = jobs.map((_, i) => i);
  if (typeof OffscreenCanvas !== 'function' || typeof createImageBitmap !== 'function') return onPage(all);
  return new Promise((resolve, reject) => {
    const left = new Set(all), workers = [];
    let over = false;
    const stop = () => { over = true; for (const w of workers) w.terminate(); };
    const finish = (rest) => { if (over) return; stop(); (rest ? onPage([...left]) : Promise.resolve()).then(resolve, reject); };
    const n = poolSize(jobs.length, navigator);
    for (let k = 0; k < n && !over; k++) {
      let worker;
      try { worker = new Worker(new URL('./texworker.js', import.meta.url), { type: 'module' }); } catch { finish(true); return; }
      workers.push(worker);
      worker.onerror = () => finish(true); // нет модульных потоков или 2D-холста в них — доделываем на странице
      worker.onmessage = ({ data }) => {
        if (over) return;
        if (data.error) { finish(true); return; }
        try { onReady(data.i, data); } catch (e) { stop(); reject(e); return; }
        left.delete(data.i);
        if (left.size) worker.postMessage({ next: true }); else finish(false);
      };
      worker.postMessage({ jobs: all.filter((i) => i % n === k).map((i) => ({ ...jobs[i], i, url: new URL(jobs[i].url, location.href).href })) });
    }
  });
}
