// Общая модель мира World of Rulers: сетка гексов, биомы, климат, регионы, описание клетки, отрисовка рельефа.
// Используется картой (map.html) и страницей клетки (hex.html).
(function () {
const RLE = `__GRID__`;
const GRID = RLE.trim().split('\n').map(l => l.replace(/(\d+)(\D)/g, (m, n, c) => c.repeat(+n)));
const ROWS = GRID.length, COLS = GRID[0].length, R = 13, W = Math.sqrt(3) * R;
const B = {
  D:{n:'Открытое море',c:'#5f9cb0',land:0},
  S:{n:'Прибрежные воды',c:'#86b9c2',land:0},
  P:{n:'Равнина',c:'#d8d29a',land:1},
  M:{n:'Луга',c:'#b6c486',land:1},
  Y:{n:'Сухая степь',c:'#ddc48e',land:1},
  F:{n:'Лес',c:'#6f8a52',land:1},
  H:{n:'Холмы',c:'#b8a882',land:1},
  G:{n:'Горы',c:'#a49c90',land:1},
  N:{n:'Снежные вершины',c:'#eeebe4',land:1},
};
// Реки: полилинии в пикселях исходной карты автора (1800×1560); мир крупнее в K раз
const K = COLS / 79;
const RIVERS = [
  [[1055,690],[1058,620],[1046,560],[1040,470]],
  [[950,615],[1005,565],[1030,515],[1040,470]],
  [[1125,600],[1115,510],[1085,475],[1040,470]],
  [[1280,660],[1330,625],[1360,612],[1420,628],[1475,630]],
  [[1255,775],[1340,770],[1400,822]],
  [[530,1010],[470,965],[350,955],[322,972]],
  [[890,960],[840,978],[800,985],[790,1050],[778,1075],[760,1140]],
  [[750,1022],[765,1060],[778,1075]],
].map(l => l.map(([x, y]) => [x * K, y * K]));

const center = (q, r) => [W * (q + 0.5 * (r & 1)) + W / 2, 1.5 * R * r + R];
const hash = (q, r, k = 0) => { const x = Math.sin(q * 127.1 + r * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };
const toCube = (q, r) => { const x = q - (r - (r & 1)) / 2; return [x, r, -x - r]; };
const fromCube = (x, z) => [x + (z - (z & 1)) / 2, z];
const inMap = (q, r) => r >= 0 && r < ROWS && q >= 0 && q < COLS;
const at = (q, r) => inMap(q, r) ? GRID[r][q] : 'D';
const isLand = (q, r) => B[at(q, r)].land === 1;
const DIRS = [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const SIDE = [0, 5, 4, 3, 2, 1];
const neighbors = (q, r) => { const [x, z] = toCube(q, r); return DIRS.map(([dx, dz]) => fromCube(x + dx, z + dz)); };
const hexDist = (a, b) => { const [ax, az] = toCube(a[0], a[1]), [bx, bz] = toCube(b[0], b[1]); const ay = -ax - az, by = -bx - bz; return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz)); };
const disk = (q0, r0, n) => { const [x0, z0] = toCube(q0, r0), out = []; for (let dx = -n; dx <= n; dx++) for (let dz = Math.max(-n, -dx - n); dz <= Math.min(n, -dx + n); dz++) out.push(fromCube(x0 + dx, z0 + dz)); return out; };
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
function shade(hex, f) { return `rgb(${rgb(hex).map(v => Math.min(255, Math.max(0, v * f)) | 0)})`; }
function hexPath(g, cx, cy, rr = R) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
function edge(g, cx, cy, s) { const a1 = Math.PI / 180 * (60 * s - 30), a2 = Math.PI / 180 * (60 * s + 30); g.moveTo(cx + R * Math.cos(a1), cy + R * Math.sin(a1)); g.lineTo(cx + R * Math.cos(a2), cy + R * Math.sin(a2)); }
const code = (q, r) => `${String(q).padStart(3, '0')}·${String(r).padStart(3, '0')}`;
const slug = (q, r) => `${String(q).padStart(3, '0')}-${String(r).padStart(3, '0')}`;

// ---------- климат и регионы ----------
const CLIMATES = [
  { n:'субарктический', t:-7, until:.35 },
  { n:'умеренный', t:0, until:.6 },
  { n:'тёплый умеренный', t:6, until:.775 },
  { n:'средиземноморский', t:11, until:9 },
];
const climateOf = r => CLIMATES.find(c => r / ROWS < c.until);
const regionOf = new Int16Array(ROWS * COLS).fill(-1);
const REGIONS = [];
(function makeRegions() {
  const land = []; for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) if (isLand(q, r)) land.push([q, r]);
  const seeds = [land[Math.floor(land.length / 2)]];
  const dmin = new Float32Array(land.length).fill(1e9);
  while (seeds.length < 16) { const s = seeds[seeds.length - 1]; let bi = 0, bd = -1;
    for (let i = 0; i < land.length; i++) { const d = Math.min(dmin[i], hexDist(s, land[i])); dmin[i] = d; if (d > bd) { bd = d; bi = i; } } seeds.push(land[bi]); }
  const queue = []; seeds.forEach(([q, r], i) => { regionOf[r * COLS + q] = i; queue.push([q, r]); });
  for (let h = 0; h < queue.length; h++) { const [q, r] = queue[h]; const id = regionOf[r * COLS + q];
    for (const [nq, nr] of neighbors(q, r)) if (inMap(nq, nr) && isLand(nq, nr) && regionOf[nr * COLS + nq] < 0) { regionOf[nr * COLS + nq] = id; queue.push([nq, nr]); } }
  for (const [q, r] of land) if (regionOf[r * COLS + q] < 0) { let bi = 0, bd = 1e9; seeds.forEach((s, i) => { const d = hexDist(s, [q, r]); if (d < bd) { bd = d; bi = i; } }); regionOf[r * COLS + q] = bi; }
  seeds.forEach((s, i) => REGIONS.push({ id: i, hexes: 0, rows: 0 }));
  for (const [q, r] of land) { const g = REGIONS[regionOf[r * COLS + q]]; g.hexes++; g.rows += r; }
  REGIONS.forEach(g => { g.climate = climateOf(Math.round(g.rows / g.hexes)); });
})();
const regionAt = (q, r) => isLand(q, r) ? REGIONS[regionOf[r * COLS + q]] : null;
const LAND_HEXES = REGIONS.reduce((a, g) => a + g.hexes, 0);

// ---------- описание клетки ----------
const VEG = {
  F: ['Еловая тайга', 'Смешанный лес', 'Дубрава', 'Сосновый бор'],
  P: ['Тундровая равнина', 'Разнотравье', 'Ковыльная равнина', 'Выжженная равнина'],
  M: ['Мшистый луг', 'Заливной луг', 'Цветущий луг', 'Сухой луг'],
  Y: ['Каменистая пустошь', 'Полынная степь', 'Сухая степь', 'Солончак'],
  H: ['Голые холмы', 'Холмы с перелесками', 'Виноградные склоны', 'Холмы с маквисом'],
  G: ['Скалы', 'Скалистый склон', 'Горный склон', 'Горный склон'],
  N: ['Вечные снега', 'Вечные снега', 'Снежная шапка', 'Снежная шапка'],
};
const VEG_TEXT = {
  F: 'Сомкнутый лес. Можно вести постоянную заготовку дров или вырубить лес целиком.',
  P: 'Открытая ровная земля под пашню, жильё и любые постройки.',
  M: 'Травы для выпаса и сенокоса, плодородная почва.',
  Y: 'Скудная трава и сухая почва: пастбища, полям нужна вода.',
  H: 'Пологие склоны: камень, сады и виноградники, удобная оборона.',
  G: 'Крутые склоны и скалы. Строить можно только шахту или каменоломню.',
  N: 'Вечный снег и лёд. Ни построек, ни урожая.',
};
const ROCKS = {
  G: ['Гранит', 'Сланец', 'Базальт'], N: ['Гранит', 'Базальт'], H: ['Известняк', 'Песчаник', 'Мергель'],
  P: ['Суглинок', 'Чернозём', 'Глина'], M: ['Суглинок', 'Аллювий', 'Чернозём'], Y: ['Песчаник', 'Лёсс', 'Глина'], F: ['Подзол', 'Суглинок', 'Известняк'],
};
const ROCK_MOD = { // добыча камня, кладка, вырубка, посадка, урожай, строительство, передвижение
  'Гранит':[40,20,0,-30,-40,-10,-30],'Сланец':[25,10,0,-25,-35,-5,-25],'Базальт':[35,15,0,-30,-40,-10,-30],
  'Известняк':[30,15,0,-5,-10,0,-10],'Песчаник':[20,10,0,-10,-15,0,-5],'Мергель':[10,5,0,5,5,0,-5],
  'Суглинок':[0,0,0,10,10,5,0],'Чернозём':[-10,-5,0,25,30,0,0],'Глина':[5,15,0,0,0,10,-5],'Аллювий':[-10,-5,0,20,25,-5,0],
  'Лёсс':[-5,0,0,5,5,5,0],'Подзол':[0,0,10,-5,-10,0,-5],
};
const BIOME_MOD = { F:[0,0,40,10,-10,-15,-20], G:[20,0,-20,-30,-40,-30,-50], N:[0,0,-50,-50,-50,-60,-90], H:[10,5,0,-5,-10,-5,-15], P:[0,0,0,5,10,10,0], M:[0,0,0,10,10,5,0], Y:[5,0,-10,-20,-25,5,0] };
const MOD_NAMES = ['Добыча камня','Кладка','Вырубка','Посадка','Сбор урожая','Строительство','Передвижение'];
const WEATHER = ['Ясно','Облачно','Пасмурно','Морось','Туман','Снег'];
// Сколько построек помещается на клетке поверх терейна и какие [П]
const BUILD = {
  P: { slots: 4, list: ['поле', 'огород', 'хижина / дом', 'амбар', 'мастерская', 'казарма', 'частокол', 'святилище'] },
  M: { slots: 3, list: ['пастбище', 'сенокос', 'поле', 'хижина / дом', 'амбар', 'частокол'] },
  Y: { slots: 2, list: ['пастбище', 'хижина', 'амбар', 'сторожевая башня'] },
  F: { slots: 1, list: ['лесосека (постоянная заготовка)', 'охотничья хижина', 'после вырубки — как равнина'] },
  H: { slots: 2, list: ['каменоломня', 'сад / виноградник', 'сторожевая башня', 'каменная стена'] },
  G: { slots: 1, list: ['шахта', 'каменоломня'] },
  N: { slots: 0, list: [] },
  S: { slots: 1, list: ['рыбацкий причал'] },
  D: { slots: 0, list: [] },
};
function locationInfo(q, r) {
  const k = at(q, r), cl = climateOf(r), ci = CLIMATES.indexOf(cl);
  const temp = Math.round(cl.t + (hash(q, r, 5) - .5) * 4 - (k === 'G' ? 6 : k === 'N' ? 12 : k === 'H' ? 2 : 0));
  let w = WEATHER[Math.floor(hash(q >> 3, r >> 3, 9) * 5)]; if (temp <= 0 && (w === 'Морось' || w === 'Пасмурно')) w = 'Снег';
  const coast = neighbors(q, r).some(([nq, nr]) => isLand(nq, nr) !== isLand(q, r));
  if (!B[k].land) return { k, cl, temp, w, coast };
  const veg = VEG[k][ci], rocks = ROCKS[k], rock = rocks[Math.floor(hash(q >> 2, r >> 2, 3) * rocks.length)];
  const mods = MOD_NAMES.map((n, i) => [n, ROCK_MOD[rock][i] + BIOME_MOD[k][i]]).filter(([, v]) => v);
  const stars = 1 + Math.floor(hash(q, r, 7) * 5);
  const score = mods.reduce((a, [, v]) => a + v, 0);
  const tstars = Math.max(1, Math.min(5, Math.round(3 + score / 40)));
  return { k, cl, temp, w, coast, veg, rock, mods, stars, tstars };
}

// ---------- отрисовка рельефа одной клетки (detail 0 — обзор, 1 — подробно) ----------
function tree(g, x, y, s, conifer, tone) {
  g.fillStyle = '#4a3420'; g.fillRect(x - .35, y, .7, s * .5);
  g.fillStyle = tone; g.strokeStyle = 'rgba(20,40,15,.7)'; g.lineWidth = .4;
  g.beginPath(); if (conifer) { g.moveTo(x, y - s * 1.4); g.lineTo(x + s * .7, y + s * .2); g.lineTo(x - s * .7, y + s * .2); g.closePath(); } else g.arc(x, y - s * .5, s * .75, 0, 7);
  g.fill(); g.stroke();
}
function rock(g, x, y, s, snow) {
  g.fillStyle = snow ? '#fbfaf6' : '#9a9184'; g.strokeStyle = '#4b4136'; g.lineWidth = .5;
  g.beginPath(); g.moveTo(x - s, y + s * .5); g.lineTo(x - s * .3, y - s); g.lineTo(x + s * .2, y - s * .4); g.lineTo(x + s * .5, y - s * .8); g.lineTo(x + s, y + s * .5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = snow ? '#d9dde3' : '#6e665b'; g.beginPath(); g.moveTo(x - s * .3, y - s); g.lineTo(x + s * .2, y - s * .4); g.lineTo(x + s * .05, y + s * .5); g.lineTo(x - s * .6, y + s * .5); g.closePath(); g.fill();
}
function relief(g, q, r, detail) {
  const k = GRID[r][q], [cx, cy] = center(q, r), ci = CLIMATES.indexOf(climateOf(r));
  if (k === 'F') { const n = detail ? 9 : 3; for (let i = 0; i < n; i++) { const x = cx + (hash(q, r, i) - .5) * 22, y = cy + (hash(q, r, i + 20) - .5) * 20; const conifer = ci === 0 || hash(q, r, i + 40) < (ci === 1 ? .5 : .15);
      tree(g, x, y, (detail ? 2.6 : 4.2) + hash(q, r, i + 60) * 1.2, conifer, shade(conifer ? '#3d6334' : '#5d7f3c', .85 + hash(q, r, i + 80) * .3)); } }
  else if (k === 'G' || k === 'N') { const n = detail ? 2 : 1; for (let i = 0; i < n; i++) rock(g, cx + (n > 1 ? (i - .5) * 9 : 0) + (hash(q, r, i) - .5) * 4, cy + (hash(q, r, i + 3) - .5) * 4 + 2, (detail ? 6.5 : 9) + hash(q, r, i + 5) * 2.5, k === 'N' || hash(q, r, i + 9) < .1); }
  else if (k === 'H') { g.strokeStyle = 'rgba(95,75,50,.75)'; g.lineWidth = detail ? 1 : 1.6; g.beginPath(); const x = cx + (hash(q, r, 1) - .5) * 6, y = cy + (hash(q, r, 2) - .5) * 6; g.arc(x, y + 6, 8, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    if (detail && hash(q, r, 4) < .35) tree(g, cx + 5, cy - 4, 2.4, ci === 0, '#56753a'); }
  else if (detail && (k === 'P' || k === 'M' || k === 'Y')) { g.strokeStyle = k === 'M' ? 'rgba(80,110,50,.6)' : k === 'Y' ? 'rgba(150,110,60,.55)' : 'rgba(130,135,70,.55)'; g.lineWidth = .6; g.beginPath();
    for (let i = 0; i < 3; i++) { const x = cx + (hash(q, r, i) - .5) * 18, y = cy + (hash(q, r, i + 5) - .5) * 16; g.moveTo(x - 1.5, y - 1.5); g.lineTo(x, y + .8); g.lineTo(x + 1.5, y - 1.5); } g.stroke();
    if (k === 'M' && hash(q, r, 11) < .2) tree(g, cx + (hash(q, r, 12) - .5) * 12, cy, 2.4, ci === 0, '#5d7f3c'); }
  else if (k === 'D' && hash(q, r, 2) < (detail ? .1 : .03)) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = detail ? .7 : 1.4; g.beginPath(); g.moveTo(cx - 6, cy); g.quadraticCurveTo(cx - 3, cy - 3, cx, cy); g.quadraticCurveTo(cx + 3, cy + 3, cx + 6, cy); g.stroke(); }
}
// береговая кромка и реки в прямоугольнике гексов
function coastAndRivers(g, q0, r0, q1, r1, lw = 1) { coast(g, q0, r0, q1, r1, lw); rivers(g, lw); }
function coast(g, q0, r0, q1, r1, lw = 1) {
  g.beginPath();
  for (let r = Math.max(0, r0); r <= Math.min(ROWS - 1, r1); r++) for (let q = Math.max(0, q0); q <= Math.min(COLS - 1, q1); q++) { if (!isLand(q, r)) continue; const [cx, cy] = center(q, r);
    neighbors(q, r).forEach(([nq, nr], i) => { if (!isLand(nq, nr)) edge(g, cx, cy, SIDE[i]); }); }
  g.strokeStyle = 'rgba(250,245,225,.55)'; g.lineWidth = 3 * lw; g.stroke(); g.strokeStyle = 'rgba(70,60,40,.5)'; g.lineWidth = .8 * lw; g.stroke();
}
function rivers(g, lw = 1) {
  for (const line of RIVERS) { g.beginPath(); line.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = '#4f8fb0'; g.lineWidth = 3.2 * lw; g.stroke(); g.strokeStyle = '#9fd0e6'; g.lineWidth = 1.2 * lw; g.stroke(); }
}
function regionEdges(g, q0, r0, q1, r1, lw = 1) {
  g.save(); g.strokeStyle = 'rgba(90,60,30,.7)'; g.lineWidth = 1.4 * lw; g.setLineDash([4 * lw, 4 * lw]); g.beginPath();
  for (let r = Math.max(0, r0); r <= Math.min(ROWS - 1, r1); r++) for (let q = Math.max(0, q0); q <= Math.min(COLS - 1, q1); q++) { if (!isLand(q, r)) continue; const [cx, cy] = center(q, r), me = regionOf[r * COLS + q];
    neighbors(q, r).forEach(([nq, nr], i) => { if (inMap(nq, nr) && isLand(nq, nr) && regionOf[nr * COLS + nq] !== me && (nr * COLS + nq) > (r * COLS + q)) edge(g, cx, cy, SIDE[i]); }); }
  g.stroke(); g.restore();
}
// размытая цветовая подложка всего мира (рисованный вид)
function baseLayer(sc) {
  const WW = (COLS + 0.5) * W, WH = (ROWS * 1.5 + 0.5) * R;
  const mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(WW * sc); c.height = Math.ceil(WH * sc); return c; };
  const fills = mk(), f = fills.getContext('2d'); f.scale(sc, sc);
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const k = GRID[r][q], [cx, cy] = center(q, r); hexPath(f, cx, cy, R + .8); f.fillStyle = B[k].land ? shade(B[k].c, .96 + hash(q, r) * .08) : B[k].c; f.fill(); }
  const base = mk(), g = base.getContext('2d');
  g.filter = `blur(${Math.max(2, Math.round(9 * sc))}px)`; g.drawImage(fills, 0, 0); g.filter = 'none';
  if (!('filter' in g)) g.drawImage(fills, 0, 0);
  g.scale(sc, sc);
  for (let i = 0; i < 60000; i++) { const x = hash(i, 1, 1) * WW, y = hash(i, 2, 2) * WH; g.fillStyle = hash(i, 3) < .5 ? 'rgba(60,40,20,.07)' : 'rgba(255,255,240,.09)'; g.fillRect(x, y, 3, 3); }
  return base;
}

window.WORLD = { GRID, ROWS, COLS, R, W, B, RIVERS, CLIMATES, REGIONS, LAND_HEXES, BUILD, VEG_TEXT,
  center, hash, toCube, fromCube, inMap, at, isLand, neighbors, hexDist, disk, shade, hexPath, edge, code, slug,
  climateOf, regionAt, locationInfo, tree, rock, relief, coastAndRivers, coast, rivers, regionEdges, baseLayer,
  WORLD_W: (COLS + 0.5) * W, WORLD_H: (ROWS * 1.5 + 0.5) * R };
})();
