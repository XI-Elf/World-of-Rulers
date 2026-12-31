// Размещение диких лесов на карте -> data/trees.bin.gz + data/trees.json.
//
//   node tools/trees_place.mjs
//
// Запускать заново после добавления новой породы (картинки в textures/trees/<порода>.webp и строка
// в TREES в js/trees.js): лес раскладывается только из пород, у которых есть картинки.
//
// Откуда цифры и правила (проверено 22.12.2026):
//  * Доля леса. Леса Европы без России — 227 млн га, больше трети суши (State of Europe's Forests 2020,
//    Forest Europe; JRC: https://joint-research-centre.ec.europa.eu/jrc-news-and-updates/how-have-european-forests-evolved-over-past-30-years-2021-01-14_en).
//    В мире — около 31 % суши (FAO, Global Forest Resources Assessment 2020). Материк умеренный
//    (средняя за год +8…+11 °C по модели погоды js/cellinfo.js), поэтому исходная цель — около 34 % суши, как в Европе (затем автор убрал 20 % леса с равнин).
//    Лес по определению FAO — участок от 0,5 га (≈5 гексов: гекс 1 инь ≈ 33 м, ≈0,09 га).
//  * Где какой лес — эдафическая сетка Погребняка (лесная типология Украины и России): по бедности почвы
//    бор (сосна) — субор (сосна с дубом) — сугрудок (дуб с сосной, липой) — груд (дубрава с липой, ясенем,
//    клёном), по влажности — от сухих до заболоченных; пойменные леса — ива, тополь, ольха, дуб;
//    в степи лес только по балкам и рекам (байрачные леса).
//  * Сосна «растёт на самых бедных песчаных почвах», заселяет верховые болота, на богатых почвах её
//    вытесняют лиственные (European Atlas of Forest Tree Species, JRC, Pinus sylvestris).
//  * Дуб черешчатый — на тяжёлых богатых почвах низин и у рек, терпит паводки, вместе с грабом, ясенем,
//    клёном, липой; известен до ~1300 м (там же, Quercus robur).
//  * Берёза — пионер открытых мест, быстро заселяет вырубки и пустоши; пушистая — от болот до сухих песков
//    (EUFORGEN, Betula pendula, Betula pubescens).
//  * Луг в описании игры — «родючий ґрунт без дерев / fertile treeless soil»: но автор 24.12.2026 поставил 12 % леса на луга.
//    На болоте леса не было (автор, 23.12.2026), с 31.12.2026 он есть в пустых областях.
//    Степь — безлесна, кроме берегов рек и рощ в пустых областях (автор, 31.12.2026). Мраморный карьер, сухое русло — без деревьев.
//
// Ничего, кроме деревьев: ни поселений, ни дорог, ни границ.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterizeCells, decodeElevation, HexStore, SURFACES, cellSurf, cellWater, cellShore, SHORE } from '../js/terrain/hexstore.js';
import { FieldGrid } from '../js/land.js';
import { TREES, TIGHT, treeCode, treeSprites, groupFoot } from '../js/trees.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const D = (f) => path.join(ROOT, 'data', f);
// доля леса от всей суши, как в Европе (≈ 34 %); лес плотными пятнами с прогалинами, как на образце автора
// (весь материк Lands of Lords, 23.12.2026)
const TARGET = 0.343;
// часть леса — на лугах (автор, 24.12.2026: «Не все равнины должны быть в лесу, ровно как и луга без леса.
// Возьми 12 процента леса размести на лугах»); остальные 88 % — на прочей земле
const MEADOW_SHARE = 0.12;
// и ещё 20 % леса (от всего леса) убрано с равнин без переноса (автор, 24.12.2026: «Ещё минус 20 процентов
// леса с равнин убери. Без переноса. Просто убрать»); всего леса становится меньше
const PLAIN_CUT = 0.2;
// и ещё лес на 4,5 % суши — в области, где его не было совсем (автор, 31.12.2026: «где области совсем без деревьев
// добавь ещё 9 процентов леса», затем «Меньше на 4.5 процента»). Прежний лес остаётся на своих клетках. Пустая область — место, где до ближайшего
// леса не меньше EMPTY_R гексов, вместе с её краем. Лес в ней стоит и на болоте (автор, 31.12.2026: «Добавить лес
// и на болота»); скалы и глина остаются без деревьев.
const EMPTY_SHARE = 0.045;
const EMPTY_R = 25;
const MIN_FOREST = 6;  // гексов: меньше — не лес (FAO: от 0,5 га)
const SEED = 20261222;

