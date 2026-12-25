// Рисунки построек на поле гекса и их знаки на миникарте домена. Временные, пока нет картинок автора: простые фигуры
// SVG в единицах поля (js/fieldslots.js: место персонажа шириной 1, центр поля в нуле). Модуль без DOM.

const f = (v) => +v.toFixed(3);
const poly = (pts, fill, extra = '') => `<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${fill}" ${extra}/>`;
const line = (pts, stroke, w) => `<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const oval = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${extra}/>`;
const shade = (x, y, rx) => oval(x, y, rx, rx * 0.3, '#1d1710', 'fill-opacity=".45"');
const yard = (rx, fill = '#7a6546') => oval(0, 0.35, rx, rx * 0.5, fill, 'fill-opacity=".75" filter="url(#tree-blur)"');

/** Дом: (x, y) — середина низа фасада, w — ширина; правая стена и скат крыши уходят вглубь. */
function house(x, y, w, { wall = '#d9c7a0', roof = '#8a5a36', door = true } = {}) {
  const h = w * 0.5, d = w * 0.75, up = w * 0.28, l = x - w / 2, r = x + w / 2, top = y - h, peak = top - w * 0.45;
  return shade(x + d * 0.4, y, w) + poly([[r, y], [r + d, y - up], [r + d, top - up], [r, top]], '#a08d68') + poly([[l, y], [r, y], [r, top], [x, peak], [l, top]], wall)
    + poly([[x, peak], [x + d, peak - up], [r + d + w * 0.08, top - up + w * 0.08], [r + w * 0.08, top + w * 0.08]], roof) + line([[l - w * 0.08, top + w * 0.08], [x, peak], [r + w * 0.08, top + w * 0.08]], '#5c3a20', w * 0.07)
    + (door ? poly([[x - w * 0.12, y], [x - w * 0.12, y - h * 0.62], [x + w * 0.12, y - h * 0.62], [x + w * 0.12, y]], '#4a3320') : '')
    + poly([[r + d * 0.35, y - up * 0.35 - h * 0.35], [r + d * 0.6, y - up * 0.6 - h * 0.35], [r + d * 0.6, y - up * 0.6 - h * 0.68], [r + d * 0.35, y - up * 0.35 - h * 0.68]], '#3b3428');
}
const chimney = (x, y, w) => poly([[x, y], [x + w, y], [x + w, y - w * 2.4], [x, y - w * 2.4]], '#8d8578') + [0, 1, 2].map((i) => oval(x + w * (0.5 + i * 0.7), y - w * (3.2 + i * 1.3), w * (0.6 + i * 0.25), w * (0.45 + i * 0.2), '#e8e4da', `fill-opacity="${0.6 - i * 0.15}"`)).join('');
const tent = (x, y, w) => shade(x, y, w * 0.8) + poly([[x - w / 2, y], [x + w / 2, y], [x, y - w * 0.8]], '#cdb88c') + poly([[x + w / 2, y], [x + w * 0.85, y - w * 0.2], [x, y - w * 0.8]], '#a3906a') + poly([[x - w * 0.12, y], [x + w * 0.12, y], [x, y - w * 0.5]], '#3f3222');
const logs = (x, y, n, w) => Array.from({ length: n }, (_, i) => { const row = i < Math.ceil(n * 0.6) ? 0 : 1, k = row ? i - Math.ceil(n * 0.6) + 0.5 : i, r = 0.11; return poly([[x + k * 2 * r, y - row * 0.19 - r], [x + k * 2 * r + w, y - row * 0.19 - r - w * 0.3], [x + k * 2 * r + w, y - row * 0.19 + r - w * 0.3], [x + k * 2 * r, y - row * 0.19 + r]], '#7b5533') + oval(x + k * 2 * r, y - row * 0.19, r, r, '#d6b27c', 'stroke="#6b4828" stroke-width=".03"'); }).join('');
const block = (x, y, s, c = '#b5aea2') => poly([[x, y], [x + s, y], [x + s, y - s * 0.7], [x, y - s * 0.7]], c) + poly([[x, y - s * 0.7], [x + s * 0.35, y - s], [x + s * 1.35, y - s], [x + s, y - s * 0.7]], '#d3cdc2') + poly([[x + s, y], [x + s * 1.35, y - s * 0.3], [x + s * 1.35, y - s], [x + s, y - s * 0.7]], '#8b857a');
const fence = (pts) => line(pts, '#8a6a42', 0.06) + line(pts.map(([x, y]) => [x, y - 0.16]), '#8a6a42', 0.06) + pts.flatMap(([x, y], i) => { const n = pts[i + 1]; return n ? [0, 0.25, 0.5, 0.75].map((k) => [x + (n[0] - x) * k, y + (n[1] - y) * k]) : [[x, y]]; }).map(([x, y]) => line([[x, y + 0.06], [x, y - 0.26]], '#6d5130', 0.07)).join('');
const sheep = (x, y) => oval(x, y, 0.2, 0.13, '#efeae0') + oval(x + 0.2, y - 0.06, 0.07, 0.06, '#3a3129') + line([[x - 0.08, y + 0.1], [x - 0.08, y + 0.2]], '#3a3129', 0.03) + line([[x + 0.08, y + 0.1], [x + 0.08, y + 0.2]], '#3a3129', 0.03);
const rock = (fill) => poly([[-1.7, 0.4], [-1.3, -0.7], [-0.6, -1.3], [0.3, -1.45], [1.1, -1], [1.7, 0.4]], fill) + poly([[-0.6, -1.3], [0.3, -1.45], [0.1, -0.5], [-0.8, -0.3]], '#fff', 'fill-opacity=".13"') + poly([[1.1, -1], [1.7, 0.4], [0.8, 0.4], [0.7, -0.4]], '#000', 'fill-opacity=".18"');

