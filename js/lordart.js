// Портрет лорда по коду внешности (js/lordlook.js): строка SVG, без картинок и без DOM.
// Слои снизу вверх: фон, волосы за спиной, плечи и одежда, шея, уши, лицо, борода, черты, причёска.
// Один и тот же код и пол всегда дают один и тот же портрет, до последней пряди.
// Одежда у всех одинаковая: она не часть внешности.
import { decodeLook } from './lordlook.js';

// Лист рисунка 300×360, середина лица — x = 150; портрет — его часть покрупнее, миниатюра — гекс вокруг головы.
const W = 300, H = 360, CX = W / 2;
const PORTRAIT = [32, 24, 236, 295];
const HEX = { y: 163, r: 121 };

// [свет, основной, тень, глубокая тень, губы]
const SKIN = [
  ['#fbe3d3', '#efc9b2', '#cf9a80', '#8f5a48', '#b9635c'],
  ['#f7d8c0', '#e8bc9c', '#c48c6c', '#85523c', '#b05c52'],
  ['#f2cdae', '#dcab86', '#b57d59', '#784a33', '#a55549'],
  ['#ebc09b', '#d09b72', '#a66f49', '#6c422b', '#9a5044'],
  ['#dba981', '#bb855b', '#90603d', '#593722', '#8a473b'],
  ['#c69067', '#a26d46', '#784c2e', '#48291a', '#7b3f35'],
  ['#a06f4e', '#7c5136', '#563522', '#321c12', '#663630'],
  ['#7d5640', '#5d3c2b', '#3f271b', '#22130d', '#55302b'],
];
// [блик, основной, тень]
const HAIR = [
  ['#4a4544', '#211d1d', '#0c0a0b'], ['#6b4a36', '#3b261b', '#1b100b'], ['#8f6241', '#5a3a25', '#2e1b10'],
  ['#b08a5c', '#7d5c39', '#46311d'], ['#e6c88d', '#bd975a', '#7a5a30'], ['#d9824a', '#a34f24', '#5e2811'],
  ['#9c4c32', '#642a1b', '#33120b'], ['#b9b2a3', '#837b6c', '#4a443b'], ['#dddad3', '#a5a199', '#65625d'],
];
const EYES = [['#5a3a24', '#24140c'], ['#8a5a30', '#3a210f'], ['#8d7a3e', '#40351a'], ['#6f8d58', '#2b3d25'],
  ['#8d9aa3', '#3c464e'], ['#6f9fc4', '#26435e'], ['#c08a36', '#573712']];

const n1 = (v) => String(Math.round(v * 10) / 10);
const mix = (a, b, t) => a + (b - a) * t;

