// Подписи знаков под картой домена (js/topomap.js): только знаки, что сейчас на карте (автор, 26.12.2026).
// Тексты на трёх языках здесь же; названия построек — из js/economystrings.js (eco.b.*).
import { DICT, t } from './i18n.js';
import { DOT } from './buildingart.js';
import './economystrings.js';

const STRINGS = {
  en: {
    'legend.aria': 'Map key', 'legend.centre': 'Settlement centre (square)', 'legend.border': 'Domain border',
    'legend.outside': 'Outside the domain', 'legend.pawn': 'Pawn', 'legend.picked': 'Selected pawn', 'legend.cell': 'This cell',
    'legend.site': 'Under construction', 'legend.forest': 'Forest: the bigger the circle, the more trees', 'legend.contour': 'Contour line: points of one height',
    'legend.top': 'Highest point, height in yin', 'legend.water': 'Water',
  },
  uk: {
    'legend.aria': 'Умовні знаки', 'legend.centre': 'Центр поселення (площа)', 'legend.border': 'Межа домену',
    'legend.outside': 'За межею домену', 'legend.pawn': 'Пішак', 'legend.picked': 'Вибраний пішак', 'legend.cell': 'Ця клітинка',
    'legend.site': 'Будується', 'legend.forest': 'Ліс: що більший кружок, то більше дерев', 'legend.contour': 'Горизонталь: лінія однієї висоти',
    'legend.top': 'Найвища точка, висота в інях', 'legend.water': 'Вода',
  },
  ru: {
    'legend.aria': 'Условные знаки', 'legend.centre': 'Центр поселения (площадь)', 'legend.border': 'Граница домена',
    'legend.outside': 'За границей домена', 'legend.pawn': 'Пешка', 'legend.picked': 'Выбранная пешка', 'legend.cell': 'Эта клетка',
    'legend.site': 'Строится', 'legend.forest': 'Лес: чем больше кружок, тем больше деревьев', 'legend.contour': 'Горизонталь: линия одной высоты',
    'legend.top': 'Высшая точка, высота в инях', 'legend.water': 'Вода',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export { STRINGS as LEGEND_STRINGS };

const box = (inner) => `<svg class="lg-ico" viewBox="0 0 20 14" aria-hidden="true">${inner}</svg>`;
const square = (fill, stroke, w = 1.4) => box(`<rect x="5.5" y="2.5" width="9" height="9" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`);
const ICON = {
  centre: (L) => square(`hsl(${L.hue},75%,42%)`, '#fff', 1.6),
  border: (L) => box(`<path d="M1 7H19" stroke="hsla(${L.hue},85%,48%,.55)" stroke-width="7"/><path d="M1 7H19" stroke="#111" stroke-width="2"/><path d="M1 7H19" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/>`),
  outside: () => box('<rect x="1" y="2" width="18" height="10" fill="#e9ebc6"/><rect x="1" y="2" width="18" height="10" fill="rgba(40,36,30,.32)"/>'),
  pawn: () => box('<circle cx="10" cy="7" r="3.6" fill="#fff" stroke="rgba(20,20,20,.8)" stroke-width="1.2"/>'),
  picked: () => box('<circle cx="10" cy="7" r="6" fill="rgba(61,139,255,.35)" stroke="#3d8bff" stroke-width="1.6"/><circle cx="10" cy="7" r="3" fill="#fff" stroke="rgba(20,20,20,.8)" stroke-width="1"/>'),
  cell: () => box('<circle cx="10" cy="7" r="5" fill="none" stroke="#111" stroke-width="3"/><circle cx="10" cy="7" r="5" fill="none" stroke="#fff" stroke-width="1.5"/>'),
  site: () => square('#111', '#c9c2b4'),
  forest: () => box('<rect x="1" y="1" width="18" height="12" fill="#e9ebc6"/><circle cx="6" cy="8" r="2.4" fill="#8fbf72" fill-opacity=".75"/><circle cx="13" cy="6" r="3.6" fill="#8fbf72" fill-opacity=".75"/>'),
  contour: () => box('<rect x="1" y="1" width="18" height="12" fill="#e9ebc6"/><path d="M1 10C6 2 14 2 19 9" fill="none" stroke="#a8683a" stroke-width="1"/>'),
  top: () => box('<path d="M10 2L15 11H5Z" fill="#4b2f19"/>'),
  water: () => box('<rect x="1" y="1" width="18" height="12" fill="#a9d3e8"/><path d="M1 12C7 8 13 8 19 12" fill="none" stroke="#3d7ea6" stroke-width="1.4"/>'),
};

/** Подписи под картой: L — legend() карты (знаки, что сейчас на ней). Строка HTML. */
export function legendHtml(L) {
  const rows = [['centre'], ['border'], ['outside']];
  for (const type of L.types) rows.push([null, square(DOT[type], '#111'), t(`eco.b.${type}`)]);
  if (L.site) rows.push(['site']);
  if (L.pawn) rows.push(['pawn']);
  if (L.picked) rows.push(['picked']);
  if (L.cell) rows.push(['cell']);
  if (L.forest) rows.push(['forest']);
  if (L.contours) rows.push(['contour']);
  if (L.top) rows.push(['top']);
  if (L.water) rows.push(['water']);
  return `<ul class="topo-legend" aria-label="${t('legend.aria')}">${rows.map(([k, icon, text]) => `<li>${k ? ICON[k](L) : icon}<span>${k ? t(`legend.${k}`) : text}</span></li>`).join('')}</ul>`;
}