const ART = {
  field: () => { // борозды хлеба, сходящиеся вдаль
    let s = poly([[-2.1, 0.95], [2.1, 0.95], [1.5, -1.15], [-1.5, -1.15]], '#8b6b34');
    for (let i = 0; i < 13; i++) { const k = -1 + (i + 0.5) * (2 / 13); s += line([[k * 2.05, 0.92], [k * 1.48, -1.12]], i % 2 ? '#d9b04a' : '#e6c465', 0.17); }
    return s;
  },
  pasture: () => oval(0, 0, 1.95, 1, '#8fae55', 'fill-opacity=".7"') + fence([[-1.8, 0.1], [-1.1, -0.8], [0.9, -0.85], [1.8, 0]]) + sheep(-0.8, -0.25) + sheep(0.3, -0.5) + sheep(0.9, 0.05) + sheep(-0.2, 0.25) + fence([[-1.8, 0.1], [-1, 0.85], [1, 0.85], [1.8, 0]]),
  fishery: () => yard(1.9) + house(-0.5, 0.05, 1, { wall: '#b99e74', roof: '#6d6a52' }) + fence([[0.75, 0.25], [1.6, 0.05]]) + [0.85, 1.1, 1.35].map((x) => oval(x, 0.12, 0.05, 0.12, '#9fb3bd')).join('')
    + poly([[-0.9, 0.55], [0.7, 0.55], [0.45, 0.85], [-0.65, 0.85]], '#6e4a2b') + line([[-0.9, 0.55], [0.7, 0.55]], '#b58a56', 0.07),
  hunter: () => yard(1.7) + tent(-0.75, 0.05, 1.1) + tent(0.65, -0.15, 0.95) + line([[-0.15, 0.7], [0.1, 0.2], [0.35, 0.7]], '#5b4027', 0.06) + poly([[0, 0.7], [0.2, 0.7], [0.1, 0.42]], '#e8842c'),
  woodcutter: () => yard(1.8) + tent(-0.85, 0, 1.1) + logs(0.15, 0.45, 5, 0.7) + oval(-0.2, 0.75, 0.2, 0.12, '#c99e66', 'stroke="#6b4828" stroke-width=".05"') + line([[-0.2, 0.7], [0.12, 0.35]], '#6b4828', 0.06) + poly([[-0.3, 0.72], [-0.12, 0.62], [-0.18, 0.5], [-0.34, 0.56]], '#c8ccd0'),
  mill: () => { // ветряная
    const c = [0, -1.05], wing = [35, 125, 215, 305].map((a) => { const r = (a * Math.PI) / 180, u = [Math.cos(r), Math.sin(r)], v = [-u[1], u[0]], p = (k, m) => [c[0] + u[0] * k + v[0] * m, c[1] + u[1] * k + v[1] * m]; return poly([p(0.25, 0), p(1.15, 0), p(1.15, 0.26), p(0.25, 0.26)], '#efe6d0', 'stroke="#6b4c2c" stroke-width=".035"') + line([c, p(1.2, 0)], '#5a3f25', 0.06); }).join('');
    return yard(1.6) + shade(0.2, 0.62, 0.9) + poly([[-0.62, 0.65], [0.62, 0.65], [0.4, -0.95], [-0.4, -0.95]], '#cbb68e') + poly([[0.12, 0.65], [0.62, 0.65], [0.4, -0.95], [0.1, -0.95]], '#a8936b') + poly([[-0.5, -0.92], [0.5, -0.92], [0, -1.55]], '#7a4f30') + poly([[-0.15, 0.65], [0.15, 0.65], [0.15, 0.2], [-0.15, 0.2]], '#4a3320') + wing + oval(c[0], c[1], 0.08, 0.08, '#4a3320');
  },
  bakery: () => yard(1.6) + chimney(0.75, -0.75, 0.24) + house(-0.25, 0.6, 1.3, { roof: '#a4552f' }) + oval(-1.15, 0.6, 0.18, 0.1, '#8a6336') + oval(-1.2, 0.52, 0.09, 0.06, '#d99a4e') + oval(-1.07, 0.53, 0.09, 0.06, '#c9853b'),
  forge: () => yard(1.6, '#5a4c3c') + chimney(0.7, -0.7, 0.3) + house(-0.25, 0.6, 1.3, { wall: '#9c9384', roof: '#4d4a47' }) + poly([[-1.35, 0.5], [-0.95, 0.5], [-1.05, 0.62], [-1.05, 0.76], [-1.28, 0.76], [-1.28, 0.62]], '#3c4046') + poly([[-0.36, 0.6], [-0.14, 0.6], [-0.14, 0.4], [-0.36, 0.4]], '#f08a2e'),
  quarry: () => rock('#948d81') + poly([[-1, 0.4], [-0.75, -0.3], [0.55, -0.35], [0.8, 0.4]], '#c6bfb1') + line([[-0.85, 0.02], [0.65, 0]], '#8d8578', 0.04) + line([[-0.2, 0.4], [-0.15, -0.3]], '#8d8578', 0.04) + block(-1.2, 0.9, 0.42) + block(-0.3, 1, 0.42) + block(0.75, 0.85, 0.36),
  mine: () => rock('#6f6a64') + poly([[-0.5, 0.45], [-0.42, -0.45], [0.42, -0.45], [0.5, 0.45]], '#15110d') + line([[-0.52, 0.45], [-0.44, -0.48], [0.44, -0.48], [0.52, 0.45]], '#8a6238', 0.13) + line([[-0.2, 0.45], [-0.35, 1.05]], '#4e4a46', 0.05) + line([[0.2, 0.45], [0.35, 1.05]], '#4e4a46', 0.05)
    + poly([[-0.42, 0.62], [0.42, 0.62], [0.32, 0.95], [-0.32, 0.95]], '#5a4632') + [-0.25, 0, 0.22].map((x) => oval(x, 0.6, 0.15, 0.11, '#9a5a3a')).join(''),
  house: () => yard(1.9) + house(-0.95, -0.25, 0.75) + house(0.55, -0.4, 0.75, { roof: '#7a6a3e' }) + house(-0.35, 0.75, 0.9, { roof: '#9a6a42' }) + fence([[0.75, 0.85], [1.6, 0.55]]),
};
/** Прилавки рыночной площади — поверх мощёного круга. */
const stall = (x, y, c) => shade(x, y, 0.5) + line([[x - 0.4, y], [x - 0.4, y - 0.75]], '#5b4027', 0.06) + line([[x + 0.4, y], [x + 0.4, y - 0.75]], '#5b4027', 0.06) + poly([[x - 0.42, y], [x + 0.42, y], [x + 0.42, y - 0.28], [x - 0.42, y - 0.28]], '#8b6239')
  + [-0.25, 0, 0.25].map((k, i) => oval(x + k, y - 0.32, 0.1, 0.08, ['#d9b04a', '#b5482f', '#7c9a4a'][i])).join('') + [0, 1, 2, 3, 4].map((i) => poly([[x - 0.5 + i * 0.2, y - 0.62], [x - 0.3 + i * 0.2, y - 0.62], [x - 0.24 + i * 0.16, y - 0.95], [x - 0.4 + i * 0.16, y - 0.95]], i % 2 ? '#f0e8d6' : c)).join('');
