// Фоновый поток картинок ландшафта (js/terrain/pixels.js). Следующую (она уже готовится) отдаёт, когда страница приняла прежнюю:
// в памяти не копятся десятки мегабайт пикселей, и видеокарта получает их по одной за кадр.
import { MAKE } from './pixels.js';

let go = null;
self.onmessage = async ({ data }) => {
  if (data.next) { go?.(); return; }
  let taken = Promise.resolve();
  try {
    for (let i = 0; i < data.jobs.length; i++) {
      const j = data.jobs[i];
      const r = await fetch(j.url);
      if (!r.ok) throw new Error(`${j.url}: ${r.status}`);
      const bmp = await createImageBitmap(await r.blob());
      const out = MAKE[j.kind](bmp, j.size);
      bmp.close();
      await taken;
      taken = new Promise((ok) => { go = ok; });
      self.postMessage({ i, ...out }, [out.px.buffer]);
    }
  } catch (e) { self.postMessage({ error: String(e && e.message || e) }); }
};
