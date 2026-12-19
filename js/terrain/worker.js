// Фоновый поток: строит данные гексов и визуальные поля всей карты, чтобы не тормозить страницу.
// Пока он работает, на экране — прежняя 2D-карта.
import { buildTerrainData } from './build.js';

self.onmessage = async (e) => {
  try {
    const data = await buildTerrainData(e.data);
    const transfer = Object.values(data.arrays).map((a) => a.buffer).concat([data.cells.buffer, data.elevationValues.buffer]);
    self.postMessage({ ok: true, data }, transfer);
  } catch (err) {
    self.postMessage({ ok: false, error: String(err && err.stack || err) });
  }
};