/** Генератор случайных чисел от строки (mulberry32): дрожание прядей у одного кода всегда одно. */
function rngFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Плавная кривая через точки (Катмулл — Ром → Безье). */
function curve(pts, { closed = false, join = false } = {}) {
  const at = (i) => (closed ? pts[(i + pts.length) % pts.length] : pts[Math.max(0, Math.min(pts.length - 1, i))]);
  let d = `${join ? 'L' : 'M'}${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n1(p1[0] + (p2[0] - p0[0]) / 6)} ${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)} ${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}
/** Симметричный контур по точкам правой половины [отступ от середины, y] сверху вниз. */
const symmetric = (right) => curve([...right.map(([x, y]) => [CX + x, y]), ...right.slice(1, -1).reverse().map(([x, y]) => [CX - x, y])], { closed: true });
const flip = (pts) => pts.map(([x, y]) => [2 * CX - x, y]);

/** Портрет лорда: строка <svg>. label — подпись для чтения с экрана. */
export const lordPortrait = (code, sex, { label = '' } = {}) => draw(code, sex, label, false);

/**
 * Миниатюра лорда для поля клетки: гекс вершиной вверх, как место персонажа (js/fieldslots.js).
 * Внутренний гекс поля состоит из 7 таких мест, поэтому миниатюра ровно в 7 раз меньше него по площади.
 * Рамка svg — рамка гекса: ширина 1, высота 2/√3 в единицах поля.
 */
export const lordMiniature = (code, sex, { label = '' } = {}) => draw(code, sex, label, true);

function draw(code, sex, label, mini) {
  const g = decodeLook(code);
  if (!g || (sex !== 'm' && sex !== 'f')) return '';
  const male = sex === 'm';
  const rnd = rngFrom(sex + code);
  const id = `lord-${mini ? 'h' : 'p'}${sex}${code}`;
  const u = (name) => `url(#${id}-${name})`;
  const f = (name) => g[name] / 35; // плавный признак 0…1
  const [skinHi, skin, skinLo, skinDeep, lip] = SKIN[g.skin];
  const [hairHi, hair, hairLo] = HAIR[g.hairColor];
  const defs = [];
  let clips = 0;

  // ---------- форма лица ----------
  const w = mix(53, 61, f('faceWidth')) - (male ? 0 : 2);
  const jaw = mix(0.76, 0.93, f('jaw')) - (male ? 0 : 0.07);
  const chinW = mix(15, 27, f('chin')) - (male ? 0 : 4);
  const chinY = mix(240, 254, f('chinLength')) - (male ? 0 : 5);
  const facePts = [[0, 70], [30, 75], [w - 6, 100], [w, 140], [w - 2, 172], [w * jaw, 209], [chinW + 8, chinY - 9], [chinW * 0.55, chinY - 0.5], [0, chinY]];
  const face = symmetric(facePts);

  // ---------- пряди ----------
  // Прядь — полоса между двумя кривыми с одинаковым числом точек; волоски — промежуточные кривые.
  function ribbon(a, b, { strands = 16, fill = 'hair', dark = 0.5, light = 0.45 } = {}) {
    const clip = `${id}-c${clips++}`;
    const shape = `${curve(a)}${curve([...b].reverse(), { join: true })}Z`;
    defs.push(`<clipPath id="${clip}"><path d="${shape}"/></clipPath>`);
    let lines = '';
    for (let i = 0; i < strands; i++) {
      const t = (i + 0.2 + rnd() * 0.6) / strands;
      const wob = (rnd() - 0.5) * 0.09;
      const pts = a.map((p, k) => { const q = Math.min(1, Math.max(0, t + wob * k / a.length)); return [mix(p[0], b[k][0], q), mix(p[1], b[k][1], q)]; });
      const isDark = i % 2 === 0;
      lines += `<path d="${curve(pts)}" stroke="${isDark ? hairLo : hairHi}" stroke-opacity="${n1((isDark ? dark : light) * mix(0.5, 1, rnd()) * 10) / 10}" stroke-width="${n1(mix(0.7, 2.2, rnd()))}"/>`;
    }
    return `<path d="${shape}" fill="${u(fill)}"/><g clip-path="url(#${clip})" fill="none" stroke-linecap="round">${lines}</g>`;
  }
  const both = (a, b, o) => ribbon(a, b, o) + ribbon(flip(a), flip(b), o);
  /** Кудри: завитки по точкам, снизу вверх. */
  function curls(points, r) {
    let s = '';
    for (const [x, y] of points) {
      const R = r * mix(0.8, 1.2, rnd()), X = x + (rnd() - 0.5) * 5, Y = y + (rnd() - 0.5) * 5, turn = Math.round(rnd() * 360);
      s += `<g transform="translate(${n1(X)} ${n1(Y)}) rotate(${turn})"><circle r="${n1(R)}" fill="${hair}"/>`
        + `<g fill="none" stroke-linecap="round"><path d="M${n1(-R * 0.8)} ${n1(R * 0.3)}A${n1(R * 0.85)} ${n1(R * 0.85)} 0 1 1 ${n1(R * 0.5)} ${n1(R * 0.66)}" stroke="${hairLo}" stroke-opacity=".7" stroke-width="2"/>`
        + `<path d="M${n1(-R * 0.45)} ${n1(R * 0.1)}A${n1(R * 0.5)} ${n1(R * 0.5)} 0 0 1 ${n1(R * 0.4)} ${n1(-R * 0.2)}" stroke="${hairHi}" stroke-opacity=".55" stroke-width="1.6"/></g></g>`;
    }
    return s;
  }
  /** Коса вдоль кривой: звенья «колосом». */
  function braid(pts, width) {
    let s = '';
    for (let i = 0; i < pts.length - 1; i++) {
      const steps = Math.max(1, Math.round(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / (width * 0.42)));
      for (let k = 0; k < steps; k++) {
        const t = k / steps, x = mix(pts[i][0], pts[i + 1][0], t), y = mix(pts[i][1], pts[i + 1][1], t);
        const a = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) * 180 / Math.PI;
        const side = (s.length ? k + i : 0) % 2 ? 1 : -1;
        s += `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(a + side * 38)})"><ellipse rx="${n1(width * 0.62)}" ry="${n1(width * 0.34)}" cy="${n1(side * -width * 0.14)}" fill="${u('hairBox')}" stroke="${hairLo}" stroke-opacity=".75" stroke-width="1"/>`
          + `<path d="M${n1(-width * 0.4)} ${n1(side * -width * 0.2)}h${n1(width * 0.75)}" stroke="${hairHi}" stroke-opacity=".5" stroke-width="1.3" stroke-linecap="round"/></g>`;
      }
    }
    return s;
  }

  // ---------- причёски: back — за головой, front — поверх лица ----------
  const o = w + 9; // внешний край причёски сбоку
  /** Волосы, зачёсанные от лба назад. */
  const sweptBack = (top = 54, line = 98) => {
    const seams = [ // линии от кромки лба к макушке, от середины к виску
      [[CX, line], [CX, line - 16], [CX, top + 12], [CX, top]],
      [[CX + 30, line + 1], [CX + 29, line - 18], [CX + 20, top + 11], [CX + 4, top]],
      [[CX + w - 15, line + 9], [CX + w - 14, line - 13], [CX + 37, top + 14], [CX + 8, top]],
      [[CX + w - 6, line + 26], [CX + w - 2, line + 2], [CX + w - 9, top + 20], [CX + 12, top]],
      [[CX + w - 1, 160], [CX + o - 4, 122], [CX + w - 3, 82], [CX + 16, top]],
    ];
    const half = seams.slice(1).map((b, i) => [seams[i].map(([x, y]) => [x - 0.6, y]), b]);
    return half.map(([a, b]) => both(a, b, { strands: 7 })).join('');
  };
  /** Две половины от пробора: px — сдвиг пробора, пряди доходят до end. */
  const parted = (px, end, wide = o, inner = w - 3, line = 94) => {
    const side = (k) => { // k = 1 правая, -1 левая
      const x = (v) => CX + k * v, p = CX + px, long = end > 190;
      const a = [[p, line - 6], [x(26 + k * px * 0.4), line + 6], [x(inner - 8), 122], [x(inner), 152], ...(long ? [[x(inner + 2), 196], [x(inner - 2), end - 8]] : [[x(inner + 2), end]])];
      const b = [[p, 56], [x(36), 63], [x(wide - 6), 95], [x(wide + 1), 146], ...(long ? [[x(wide + 5), 200], [x(wide + 1), end]] : [[x(wide - 3), end]])];
      return ribbon(a, b, { strands: long ? 20 : 16 });
    };
    return side(1) + side(-1);
  };
  const longBack = (end, wide) => both([[CX, 70], [CX, 130], [CX, 200], [CX, end]], [[CX + 40, 68], [CX + wide, 130], [CX + wide + 6, 210], [CX + wide - 4, end]], { strands: 18, fill: 'hairBack', light: 0.2 });
  const capCurls = (low, r, lift = 0) => {
    const p = [];
    for (let row = 0; row < 4; row++) for (let i = 0; i <= 11 + row; i++) {
      const a = Math.PI * (i / (11 + row)), R = 1 - row * 0.17;
      const y = 122 - lift - Math.sin(a) * (66 - row * 12);
      if (row < 3 || Math.sin(a) > 0.45) p.push([CX - Math.cos(a) * (w + 9) * R, y]);
    }
    for (let y = 126; y <= low; y += r * 1.05) for (const k of [-1, 1]) p.push([CX + k * (w + 8 + Math.sin(y / 22) * 4), y], ...(y < 150 ? [[CX + k * (w - 2), y]] : []));
    return curls(p.sort((a, b) => b[1] - a[1]), r);
  };
  const cropped = (alpha) => {
    const shape = curve([[CX - w - 1, 158], [CX - w - 3, 112], [CX - 38, 70], [CX, 62], [CX + 38, 70], [CX + w + 3, 112], [CX + w + 1, 158], [CX + w - 5, 134], [CX + w - 12, 110], [CX + 24, 98], [CX, 100], [CX - 24, 98], [CX - w + 12, 110], [CX - w + 5, 134]], { closed: true });
    let hairs = '';
    for (let i = 0; i < 170; i++) {
      const a = Math.PI * rnd(), R = mix(0.62, 1, Math.sqrt(rnd())), x = CX - Math.cos(a) * (w + 3) * R, y = 124 - Math.sin(a) * 60 * R, l = mix(4, 9, rnd());
      hairs += `<path d="M${n1(x)} ${n1(y)}q${n1((x - CX) * 0.03)} ${n1(-l * 0.6)} ${n1((x - CX) * 0.09)} ${n1(-l)}" stroke="${i % 3 ? hairLo : hairHi}" stroke-opacity="${i % 3 ? 0.5 : 0.35}"/>`;
    }
    const clip = `${id}-c${clips++}`;
    defs.push(`<clipPath id="${clip}"><path d="${shape}"/></clipPath>`);
    return `<g opacity="${alpha}"><path d="${shape}" fill="${u('hair')}" filter="${u('b1')}"/><g clip-path="url(#${clip})" fill="none" stroke-width="1.3" stroke-linecap="round">${hairs}</g></g>`;
  };
  const bun = (y, r) => `<circle cx="${CX}" cy="${y}" r="${r}" fill="${u('hair')}"/>` + ribbon(
    [[CX - r, y + 4], [CX - r * 0.6, y - r * 0.7], [CX + r * 0.5, y - r * 0.85], [CX + r, y]], [[CX - r * 0.6, y + r * 0.8], [CX - r * 0.1, y + r * 0.1], [CX + r * 0.4, y + r * 0.2], [CX + r * 0.8, y + r * 0.6]], { strands: 9 });

  const STYLES = male ? [
    () => ({ front: cropped(0.96) }), // 0 короткая стрижка
    () => ({ front: parted(-20, 168, o - 1) }), // 1 боковой пробор
    () => ({ front: sweptBack(52) }), // 2 зачёсаны назад
    () => ({ back: longBack(292, w + 14), front: parted(4, 250, w + 13, w - 1) }), // 3 до плеч, пробор
    () => ({ front: capCurls(164, 11) }), // 4 короткие кудри
    () => ({ back: bun(44, 17), front: sweptBack(56) }), // 5 узел на макушке
    () => ({ back: longBack(300, w + 12), front: sweptBack(54) }), // 6 длинные, зачёсаны назад
    () => ({ front: cropped(0.34) }), // 7 бритая голова
  ] : [
    () => ({ back: longBack(330, w + 17), front: parted(0, 312, w + 15, w - 1, 90) }), // 0 длинные прямые
    () => ({ back: longBack(318, w + 20), front: parted(-22, 296, w + 18, w - 2, 90) }), // 1 длинные, боковой пробор
    () => ({ back: bun(46, 23), front: sweptBack(54, 94) }), // 2 высокий пучок
    () => ({ front: sweptBack(58, 95) + braid([[CX - w - 2, 128], [CX - w + 6, 98], [CX - 34, 78], [CX, 69], [CX + 34, 78], [CX + w - 6, 98], [CX + w + 2, 128]], 17) }), // 3 коса венцом
    () => ({ back: longBack(222, w + 4), front: parted(14, 178, o + 1, w - 3, 91), over: braid([[CX + w - 2, 206], [CX + w + 4, 240], [CX + w - 2, 280], [CX + w - 10, 322], [CX + w - 12, 356]], 22) }), // 4 коса на плече
    () => ({ back: longBack(232, w + 14), front: parted(-12, 226, w + 14, w - 2, 91) }), // 5 каре
    () => ({ back: longBack(244, w + 8), front: capCurls(262, 13, 2) }), // 6 длинные кудри
    () => ({ back: longBack(322, w + 10), front: sweptBack(56, 93) }), // 7 длинные, убраны назад
  ];
  const style = STYLES[g.hair]();

  // ---------- борода ----------
  function beard() {
    if (!male || !g.beard) return '';
    const mouthY = 215;
    const moustache = (len) => both([[CX, 203], [CX + 10, 203], [CX + 20, 209], [CX + 25, 209 + len]], [[CX, 211], [CX + 9, 212], [CX + 18, 216], [CX + 24, 212 + len]], { strands: 9 });
    if (g.beard === 1) return `<g clip-path="${u('face')}"><path d="${symmetric([[0, 199], [22, 202], [w * 0.8, 180], [w + 6, 160], [w + 8, 215], [30, 266], [0, 268]])}" fill="${hairLo}" opacity=".3" filter="${u('b4')}"/></g>`;
    if (g.beard === 2) return moustache(9);
    const chinTuft = (low) => ribbon([[CX - 17, 224], [CX - 19, 236], [CX - 15, chinY], [CX - 3, low]], [[CX + 17, 224], [CX + 19, 236], [CX + 15, chinY], [CX + 3, low]], { strands: 14 });
    if (g.beard === 3) return chinTuft(chinY + 13) + moustache(5);
    const low = g.beard === 4 ? chinY + 9 : chinY + 46;
    const out = g.beard === 4 ? 3 : 8;
    const half = both(
      [[CX + w - 5, 160], [CX + w - 12, 188], [CX + 28, 205], [CX + 23, mouthY + 9], [CX + 7, mouthY + 15], [CX, mouthY + 14]],
      [[CX + w + 1, 160], [CX + w + out - 2, 190], [CX + w * jaw + out, 216], [CX + chinW + 12, chinY + (low - chinY) * 0.45], [CX + 11, low - 4], [CX, low]], { strands: 26 });
    return half + chinTuft(low - 4) + moustache(7);
  }

  // ---------- глаза ----------
  const eyeY = 158;
  const gap = mix(26, 31, f('eyeGap'));
  const eyeW = mix(12.6, 15.4, f('eyeSize')) + (male ? 0 : 0.8);
  const eyeH = mix(4.6, 7, f('eyeSize')) + (male ? -0.2 : 0.9);
  const tilt = mix(-1.5, 3.2, f('eyeTilt')) + (male ? 0 : 0.6);
  const [iris, irisLo] = EYES[g.eyeColor];
  function eye(k) {
    const x = CX + k * gap, X = (v) => x + k * v;
    const inner = [X(-eyeW), eyeY + 2], outer = [X(eyeW), eyeY - tilt];
    const top = [[X(-eyeW * 0.45), eyeY - eyeH * 0.75], [X(eyeW * 0.25), eyeY - eyeH - tilt * 0.3]];
    const low = [[X(eyeW * 0.4), eyeY + eyeH * 0.62 - tilt * 0.3], [X(-eyeW * 0.35), eyeY + eyeH * 0.72]];
    const upper = curve([inner, ...top, outer]);
    const clip = `${id}-c${clips++}`;
    const shape = `${upper}${curve([outer, ...low, inner], { join: true })}Z`;
    defs.push(`<clipPath id="${clip}"><path d="${shape}"/></clipPath>`);
    const R = eyeH * 0.55 + 3.6, iy = eyeY - 0.8 - tilt * 0.15;
    const crease = [[X(-eyeW * 0.9), eyeY - 2.5], [X(-eyeW * 0.4), eyeY - eyeH - 2.8], [X(eyeW * 0.3), eyeY - eyeH - 4.6 - tilt * 0.3], [X(eyeW * 1.12), eyeY - tilt - 2.4]];
    return `<ellipse cx="${n1(X(-1))}" cy="${n1(eyeY - 3)}" rx="${n1(eyeW * 1.25)}" ry="${n1(eyeH * 1.9)}" fill="${skinLo}" opacity=".5" filter="${u('b4')}"/>`
      + `<path d="${shape}" fill="#ece5dc"/><g clip-path="url(#${clip})"><circle cx="${n1(x)}" cy="${n1(iy)}" r="${n1(R)}" fill="${u('iris')}" stroke="${irisLo}" stroke-width="1.1"/>`
      + `<circle cx="${n1(x)}" cy="${n1(iy)}" r="${n1(R * 0.43)}" fill="#0d0a09"/><path d="${upper}" fill="none" stroke="#1d120d" stroke-opacity=".35" stroke-width="5"/>`
      + `<circle cx="${n1(x - 2)}" cy="${n1(iy - 2)}" r="1.5" fill="#fff" opacity=".92"/></g>`
      + `<path d="${curve([outer, ...low, inner])}" fill="none" stroke="${skinDeep}" stroke-opacity=".55" stroke-width=".9"/>`
      + `<path d="${upper}" fill="none" stroke="#1c110d" stroke-width="${male ? 1.9 : 2.5}" stroke-linecap="round"/>`
      + (male ? '' : `<path d="M${n1(outer[0] - k * 2)} ${n1(outer[1] - 0.8)}q${k * 3} -1 ${n1(k * 4.6)} -3.6" fill="none" stroke="#1c110d" stroke-width="1.7" stroke-linecap="round"/>`)
      + `<path d="${curve(crease)}" fill="none" stroke="${skinDeep}" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>`;
  }
  function brow(k) {
    const thick = mix(2.6, 5.4, f('browThick')) * (male ? 1.12 : 0.72), arch = mix(1, 6.5, f('browArch')) + (male ? 0 : 1.4), y = eyeY - (male ? 15.5 : 17.5) - eyeH * 0.25;
    const X = (v) => CX + k * (gap + v);
    const top = [[X(-eyeW - 1.5), y + 1.5 - thick * 0.4], [X(-2), y - arch * 0.75 - thick * 0.6], [X(eyeW * 0.6), y - arch - thick * 0.35], [X(eyeW + 6), y + 2.5]];
    const bottom = [[X(-eyeW - 0.5), y + 1.5 + thick * 0.6], [X(-2), y - arch * 0.75 + thick * 0.5], [X(eyeW * 0.6), y - arch + thick * 0.4], [X(eyeW + 6), y + 3.1]];
    return `<g opacity=".88">${ribbon(top, bottom, { strands: 5, fill: 'brow', light: 0.2 })}</g>`;
  }

  // ---------- нос и рот ----------
  const noseW = mix(9, 14.5, f('noseWidth')) - (male ? 0 : 1.3);
  const noseY = mix(188, 197, f('noseLength')) - (male ? 0 : 1);
  const nose = `<path d="M${CX + 5} 150C${CX + 5} 168 ${n1(CX + 6)} ${n1(noseY - 14)} ${n1(CX + noseW)} ${n1(noseY - 4)}L${n1(CX + noseW - 2)} ${n1(noseY + 2)}L${CX + 1} ${n1(noseY + 1)}L${CX + 1} 152Z" fill="${skinLo}" opacity=".62" filter="${u('b2')}"/>`
    + `<ellipse cx="${CX}" cy="${n1(noseY + 4)}" rx="${n1(noseW + 1)}" ry="3.6" fill="${skinDeep}" opacity=".4" filter="${u('b2')}"/>`
    + `<path d="M${CX - 2} 152L${CX - 2.5} ${n1(noseY - 9)}" stroke="${skinHi}" stroke-width="5" stroke-linecap="round" opacity=".65" filter="${u('b2')}"/>`
    + `<circle cx="${CX - 1.5}" cy="${n1(noseY - 5)}" r="3.6" fill="${skinHi}" opacity=".75" filter="${u('b2')}"/>`
    + `<path d="M${n1(CX - noseW)} ${n1(noseY - 6)}q-2.6 6 2 7.4M${n1(CX + noseW)} ${n1(noseY - 6)}q2.6 6 -2 7.4" fill="none" stroke="${skinDeep}" stroke-opacity=".6" stroke-width="1.3" stroke-linecap="round"/>`
    + `<path d="M${n1(CX - noseW + 3)} ${n1(noseY + 1)}q${n1(noseW * 0.3)} -3 ${n1(noseW * 0.55)} .8q${n1(noseW * 0.18)} 1.4 ${n1((noseW - 3) - noseW * 0.55)} 1.2q${n1((noseW - 3) * 0.35)} 0 ${n1((noseW - 3) - noseW * 0.55)} -1.2q${n1(noseW * 0.25)} -3.8 ${n1(noseW * 0.55)} -.8" fill="none" stroke="${skinDeep}" stroke-opacity=".85" stroke-width="1.5" stroke-linecap="round"/>`;
  const mW = mix(16, 22.5, f('mouthWidth')) - (male ? 0 : 1);
  const full = mix(3.4, 7, f('lips')) * (male ? 0.85 : 1.12);
  const mY = Math.max(214, noseY + 19);
  const lipLine = [[CX - mW, mY - 0.6], [CX - mW * 0.45, mY - 0.2], [CX, mY + 1], [CX + mW * 0.45, mY - 0.2], [CX + mW, mY - 0.6]];
  const mouth = `<ellipse cx="${CX}" cy="${n1(mY + full + 6)}" rx="${n1(mW * 0.7)}" ry="3.6" fill="${skinLo}" opacity=".75" filter="${u('b2')}"/>`
    + `<path d="${curve([[CX - mW, mY - 0.6], [CX - mW * 0.5, mY - full * 0.62], [CX - 3.6, mY - full * 0.92], [CX, mY - full * 0.68], [CX + 3.6, mY - full * 0.92], [CX + mW * 0.5, mY - full * 0.62], [CX + mW, mY - 0.6]])}${curve([...lipLine].reverse(), { join: true })}Z" fill="${lip}" opacity="${male ? 0.72 : 0.92}"/>`
    + `<path d="${curve(lipLine)}${curve([[CX + mW, mY - 0.6], [CX + mW * 0.5, mY + full * 0.95], [CX, mY + full * 1.3], [CX - mW * 0.5, mY + full * 0.95], [CX - mW, mY - 0.6]], { join: true })}Z" fill="${u('lip')}" opacity="${male ? 0.75 : 0.95}"/>`
    + `<path d="${curve(lipLine)}" fill="none" stroke="${skinDeep}" stroke-width="1.5" stroke-linecap="round"/>`
    + `<ellipse cx="${CX - 3}" cy="${n1(mY + full * 0.65)}" rx="${n1(mW * 0.32)}" ry="1.3" fill="${skinHi}" opacity=".5" filter="${u('b1')}"/>`;

  // ---------- приметы ----------
  function mark() {
    const dot = (x, y, r, a) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${skinDeep}" opacity="${n1(a * 10) / 10}"/>`;
    const scar = (d) => `<path d="${d}" fill="none" stroke="${skinLo}" stroke-width="3.4" stroke-linecap="round" opacity=".8"/><path d="${d}" fill="none" stroke="${skinHi}" stroke-width="1.5" stroke-linecap="round"/>`;
    switch (g.mark) {
      case 1: { let s = ''; for (let i = 0; i < 46; i++) { const x = (rnd() + rnd() - 1) * 40; s += dot(CX + x, 174 + (rnd() - 0.5) * 20 - Math.abs(x) * 0.08, mix(0.6, 1.3, rnd()), mix(0.3, 0.6, rnd())); } return s; }
      case 2: return dot(CX + mW * 0.8, mY - 9, 1.9, 0.9);
      case 3: return dot(CX - 34, 187, 2, 0.9);
      case 4: return scar(`M${n1(CX + gap + 3)} 128q3 12 2 21M${n1(CX + gap + 4)} 167q0 6 2 11`);
      case 5: return scar(`M${CX - 46} 172q8 12 21 21`);
      case 6: return scar(`M${CX + 9} ${n1(chinY - 17)}q3 7 1 13`);
      default: return '';
    }
  }

  // ---------- шея, одежда ----------
  const neck = male ? 34 : 26, sh = male ? 128 : 108;
  const shoulders = `M${CX - sh} 372C${CX - sh} 322 ${CX - sh * 0.72} 306 ${CX - neck - 14} 288L${CX + neck + 14} 288C${CX + sh * 0.72} 306 ${CX + sh} 322 ${CX + sh} 372Z`;
  const neckPath = `M${CX - neck} 205C${CX - neck + 3} 250 ${CX - neck} 278 ${CX - neck - 16} 294L${CX} 338L${CX + neck + 16} 294C${CX + neck} 278 ${CX + neck - 3} 250 ${CX + neck} 205Z`;
  const lapel = (k) => `<path d="M${CX + k * (neck + 2)} 274C${CX + k * (neck + 26)} 284 ${CX + k * (neck + 34)} 300 ${CX + k * (neck + 30)} 318L${CX + k * 14} 372L${CX - k * 6} 372L${CX - k * 2} 344C${CX + k * 20} 326 ${CX + k * (neck + 4)} 304 ${CX + k * (neck + 2)} 274Z" fill="${u('trim')}" stroke="#1a1310" stroke-opacity=".6"/>`;
  const clothes = `<path d="${shoulders}" fill="${u('cloth')}"/><path d="M${CX - 60} 316q-14 26 -16 56M${CX + 62} 316q12 26 14 56M${CX - 92} 330q-6 20 -6 42M${CX + 92} 330q6 20 6 42" fill="none" stroke="#14100e" stroke-opacity=".45" stroke-width="3" filter="${u('b2')}"/>`;
  const ear = (k) => `<path d="M${n1(CX + k * (w - 3))} 150c${k * 9} -9 ${k * 14} -1 ${k * 11} 12c${k * -2} 10 ${k * -6} 19 ${k * -12} 17Z" fill="${k > 0 ? skinLo : skin}"/><path d="M${n1(CX + k * (w + 1))} 154c${k * 6} -4 ${k * 7} 3 ${k * 4} 11" fill="none" stroke="${skinDeep}" stroke-opacity=".5" stroke-width="1.4"/>`;

  const blur = (name, d) => `<filter id="${id}-${name}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
  const grad = (name, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}-${name}" ${dir}>${stops.map(([at, c, op]) => `<stop offset="${at}" stop-color="${c}"${op === undefined ? '' : ` stop-opacity="${op}"`}/>`).join('')}</linearGradient>`;

  const body = `<rect width="${W}" height="${H}" fill="${u('bg')}"/>`
    + (style.back ?? '')
    + `<g transform="translate(0 -20)">${clothes}<path d="${neckPath}" fill="${skin}"/><clipPath id="${id}-neck"><path d="${neckPath}"/></clipPath><g clip-path="${u('neck')}"><path d="${face}" transform="translate(5 38)" fill="${skinDeep}" opacity=".62" filter="${u('b6')}"/><path d="M${CX - 20} 262Q${CX - 12} 298 ${CX - 4} 316M${CX + 20} 262Q${CX + 12} 298 ${CX + 4} 316" fill="none" stroke="${skinLo}" stroke-width="4" opacity=".6" filter="${u('b2')}"/></g>`
    + lapel(-1) + lapel(1) + '</g>'
    + ear(-1) + ear(1)
    + `<path d="${face}" fill="${u('skin')}"/>`
    + `<g clip-path="${u('face')}"><rect x="60" y="50" width="180" height="230" fill="${u('side')}"/>`
    + `<ellipse cx="${CX - 10}" cy="112" rx="32" ry="17" fill="${skinHi}" opacity=".6" filter="${u('b6')}"/>`
    + `<ellipse cx="${CX - 33}" cy="178" rx="13" ry="9" fill="${skinHi}" opacity=".6" filter="${u('b6')}"/>`
    + `<path d="M${CX - 46} 188q8 14 18 24M${CX + 46} 186q-8 14 -18 26" stroke="${skinLo}" stroke-width="${male ? 9 : 6}" fill="none" opacity=".5" filter="${u('b6')}"/>`
    + `<ellipse cx="${CX - 32}" cy="188" rx="14" ry="8" fill="${lip}" opacity="${male ? 0.16 : 0.28}" filter="${u('b6')}"/><ellipse cx="${CX + 32}" cy="188" rx="14" ry="8" fill="${lip}" opacity="${male ? 0.16 : 0.28}" filter="${u('b6')}"/>`
    + `<ellipse cx="${CX - 2}" cy="${n1(chinY - 12)}" rx="9" ry="5" fill="${skinHi}" opacity=".5" filter="${u('b4')}"/>`
    + `<path d="M${CX - 60} 96Q${CX} 78 ${CX + 60} 96" stroke="${skinDeep}" stroke-width="14" fill="none" opacity="${g.hair === 7 && male ? 0 : 0.32}" filter="${u('b6')}"/></g>`
    + (g.mark === 1 ? mark() : '')
    + nose + eye(-1) + eye(1) + brow(-1) + brow(1)
    + beard() + mouth
    + (g.mark > 1 ? mark() : '')
    + (style.front ?? '') + (style.over ?? '')
    + `<rect width="${W}" height="${H}" fill="${u('vig')}"/>`;

  const head = blur('b1', 0.8) + blur('b2', 1.8) + blur('b4', 3.6) + blur('b6', 6.5)
    + `<clipPath id="${id}-face"><path d="${face}"/></clipPath>`
    + grad('skin', [[0, skinHi], [0.45, skin], [1, skin]])
    + grad('side', [[0.3, skinLo, 0], [0.62, skinLo, 0.3], [0.86, skinDeep, 0.55]], 'x1="0" y1="0" x2="1" y2=".18"')
    + grad('hair', [[0, hairHi], [0.3, hair], [1, hairLo]], 'gradientUnits="userSpaceOnUse" x1="105" y1="40" x2="190" y2="290"')
    + grad('hairBox', [[0, hairHi], [0.4, hair], [1, hairLo]])
    + grad('hairBack', [[0, hair], [1, hairLo]])
    + grad('brow', [[0, g.hairColor === 4 || g.hairColor >= 7 ? hair : hairLo], [1, hairLo]])
    + grad('lip', [[0, lip], [1, mixHex(lip, skin, 0.35)]])
    + grad('cloth', [[0, '#5b4a3c'], [1, '#2a211b']], 'x1=".1" y1="0" x2=".7" y2="1"')
    + grad('trim', [[0, '#8a7358'], [1, '#4a3a2b']])
    + `<radialGradient id="${id}-iris" cy=".7"><stop offset="0" stop-color="${iris}"/><stop offset="1" stop-color="${irisLo}"/></radialGradient>`
    + `<radialGradient id="${id}-bg" cx=".4" cy=".38" r=".8"><stop offset="0" stop-color="#8b7f6c"/><stop offset=".6" stop-color="#554b3e"/><stop offset="1" stop-color="#2b251f"/></radialGradient>`
    + `<radialGradient id="${id}-vig" cy=".45" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>`;

  const safe = String(label).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const open = (view) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.map(n1).join(' ')}" role="img" aria-label="${safe}">`;
  if (!mini) return `${open(PORTRAIT)}<defs>${head}${defs.join('')}</defs>${body}</svg>`;
  const half = HEX.r * Math.sqrt(3) / 2;
  const hex = Array.from({ length: 6 }, (_, i) => { const a = Math.PI * (i / 3 - 0.5); return `${n1(CX + HEX.r * Math.cos(a))},${n1(HEX.y + HEX.r * Math.sin(a))}`; }).join(' ');
  return `${open([CX - half, HEX.y - HEX.r, half * 2, HEX.r * 2])}<defs>${head}${defs.join('')}<clipPath id="${id}-hex"><polygon points="${hex}"/></clipPath></defs>`
    + `<g clip-path="${u('hex')}">${body}<polygon points="${hex}" fill="none" stroke="#1a1512" stroke-width="12"/><polygon points="${hex}" fill="none" stroke="#d9c69a" stroke-width="7"/></g></svg>`;
}

/** Смешать два цвета #rrggbb. */
function mixHex(a, b, t) {
  const c = (h, i) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(mix(c(a, i), c(b, i), t)).toString(16).padStart(2, '0')).join('')}`;
}
