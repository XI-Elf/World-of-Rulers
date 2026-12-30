// Передышка между долгими шагами запуска: страница успевает ответить на касание. Модуль без DOM.
export const breath = () => new Promise((ok) => setTimeout(ok, 0));
/** Долгая работа частями: gen — генератор, каждый yield — место, где можно прерваться; подряд — не дольше ms. */
export async function inParts(gen, ms = 12) {
  for (let t = performance.now(), r; ;) {
    r = gen.next();
    if (r.done) return r.value;
    if (performance.now() - t > ms) { await breath(); t = performance.now(); }
  }
}
