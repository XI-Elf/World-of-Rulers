// Фоновый поток: строит данные гексов и визуальные поля всей карты, чтобы не тормозить страницу.
// Пока он работает, на экране — прежняя 2D-карта.
import { buildTerrainData, savingDone } from './build.js';

self.onmessage = async (e) => {
  try {
    const data = await buildTerrainData(e.data);
    // готовые поля лежат частями одного буфера — каждый буфер в списке передачи только один раз
    const transfer = [...new Set(Object.values(data.arrays).concat([data.cells, data.elevationValues]).map((a) => a.buffer))];
    self.postMessage({ ok: true, data }, transfer);
  } catch (err) {
    self.postMessage({ ok: false, error: String(err && err.stack || err) });
  }
  await savingDone(); // посчитанное — на устройство (js/terrain/build.js), потом поток закрывается сам
  self.close();
};
