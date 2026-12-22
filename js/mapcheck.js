// Проверка согласованности данных карты (data/surface.geojson) по гексам — на всех клетках сразу.
// Поверхность, геология и месторождения рождаются в генераторе разными слоями (tools/build_surface.py),
// а игрок видит их вместе на одной клетке. Здесь они сводятся по центрам гексов по тому же правилу,
// что Surface.at (чёт-нечет, позже идущий слой геологии перекрывает раньший; у моря и озера нет
// поверхности, поэтому и месторождений), и считаются расхождения. Чистая функция без DOM:
// её зовут тест (tests/mapcheck.test.mjs) и отчёт (node tools/check_map.mjs).
import { rasterizeCells, scanRings, HEX_ROWS, SURFACES, cellSurf, cellWater, cellShore, SHORE } from './terrain/hexstore.js';

export const STONES = ['granite', 'basalt', 'limestone', 'sandstone', 'marble'];
const BIT = { granite: 1, basalt: 2, limestone: 4, sandstone: 8, marble: 16, clay: 32 };
const ringsOf = (g) => (g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat(1) : []);

/** Размер сетки клеток по data/continent.geojson (как FieldGrid). */
export const gridSize = (continentProps) => ({ w: Math.floor(continentProps.width_yin) + 1, h: Math.floor(continentProps.height_yin / (Math.sqrt(3) / 2)) + 1 });

/**
 * fc — data/surface.geojson. Возвращает счётчики расхождений и примеры клеток ({x, y}).
 * Камень: клетка с поверхностью породы P (гранитные горы…) должна иметь месторождение P;
 * месторождение камня P должно лежать только на клетках поверхности P; геология под клеткой
 * породы — та же порода (сухое русло по горе — допустимо: под руслом та же порода). Глина: каждая клетка поверхности «глина» — с месторождением глины.
 */
export function checkMap(fc, w, h, { examples = 3 } = {}) {
  const cells = rasterizeCells(fc, w, h);
  const N = w * h;
  const has = new Uint8Array(N);          // биты: месторождения камня и глины на клетке
  const geoId = new Uint8Array(N);        // геология клетки: 1 + индекс в geoKinds
  const geoKinds = [];
  const ex = {};
  const add = (k, x, y) => { (ex[k] ||= []).length < examples && ex[k].push({ x, y }); };
  const deps = [];
  for (const f of fc.features) {
    const p = f.properties;
    if (p.layer === 'geology') {
      let id = geoKinds.indexOf(p.kind);
      if (id < 0) { geoKinds.push(p.kind); id = geoKinds.length - 1; }
      scanRings(ringsOf(f.geometry), HEX_ROWS, (y, a, b) => { a = Math.max(0, a); b = Math.min(w, b); if (y >= 0 && y < h && b > a) geoId.fill(id + 1, y * w + a, y * w + b); }, 0, h);
    } else if (p.layer === 'deposit') deps.push(f);
  }
  const stoneOn = Object.fromEntries(STONES.map((s) => [s, 0])); // клетки «камень P», где поверхность не P
  for (const f of deps) {
    const p = f.properties;
    let mask = 0;
    for (const r of p.resources) mask |= BIT[r] || 0;
    scanRings(ringsOf(f.geometry), HEX_ROWS, (y, a, b) => {
      if (y < 0 || y >= h) return;
      a = Math.max(0, a); b = Math.min(w, b);
      for (let x = a; x < b; x++) {
        const i = y * w + x, c = cells[i];
        if (!cellSurf(c)) continue; // море, озеро: у клетки нет поверхности — нет и месторождений
        has[i] |= mask;
        const s = SURFACES[cellSurf(c)];
        for (const st of STONES) if (mask & BIT[st] && s !== st && s !== 'drybed') { stoneOn[st]++; add(`stoneOn.${st}`, x, y); }
      }
    }, 0, h);
  }
  const stone = Object.fromEntries(STONES.map((s) => [s, { cells: 0, noOwn: 0, otherOnly: 0, geoOther: 0, geoNone: 0 }]));
  const clay = { cells: 0, noDeposit: 0, shore: 0, geoOther: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = cells[i], s = SURFACES[cellSurf(c)];
    if (!s || (cellWater(c) && cellWater(c) !== 3)) continue;
    if (STONES.includes(s)) {
      const st = stone[s]; st.cells++;
      if (!(has[i] & BIT[s])) {
        st.noOwn++; add(`noOwn.${s}`, x, y);
        if (has[i] & 31) { st.otherOnly++; add(`otherOnly.${s}`, x, y); }
      }
      const g = geoId[i] ? geoKinds[geoId[i] - 1] : null;
      if (!g) { st.geoNone++; add(`geoNone.${s}`, x, y); } else if (g !== s) { st.geoOther++; add(`geoOther.${s}`, x, y); }
    } else if (s === 'clay') {
      clay.cells++;
      if (!(has[i] & BIT.clay)) { clay.noDeposit++; add('clay.noDeposit', x, y); }
      if (SHORE[cellShore(c)]) clay.shore++;
      const g = geoId[i] ? geoKinds[geoId[i] - 1] : null;
      if (g !== 'clay') clay.geoOther++;
    }
  }
  const sum = (k) => STONES.reduce((n, s) => n + stone[s][k], 0);
  return {
    stone, stoneOn, clay,
    totals: { stoneNoOwn: sum('noOwn'), stoneOtherOnly: sum('otherOnly'), stoneGeoOther: sum('geoOther'), stoneGeoNone: sum('geoNone'),
      stoneOnOtherSurface: STONES.reduce((n, s) => n + stoneOn[s], 0) },
    examples: ex,
  };
}