// ---------- лесные сообщества (кто с кем растёт) ----------
// Веса пород в сообществе. В гексе — одна порода, и только из его сообщества, поэтому рядом не окажутся
// породы, которые в природе вместе не растут. Каштан, грецкий орех, абрикос, слива и кедр (ливанский) в
// диких лесах умеренной Европы не растут — только посадки, в сообщества не входят.
// fallback — сообщество на замену, если ни одной породы этого ещё нет в игре (нет картинок).
const COMMUNITIES = {
  bor:        { sp: { pine: 85, birch: 10, juniper: 5 } },                                   // бор: пески
  rockpine:   { sp: { pine: 75, birch: 15, juniper: 10 } },                                  // сосна на скалах
  subor:      { sp: { pine: 60, oak: 25, birch: 15 } },                                      // субор
  sugrudok:   { sp: { oak: 40, pine: 25, linden: 10, birch: 10, hazel: 6, maple: 5, ash: 4 } },
  dubrava:    { sp: { oak: 48, linden: 15, ash: 10, maple: 10, hazel: 8, cherry: 3, apple: 3, pear: 3 } },
  bogwood:    { sp: { pine: 45, birch: 50, willow: 5 } },                                    // заболоченный сосняк-березняк
  alder:      { sp: { alder: 70, birch: 15, willow: 15 }, fallback: 'bogwood' },             // черноольшаник
  floodplain: { sp: { willow: 30, poplar: 25, alder: 15, oak: 20, ash: 10 }, fallback: 'dubrava' },
  ravine:     { sp: { oak: 55, maple: 15, ash: 10, pear: 10, apple: 5, hazel: 5 } },          // байрачный лес
  beech:      { sp: { beech: 70, fir: 10, maple: 10, ash: 10 }, fallback: 'sugrudok' },      // буковый пояс
  montane:    { sp: { spruce: 55, fir: 25, larch: 10, beech: 10 }, fallback: 'rockpine' },   // ельники-пихтарники
};
const AVAIL = Object.keys(TREES).filter((k) => fs.existsSync(path.join(ROOT, 'textures', 'trees', `${k}.webp`)));
const SPECIES = Object.keys(TREES);              // номер породы в файле = индекс + 1
const PIONEER = new Set(['birch', 'pine']);      // молодняки чаще из пионеров
const LIFE_MAX = { birch: 5 };                   // берёза недолговечна: древних почти нет

function members(name) {
  for (let c = name; c; c = COMMUNITIES[c].fallback) {
    const list = Object.entries(COMMUNITIES[c].sp).filter(([k]) => AVAIL.includes(k));
    if (list.length) return list;
  }
  return [];
}
const COMM = Object.keys(COMMUNITIES);
const COMM_SP = COMM.map((c) => members(c));