ART.market = () => stall(-1.35, -0.45, '#b5402f') + stall(0, -0.75, '#3f6f9c') + stall(1.35, -0.45, '#4f7f45') + stall(-0.95, 1.05, '#c08a2e') + stall(0.95, 1.05, '#7a4a86');

/** Леса стройки вокруг начатой постройки. */
const scaffold = () => [-1.5, -0.5, 0.5, 1.5].map((x) => line([[x, 0.95], [x, -1.35]], '#c39a5e', 0.08)).join('') + [0.3, -0.45, -1.2].map((y) => line([[-1.65, y], [1.65, y]], '#a87d45', 0.07)).join('') + line([[-1.5, 0.3], [-0.5, -0.45]], '#a87d45', 0.05) + line([[0.5, -0.45], [1.5, -1.2]], '#a87d45', 0.05);

export const DRAWN = Object.keys(ART);
/** Постройка на поле: type — код economy.building_types, building — ещё строится, title — подпись. Неизвестный тип — пусто. */
export function buildingArt(type, { building = false, title = '' } = {}) {
  if (!ART[type]) return '';
  return `<g class="building" data-building="${type}"><title>${title}</title>${building ? `<g opacity=".45">${ART[type]()}</g>${scaffold()}` : ART[type]()}</g>`;
}
/** Маленькая картинка для списка построек. */
export const buildingIcon = (type) => (ART[type] ? `<svg class="bld-ico" viewBox="-2.2 -2 4.4 3.3" aria-hidden="true">${ART[type]()}</svg>` : '');

/** Цвета знаков на миникарте: жильё, поля, промыслы, мастерские. */
export const DOT = { house: '#e8583a', field: '#ffd23f', pasture: '#ffd23f', fishery: '#38c6f4', hunter: '#3ddc84', woodcutter: '#3ddc84', quarry: '#dcdcdc', mine: '#dcdcdc', mill: '#c77dff', bakery: '#c77dff', forge: '#c77dff' };
