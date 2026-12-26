// Портрет лорда по коду внешности (js/lordlook.js): строка SVG, без DOM.
// Слои снизу вверх: фон, изнанка ворота, лицо, тень ворота, одежда — картинки assets/lords/ (собирает tools/build_lords.py),
// все в одних координатах. Лицо с телом уменьшено вокруг основания шеи (FIT): в рисунках шея шире выреза ворота,
// и без этого одежда лежала поверх шеи, как наклейка. Одежда чуть приглушена (фильтр tone), чтобы свет и цвет были
// ближе к лицу.
import { decodeLook, specialLook } from './lordlook.js';
import { SLOT_R } from './fieldslots.js';

const W = 384;
// Низ картинок — пояс. Рама портрета у обоих полов одной формы, 430 : 566 (start.css).
const BOTTOM = { m: 501, f: 566 };
const TOP = { m: 32, f: 34 };
const RATIO = 430 / 566;
const CX = 192;
/** Посадка лица в ворот: масштаб и точка, вокруг которой лицо уменьшается (середина основания шеи). */
const FIT = { m: { s: 0.86, x: 192, y: 262 }, f: { s: 0.9, x: 192, y: 305 } };
/** Гекс миниатюры: середина и радиус; в нём лицо и ворот (в координатах лица до посадки). */
const HEX0 = { m: { y: 184, r: 158 }, f: { y: 208, r: 178 } };
const HEX = Object.fromEntries(Object.entries(HEX0).map(([sex, { y, r }]) => {
  const { s, y: fy } = FIT[sex];
  return [sex, { y: fy - (fy - y) * s, r: r * s }];
}));

const n1 = (v) => String(Math.round(v * 10) / 10);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Портрет лорда по пояс: строка <svg>. label — подпись для чтения с экрана. */
export const lordPortrait = (code, sex, { label = '' } = {}) => draw(code, sex, label, false);

/**
 * Миниатюра лорда для поля клетки: гекс вершиной вверх, как место персонажа (js/fieldslots.js).
 * Внутренний гекс поля состоит из 7 таких мест, поэтому миниатюра ровно в 7 раз меньше него по площади.
 * Рамка svg — рамка гекса: ширина 1, высота 2/√3 в единицах поля.
 */
export const lordMiniature = (code, sex, { label = '' } = {}) => draw(code, sex, label, true);

let copies = 0;
function draw(code, sex, label, mini) {
  if (specialLook(code)) return drawSpecial(code, label, mini);
  const look = decodeLook(code);
  if (!look || (sex !== 'm' && sex !== 'f')) return '';
  // своё имя у каждой копии: одна миниатюра стоит на странице несколько раз (поле, список, панель хода), и ссылка
  // на обрезку по гексу из скрытой копии (вкладка на телефоне) не обрезает видимую — портрет вылезал за гекс
  const id = `lord-${mini ? 'h' : 'p'}${sex}${code}-${++copies}`;
  const layer = (kind, n, extra = '') => `<image href="/assets/lords/${sex}-${kind}-${n}.webp" width="${W}" height="${kind === 'face' ? 512 : BOTTOM[sex]}"${extra}/>`;
  const { s, x, y } = FIT[sex];
  const fit = ` transform="matrix(${s} 0 0 ${s} ${n1(x * (1 - s))} ${n1(y * (1 - s))})"`;
  const figure = layer('collar', look.outfit) + layer('face', look.face, fit) + layer('shade', look.outfit)
    + layer('outfit', look.outfit, ` filter="url(#${id}-tone)"`);
  const tone = `<filter id="${id}-tone" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".85"/>`
    + `<feComponentTransfer>${['R', 'G', 'B'].map((c) => `<feFunc${c} type="linear" slope=".9" intercept=".025"/>`).join('')}</feComponentTransfer></filter>`;
  const glow = `<radialGradient id="${id}-bg" cx=".5" cy=".36" r=".75"><stop stop-color="#8b8672"/><stop offset=".55" stop-color="#4d4a40"/><stop offset="1" stop-color="#1d1c19"/></radialGradient>`;
  const open = (box) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(n1).join(' ')}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>`;

  if (mini) {
    const { y, r } = HEX[sex], half = r / (2 * SLOT_R);
    const hex = (k) => [[0, -r], [half, -r / 2], [half, r / 2], [0, r], [-half, r / 2], [-half, -r / 2]].map(([dx, dy]) => `${n1(CX + dx * k)},${n1(y + dy * k)}`).join(' ');
    return `${open([CX - half, y - r, 2 * half, 2 * r])}<defs>${glow}${tone}<clipPath id="${id}-hex"><polygon points="${hex(1)}"/></clipPath></defs>`
      + `<g clip-path="url(#${id}-hex)"><polygon points="${hex(1)}" fill="url(#${id}-bg)"/>${figure}</g>`
      + `<polygon points="${hex(0.965)}" fill="none" stroke="#2a2114" stroke-width="${n1(r * 0.07)}"/><polygon points="${hex(0.965)}" fill="none" stroke="#c9a55c" stroke-width="${n1(r * 0.038)}"/></svg>`;
  }
  const h = BOTTOM[sex] - TOP[sex], w = h * RATIO, box = [CX - w / 2, TOP[sex], w, h];
  return `${open(box)}<defs>${glow}${tone}</defs><rect x="${n1(box[0])}" y="${box[1]}" width="${n1(w)}" height="${h}" fill="url(#${id}-bg)"/>${figure}</svg>`;
}

const PW = 720, PH = 960; // портрет особого лорда, assets/portraits/<код>.webp
/** Особый портрет (готовая картинка, js/lordlook.js SPECIALS): та же рамка портрета, тот же гекс миниатюры. */
function drawSpecial(code, label, mini) {
  const id = `lord-${mini ? 'h' : 'p'}${code}-${++copies}`;
  const open = (box) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(n1).join(' ')}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>`;
  if (mini) {
    const { cx, cy, r } = specialLook(code).mini, half = r / (2 * SLOT_R);
    const hex = (k) => [[0, -r], [half, -r / 2], [half, r / 2], [0, r], [-half, r / 2], [-half, -r / 2]].map(([dx, dy]) => `${n1(cx + dx * k)},${n1(cy + dy * k)}`).join(' ');
    return `${open([cx - half, cy - r, 2 * half, 2 * r])}<defs><clipPath id="${id}-hex"><polygon points="${hex(1)}"/></clipPath></defs>`
      + `<g clip-path="url(#${id}-hex)"><rect width="320" height="320" fill="#4d4a40"/><image href="/assets/portraits/${code}-mini.webp" width="320" height="320"/></g>`
      + `<polygon points="${hex(0.965)}" fill="none" stroke="#2a2114" stroke-width="${n1(r * 0.07)}"/><polygon points="${hex(0.965)}" fill="none" stroke="#c9a55c" stroke-width="${n1(r * 0.038)}"/></svg>`;
  }
  const h = PW / RATIO, box = [0, (PH - h) / 2, PW, h];
  return `${open(box)}<rect width="${PW}" height="${PH}" fill="#4d4a40"/><image href="/assets/portraits/${code}.webp" width="${PW}" height="${PH}"/></svg>`;
}