// ---------- шум ----------
function h32(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
const r01 = (x, y, s) => h32(x, y, s) / 4294967296;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
/** Градиентный шум Перлина, примерно −0,7…0,7. */
function perlin(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const g = (i, j, dx, dy) => { const a = (h32(i, j, s) / 4294967296) * 6.283185307; return Math.cos(a) * dx + Math.sin(a) * dy; };
  const u = fade(fx), v = fade(fy);
  const a = g(ix, iy, fx, fy), b = g(ix + 1, iy, fx - 1, fy), c = g(ix, iy + 1, fx, fy - 1), d = g(ix + 1, iy + 1, fx - 1, fy - 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function fbm(x, y, wave, oct, s, gain = 0.55) {
  let sum = 0, amp = 1, norm = 0;
  for (let o = 0; o < oct; o++) { sum += amp * perlin(x / wave, y / wave, s + o * 101); norm += amp; amp *= gain; wave /= 2; }
  return sum / norm;
}
/** Шум, приведённый к равномерному 0…1 (по таблице квантилей из 20 000 случайных точек). */
function uniform(wave, oct, s) {
  const smp = [];
  for (let k = 0; k < 20000; k++) smp.push(fbm(r01(k, 1, s) * 6000, r01(k, 2, s) * 2400, wave, oct, s));
  smp.sort((a, b) => a - b);
  return (x, y) => {
    const v = fbm(x, y, wave, oct, s);
    let a = 0, b = smp.length;
    while (a < b) { const m = (a + b) >> 1; if (smp[m] < v) a = m + 1; else b = m; }
    return a / smp.length;
  };
}

// ---------- данные карты ----------
const fc = JSON.parse(fs.readFileSync(D('surface.geojson')));
const cont = JSON.parse(fs.readFileSync(D('continent.geojson')));
const meta = JSON.parse(fs.readFileSync(D('elevation.json')));
const elevation = await decodeElevation(meta, fs.readFileSync(D('elevation.bin.gz')));
const grid = new FieldGrid(cont.features[0]);
const { w, h } = grid, N = w * h;
const cells = rasterizeCells(fc, w, h);
const store = new HexStore({ w, h, cells, elevation, seed: fc.seed });
const ROW_H = Math.sqrt(3) / 2;
const SURF = new Array(N), SH = new Uint8Array(N), LAND = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const c = cells[i], s = SURFACES[cellSurf(c)];
  SURF[i] = s; SH[i] = cellShore(c);
  if (s && !cellWater(c)) LAND[i] = 1;
}
function nbrs(i, out) {
  const y = (i / w) | 0, x = i - y * w, dx = y & 1 ? 0 : -1;
  let n = 0;
  const add = (nx, ny) => { if (nx >= 0 && ny >= 0 && nx < w && ny < h) out[n++] = ny * w + nx; };
  add(x - 1, y); add(x + 1, y); add(x + dx, y - 1); add(x + dx + 1, y - 1); add(x + dx, y + 1); add(x + dx + 1, y + 1);
  return n;
}
/** Расстояние в шагах гексов до клеток src (по всем клеткам), не дальше cap. */
function bfs(src, cap) {
  const dist = new Uint8Array(N).fill(255), q = new Int32Array(N), nb = new Int32Array(6);
  let qh = 0, qt = 0;
  for (let i = 0; i < N; i++) if (src(i)) { dist[i] = 0; q[qt++] = i; }
  while (qh < qt) {
    const i = q[qh++], d = dist[i];
    if (d >= cap) continue;
    const n = nbrs(i, nb);
    for (let k = 0; k < n; k++) { const j = nb[k]; if (dist[j] === 255) { dist[j] = d + 1; q[qt++] = j; } }
  }
  return dist;
}
const t0 = Date.now();
const dRiver = bfs((i) => { const wt = cellWater(cells[i]); return wt === 2 || wt === 3; }, 12); // река, озеро
const dSea = bfs((i) => cellWater(cells[i]) === 1, 8);
const dSteppe = bfs((i) => SURF[i] === 'steppe' && LAND[i], 40);
const dMeadow = bfs((i) => SURF[i] === 'meadow' && LAND[i], 8); // лес отступает от луга неровно, а не по его границе
console.log('расстояния', Date.now() - t0, 'мс');

// ---------- пригодность и сообщество ----------
// На скалах и на глине деревья не растут (автор, 23.12.2026). Пригодность ниже считается как раньше, чтобы
// леса на остальных местах остались на своих клетках; деревья с этих клеток убираются при записи.
const BARE = new Set(['rock', 'granite', 'basalt', 'limestone', 'sandstone', 'marble', 'clay']);
const STONE = new Set(['granite', 'basalt', 'limestone', 'sandstone']);
const suit = new Float32Array(N), comm = new Int8Array(N).fill(-1), cap = new Uint8Array(N).fill(4);
const X = (i) => { const y = (i / w) | 0; return i - y * w + 0.5 * (y & 1); };
const Y = (i) => ((i / w) | 0) * ROW_H;
const C = Object.fromEntries(COMM.map((c, k) => [c, k]));
for (let i = 0; i < N; i++) {
  if (!LAND[i]) continue;
  const s = SURF[i], sh = SHORE[SH[i]], x = X(i), y = Y(i);
  const H = store.height(i % w, (i / w) | 0); // инь (1 инь ≈ 33 м)
  const fert = 0.5 + fbm(x, y, 180, 3, SEED + 5) * 1.1; // плодородие почвы на равнине: бор…груд
  let k = -1, u = 0;
  if (s === 'plain' || s === 'clay') {
    u = s === 'clay' ? 0.85 : 1;
    k = s === 'clay' || fert > 0.62 ? C.dubrava : fert > 0.36 ? C.sugrudok : C.subor;
  } else if (s === 'meadow') { u = 0.9; k = fert > 0.5 ? C.sugrudok : C.subor; }
  else if (s === 'sand') { u = 0.9; k = C.bor; }
  // на болоте лес только в пустых областях (ниже)
  else if (STONE.has(s)) { u = 0.45; k = C.rockpine; cap[i] = 2; }
  else if (s === 'steppe') { if (dRiver[i] <= 3) { u = 0.75 - dRiver[i] * 0.12; k = C.ravine; cap[i] = 3; } }
  // marble, drybed — без леса
  // на береге и побережье деревьев нет (автор, 23.12.2026: «деревья на воде не должны быть, ровно как на
  // берегу и побережье»); пойменный лес — со второго гекса от реки или озера
  if (sh) { u = 0; k = -1; }
  else if ((s === 'plain' || s === 'clay') && dRiver[i] <= 3) k = C.floodplain;
  if (!u || k < 0) continue;
  // горные пояса: выше ~600 м — бук, выше ~1000 м — ель и пихта (в Карпатах так); на скалах — сосна
  if (k !== C.rockpine && k !== C.floodplain) {
    const jitter = fbm(x, y, 60, 2, SEED + 7) * 6;
    if (H + jitter > 30) k = C.montane; else if (H + jitter > 18) k = C.beech;
  }
  // лесостепь: ближе к степи лес реже (колки), у моря — ветер
  if (s !== 'steppe' && sh !== 'bank') u *= 0.45 + 0.55 * Math.min(1, dSteppe[i] / 30);
  if (dSea[i] <= 2 && s !== 'sand') u *= 0.75;
  suit[i] = u; comm[i] = k;
}

// ---------- лесные массивы ----------
const score = new Float32Array(N).fill(-9);
/** Рисунок лесных пятен: чем больше, тем вероятнее лес. */
function patches(x, y) {
  // искажение координат: края рваные, языками, без сетки
  const wx = x + 40 * fbm(x, y, 200, 3, SEED + 11) + 10 * fbm(x, y, 30, 2, SEED + 13);
  const wy = y + 40 * fbm(x, y, 200, 3, SEED + 12) + 10 * fbm(x, y, 30, 2, SEED + 14);
  // крупные массивы + поляны и языки (десятки гексов) + мелкая рвань края (несколько гексов),
  // как лес на карте Lands of Lords, который автор прислал образцом (23.12.2026)
  return 0.15 * fbm(wx, wy, 320, 3, SEED + 1) + 0.65 * fbm(wx, wy, 22, 3, SEED + 2) + 0.2 * fbm(x, y, 7, 2, SEED + 3);
}
for (let i = 0; i < N; i++) if (suit[i]) score[i] = patches(X(i), Y(i)) + 0.3 * (suit[i] - 1);
// два порога: луга отдельно (12 % леса) и прочая земля (88 %), чтобы доли были ровно такими
let landN = 0;
for (let i = 0; i < N; i++) landN += LAND[i];
const goal = TARGET * landN;
function threshold(pick, want) {
  let lo = -1, hi = 1;
  for (let it = 0; it < 40; it++) {
    const mid = (lo + hi) / 2;
    let n = 0;
    for (let i = 0; i < N; i++) if (score[i] > mid && pick(i)) n++;
    if (n > want) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
const isMeadow = (i) => SURF[i] === 'meadow';
const isPlain = (i) => SURF[i] === 'plain';
const Tm = threshold(isMeadow, goal * MEADOW_SHARE), To = threshold((i) => !isMeadow(i) && !BARE.has(SURF[i]), goal * (1 - MEADOW_SHARE));
let plainN = 0;
for (let i = 0; i < N; i++) if (isPlain(i) && score[i] > To) plainN++;
const Tp = threshold(isPlain, plainN - PLAIN_CUT * goal);
const empty = new Uint8Array(N); // 1 — клетка пустой области, где лес добавлен отдельно (ниже)
const Tof = (i) => (empty[i] ? Te : isMeadow(i) ? Tm : isPlain(i) ? Tp : To);
const forest = new Uint8Array(N);
for (let i = 0; i < N; i++) if (score[i] > Tof(i)) forest[i] = 1;
// клочки меньше 0,5 га — не лес; уберём, подбирать порог ещё раз не нужно: доля проверяется в tests/trees.test.mjs
function dropScraps() {
  const seen = new Uint8Array(N), q = new Int32Array(N), nb = new Int32Array(6);
  for (let i = 0; i < N; i++) {
    if (!forest[i] || seen[i]) continue;
    let qh = 0, qt = 0; q[qt++] = i; seen[i] = 1;
    while (qh < qt) { const a = q[qh++]; const n = nbrs(a, nb); for (let k = 0; k < n; k++) { const j = nb[k]; if (forest[j] && !seen[j]) { seen[j] = 1; q[qt++] = j; } } }
    if (qt < MIN_FOREST) for (let k = 0; k < qt; k++) forest[q[k]] = 0;
  }
}
dropScraps();
const dForest = bfs((i) => forest[i], 6); // шагов до прежнего леса (для деревьев за опушкой)

// ---------- лес в пустых областях ----------
const Te = (() => {
  const dOld = bfs((i) => forest[i], EMPTY_R);
  const dCore = bfs((i) => LAND[i] && dOld[i] >= EMPTY_R, EMPTY_R);
  for (let i = 0; i < N; i++) {
    const s = SURF[i];
    if (!LAND[i] || SH[i] || dCore[i] > EMPTY_R - 3 || !['steppe', 'marsh', 'meadow', 'plain', 'sand'].includes(s)) continue;
    const x = X(i), y = Y(i);
    if (s === 'steppe') {
      // лесостепь: на богатой почве дубовые рощи, на бедной — сосна, дуб и берёза
      const fert = 0.5 + fbm(x, y, 180, 3, SEED + 5) * 1.1;
      comm[i] = dRiver[i] <= 3 || fert > 0.55 ? C.ravine : fert > 0.4 ? C.sugrudok : C.subor;
    }
    if (s === 'marsh') comm[i] = C.bogwood; // заболоченный сосняк-березняк
    if (comm[i] < 0) continue;
    empty[i] = 1; cap[i] = 4;
    score[i] = patches(x, y) - (s === 'meadow' ? 0.06 : 0); // на лугах, как и везде, леса меньше
  }
  return threshold((i) => empty[i], EMPTY_SHARE * landN);
})();
for (let i = 0; i < N; i++) if (empty[i] && score[i] > Te) forest[i] = 1;
dropScraps();
const dEdge = bfs((i) => !forest[i], 5); // шагов до опушки

// ---------- породы, стадии, густота ----------
const spOut = new Uint8Array(N), scOut = new Uint8Array(N);
const SP_IDX = Object.fromEntries(SPECIES.map((k, j) => [k, j + 1]));
// доли стадий в естественном лесу (ростки … древние), мёртвые — отдельно
const STAGE_CUM = (() => { const wts = [0.04, 0.1, 0.18, 0.3, 0.24, 0.14]; let c = 0; return wts.map((v) => (c += v)); })();
const spNoise = uniform(14, 3, SEED + 300);  // породы куртинами по 5–15 гексов
const standNoise = uniform(13, 3, SEED + 21); // выдел — участок одного возраста, 4–12 гексов (1–10 га)
const densNoise = uniform(12, 2, SEED + 41);  // сомкнутость: прогалины и густые места
// где какая порода сообщества преобладает (на десятки километров): один массив дубовый, другой сосновый
const regional = Object.fromEntries(SPECIES.map((k, j) => [k, uniform(240, 2, SEED + 500 + j * 13)]));
function pickSpecies(i, x, y, stage) {
  const list = COMM_SP[comm[i]];
  if (!list.length) return null;
  const wts = list.map(([k, wt]) => wt * Math.exp((regional[k](x, y) - 0.5) * 1.6) * (stage <= 2 && PIONEER.has(k) ? 3 : 1));
  let u = Math.min(0.999, Math.max(0, spNoise(x, y) + (r01(Math.round(x * 2), Math.round(y * 2), SEED + 301) - 0.5) * 0.14)) * wts.reduce((a, b) => a + b, 0);
  for (let j = 0; j < list.length; j++) { u -= wts[j]; if (u < 0) return list[j][0]; }
  return list[list.length - 1][0];
}
function standStage(x, y) {
  const a = standNoise(x, y);
  for (let s = 0; s < STAGE_CUM.length; s++) if (a < STAGE_CUM[s]) return s + 1;
  return 6;
}
const NB = new Int32Array(6);
const stat = { forest: 0, lone: 0, bySurf: {}, bySp: {}, byStage: new Array(13).fill(0), byComm: {}, landBySurf: {} };
for (let i = 0; i < N; i++) {
  if (!LAND[i]) continue;
  const s = SURF[i], sh = SHORE[SH[i]], key = (sh ? sh + ':' : '') + s;
  stat.landBySurf[key] = (stat.landBySurf[key] || 0) + 1;
  const yy = (i / w) | 0, xx = i - yy * w, x = X(i), y = Y(i);
  let stage, count, isLone = false;
  if (forest[i]) {
    stage = standStage(x, y);
    const e = dEdge[i];
    if (e <= 2 && r01(xx, yy, SEED + 31) < 0.3) stage = Math.max(1, stage - 2); // опушка: подрост
    // густота плавно растёт от края вглубь (по запасу над порогом), с прогалинами и густыми местами
    const deep = Math.min(1, (score[i] - Tof(i)) / 0.09);
    const u = densNoise(x, y) * 0.6 + deep * 0.55 + (r01(xx, yy, SEED + 42) - 0.5) * 0.3;
    // в лесу на гексе всегда купа из 2–4 деревьев; одиночные — только в поле (автор: «текстури дерев по
    // 2-4 дерева на одному гексі… купою», «залишити одиночні», 27.12.2026)
    count = u < 0.5 ? 2 : u < 0.75 ? 3 : 4;
    count = Math.max(2, Math.min(count, cap[i]));
  } else if (comm[i] >= 0 && s !== 'meadow' && s !== 'steppe' && dForest[i] <= 6 &&
             r01(xx, yy, SEED + 51) < 0.2 * Math.pow(0.62, dForest[i] - 1) * (score[i] > -8 ? 1 : 0)) {
    // за опушкой — отдельные деревья и молодняк, всё реже с удалением от леса (опушек в лесу пятнами больше,
    // поэтому доля 0,2: одиночных остаётся меньше десятой части леса)
    stage = 1 + Math.floor(r01(xx, yy, SEED + 52) * 5); count = 1; isLone = true;
  } else if (s === 'plain' && !sh && comm[i] >= 0 && r01(xx, yy, SEED + 53) < 0.012) {
    stage = 3 + Math.floor(r01(xx, yy, SEED + 52) * 4); count = 1; isLone = true; // одиночные деревья в поле
  } else continue;
  // сухостой и ветровал: ~6 % деревьев
  const dead = r01(xx, yy, SEED + 61) < 0.035 || fbm(x, y, 11, 2, SEED + 62) > 0.36;
  let sp = pickSpecies(i, x, y, stage);
  if (!sp || BARE.has(s)) continue;
  // рядом со скалой или глиной — купа поменьше (2 дерева): широкая группа краями стояла бы на камне
  if (count > 2) { const n = nbrs(i, NB); for (let k = 0; k < n; k++) if (BARE.has(SURF[NB[k]]) && LAND[NB[k]]) { count = 2; break; } }
  if (LIFE_MAX[sp] && stage > LIFE_MAX[sp] && r01(xx, yy, SEED + 71) > 0.1) stage = LIFE_MAX[sp];
  // мёртвым бывает дерево любой стадии (автор, 29.12.2026: «Оно должно быть мёртвым. На всех этапах»):
  // строка атласа 7–12 — мёртвое дерево той же стадии и того же размера (js/trees.js)
  const row = stage + (dead ? 6 : 0);
  spOut[i] = SP_IDX[sp];
  scOut[i] = ((row - 1) << 2) | (count - 1);
  if (isLone) stat.lone++; else {
    stat.forest++;
    stat.bySurf[key] = (stat.bySurf[key] || 0) + 1;
    stat.bySp[sp] = (stat.bySp[sp] || 0) + 1;
    stat.byStage[row]++;
    stat.byComm[COMM[comm[i]]] = (stat.byComm[COMM[comm[i]]] || 0) + 1;
  }
}

// ---------- стволы у воды, побережья, скалы и глины ----------
// Обычно крайние стволы широкой группы могут заходить на соседний гекс, чтобы группа стояла в любом месте гекса
// (js/trees.js, FOOT_MAX). Но не на воду, побережье, берег, скалу или глину: там деревья не растут. Такой группе
// ставится отметка TIGHT, и все её стволы остаются внутри своего гекса (аудит регрессий 29.12.2026).
const SQ3H = Math.sqrt(3) / 2;
/** Клетка, в которой точка (px, py) — от центра клетки (xx, yy), инь, py к северу. */
function ownerOf(xx, yy, px, py) {
  const X0 = xx + 0.5 * (yy & 1) + px, Y0 = yy * SQ3H + py;
  let best = -1, bd = Infinity;
  for (let ry = Math.round(Y0 / SQ3H) - 1; ry <= Math.round(Y0 / SQ3H) + 1; ry++) {
    if (ry < 0 || ry >= h) continue;
    const off = 0.5 * (ry & 1), cx = Math.round(X0 - off);
    for (let rx = cx - 1; rx <= cx + 1; rx++) {
      if (rx < 0 || rx >= w) continue;
      const d = (rx + off - X0) ** 2 + (ry * SQ3H - Y0) ** 2;
      if (d < bd) { bd = d; best = ry * w + rx; }
    }
  }
  return best;
}
const noTrunk = (j) => j < 0 || !LAND[j] || SHORE[SH[j]] || BARE.has(SURF[j]);
let tight = 0;
for (let i = 0; i < N; i++) {
  if (!spOut[i]) continue;
  const yy = (i / w) | 0, xx = i - yy * w, t = treeCode(SPECIES[spOut[i] - 1], scOut[i]);
  const [p] = treeSprites(xx, yy, t), [fw, fd] = groupFoot(t.species, p.row, p.col), W = fw * p.size, Dd = fd * p.size;
  for (const [px, py] of [[p.dx - W, p.dy], [p.dx + W, p.dy], [p.dx - W, p.dy + Dd], [p.dx + W, p.dy + Dd]]) {
    const j = ownerOf(xx, yy, px, py);
    if (j !== i && noTrunk(j)) { scOut[i] |= TIGHT; tight++; break; }
  }
}
stat.tight = tight;

// ---------- запись ----------
// Два слоя по w×h байт: породы (0 — нет дерева, иначе номер в SPECIES + 1) и стадия/густота
// ((строка атласа−1)·4 + (число деревьев−1); строки 1–6 — живые стадии, 7–12 — мёртвые). Каждый ряд записан как XOR с рядом ниже — так сжимается лучше.
function rowXor(a) {
  const o = new Uint8Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; o[i] = y ? a[i] ^ a[i - w] : a[i]; }
  return o;
}
const buf = zlib.gzipSync(Buffer.concat([rowXor(spOut), rowXor(scOut)]), { level: 9 });
fs.writeFileSync(D('trees.bin.gz'), buf);
const pct = (n, d) => Math.round((1000 * n) / d) / 10;
const out = {
  file: 'trees.bin.gz', encoding: 'gzip; два слоя w×h байт (породы, затем (строка атласа−1)·4+(густота−1), строки 7–12 — мёртвые); ряд y хранится как XOR с рядом y−1; ряд 0 — юг',
  w, h, species: SPECIES, available: AVAIL, target_share: TARGET,
  forest_share: pct(stat.forest, landN), meadow_share_of_forest: pct(stat.bySurf.meadow || 0, stat.forest), forest_hexes: stat.forest, land_hexes: landN, lone_trees: stat.lone, tight_groups: stat.tight,
  share_by_surface: Object.fromEntries(Object.entries(stat.landBySurf).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, pct(stat.bySurf[k] || 0, v)])),
  species_share: Object.fromEntries(Object.entries(stat.bySp).map(([k, v]) => [k, pct(v, stat.forest)])),
  stage_share: stat.byStage.slice(1).map((v) => pct(v, stat.forest)),
  community_share: Object.fromEntries(Object.entries(stat.byComm).map(([k, v]) => [k, pct(v, stat.forest)])),
  generated: new Date().toISOString().slice(0, 10), seed: SEED,
};
fs.writeFileSync(D('trees.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out, null, 1));
console.log('файл', (buf.length / 1024).toFixed(0), 'КБ,', Date.now() - t0, 'мс');
