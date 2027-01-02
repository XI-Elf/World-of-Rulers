// Улицы альманаха в игре (docs/streets.md): девять статей гексовой карты со всеми стадиями (миграция streets). Здесь — какая
// статья энциклопедии и какой значок автора у каждой улицы; названия — js/streetsstrings.js. Без DOM.
import './streetsstrings.js';

/** Улицы по порядку каталога: код вида (без номера стадии), код статьи справочника, адрес статьи в разделе «Здания». */
export const STREETS = [
  ['street_ew', 'r735', 'urban/street'], ['street_enw', 'r736', 'urban/east-to-northwest-street'], ['street_esw', 'r737', 'urban/east-to-southwest-street'],
  ['street_wne', 'r738', 'urban/west-to-northeast-street'], ['street_wse', 'r739', 'urban/west-to-southeast-street'],
  ['street_nese', 'r740', 'urban/northeast-to-southeast-street'], ['street_nesw', 'r742', 'urban/northeast-to-southwest-street'],
  ['street_nwse', 'r743', 'urban/northwest-to-southeast-street'], ['street_nwsw', 'r745', 'urban/northwest-to-southwest-street'],
];
/** Вид постройки → код статьи (для значка): { street_ew: 'r735', … }. */
export const STREET_ICONS = Object.fromEntries(STREETS.map(([k, c]) => [k, c]));
/** Вид постройки → адрес статьи в разделе «Здания». */
export const STREET_ARTICLES = Object.fromEntries(STREETS.map(([k, , u]) => [k, u]));
/** Адреса статей улиц: в игре они уже есть, в списке «Альманах разрешает здесь ещё» их нет. */
export const STREET_URLS = STREETS.map(([, , u]) => `/encyclopedia/buildings/${u}`);
/** Улица ли это (любая стадия): по ней ходят, она — дорога для соседних гексов. */
export const isStreet = (code) => /^street_[a-z]+\d$/.test(code ?? '');
/** Значки новых товаров — статьи автора: песок, известь, глина, стекло, льняное масло, столы, стулья, кровати, черепица, кровельный сланец. */
export const STREET_GOODS = { sand: 'r154', lime: 'r80', clay: 'r26', glass: 'r199', linseed: 'r475', tables: 'r700', chairs: 'r703', beds: 'r444', tiles: 'r224', slate: 'r101' };
