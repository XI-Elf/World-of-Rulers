// Названия улиц, песка, извести, глины и двух новых работ (EN, UK, RU): docs/streets.md. Названия улиц — из перевода справочника
// (tools/enc50/tm/names.json); «Улица» справочника — это улица с востока на запад. Вторая стадия — «Дом» альманаха.
import { DICT } from './i18n.js';

export const STREETS_STRINGS = {
  en: {
    'eco.b.street_ew1': 'East-West Street', 'eco.b.street_ew2': 'East-West Street: a house',
    'eco.b.street_enw1': 'East to Northwest Street', 'eco.b.street_enw2': 'East to Northwest Street: a house',
    'eco.b.street_esw1': 'East to Southwest Street', 'eco.b.street_esw2': 'East to Southwest Street: a house',
    'eco.b.street_wne1': 'West to Northeast Street', 'eco.b.street_wne2': 'West to Northeast Street: a house',
    'eco.b.street_wse1': 'West to Southeast Street', 'eco.b.street_wse2': 'West to Southeast Street: a house',
    'eco.b.street_nese1': 'Northeast to Southeast Street', 'eco.b.street_nese2': 'Northeast to Southeast Street: a house',
    'eco.b.street_nesw1': 'Northeast to Southwest Street', 'eco.b.street_nesw2': 'Northeast to Southwest Street: a house',
    'eco.b.street_nwse1': 'Northwest to Southeast Street', 'eco.b.street_nwse2': 'Northwest to Southeast Street: a house',
    'eco.b.street_nwsw1': 'Northwest to Southwest Street', 'eco.b.street_nwsw2': 'Northwest to Southwest Street: a house',
    'eco.r.sand': 'Sand, t', 'eco.r.lime': 'Lime, t',
    'eco.r.clay': 'Clay, t', 'eco.job.roofing': 'Roofing',
    'eco.job.parquet': 'Parquet laying', 'works.trade.roofing': 'Roofing',
    'works.trade.parquet': 'Parquetry', 'eco.street.gives': 'A road for the neighbouring hexes; housing for {n} residents',
  },
  uk: {
    'eco.b.street_ew1': 'Вулиця зі сходу на захід', 'eco.b.street_ew2': 'Вулиця зі сходу на захід: будинок',
    'eco.b.street_enw1': 'Вулиця зі сходу на північний захід', 'eco.b.street_enw2': 'Вулиця зі сходу на північний захід: будинок',
    'eco.b.street_esw1': 'Вулиця зі сходу на південний захід', 'eco.b.street_esw2': 'Вулиця зі сходу на південний захід: будинок',
    'eco.b.street_wne1': 'Вулиця із заходу на північний схід', 'eco.b.street_wne2': 'Вулиця із заходу на північний схід: будинок',
    'eco.b.street_wse1': 'Вулиця із заходу на південний схід', 'eco.b.street_wse2': 'Вулиця із заходу на південний схід: будинок',
    'eco.b.street_nese1': 'Вулиця з північного сходу на південний схід', 'eco.b.street_nese2': 'Вулиця з північного сходу на південний схід: будинок',
    'eco.b.street_nesw1': 'Вулиця з північного сходу на південний захід', 'eco.b.street_nesw2': 'Вулиця з північного сходу на південний захід: будинок',
    'eco.b.street_nwse1': 'Вулиця з північного заходу на південний схід', 'eco.b.street_nwse2': 'Вулиця з північного заходу на південний схід: будинок',
    'eco.b.street_nwsw1': 'Вулиця з північного заходу на південний захід', 'eco.b.street_nwsw2': 'Вулиця з північного заходу на південний захід: будинок',
    'eco.r.sand': 'Пісок, т', 'eco.r.lime': 'Вапно, т',
    'eco.r.clay': 'Глина, т', 'eco.job.roofing': 'Покрівельні роботи',
    'eco.job.parquet': 'Укладання паркету', 'works.trade.roofing': 'Покрівельні роботи',
    'works.trade.parquet': 'Укладання паркету', 'eco.street.gives': 'Дорога для сусідніх гексів; житло для {n} мешканців',
  },
  ru: {
    'eco.b.street_ew1': 'Улица с востока на запад', 'eco.b.street_ew2': 'Улица с востока на запад: дом',
    'eco.b.street_enw1': 'Улица с востока на северо-запад', 'eco.b.street_enw2': 'Улица с востока на северо-запад: дом',
    'eco.b.street_esw1': 'Улица с востока на юго-запад', 'eco.b.street_esw2': 'Улица с востока на юго-запад: дом',
    'eco.b.street_wne1': 'Улица с запада на северо-восток', 'eco.b.street_wne2': 'Улица с запада на северо-восток: дом',
    'eco.b.street_wse1': 'Улица с запада на юго-восток', 'eco.b.street_wse2': 'Улица с запада на юго-восток: дом',
    'eco.b.street_nese1': 'Улица с северо-востока на юго-восток', 'eco.b.street_nese2': 'Улица с северо-востока на юго-восток: дом',
    'eco.b.street_nesw1': 'Улица с северо-востока на юго-запад', 'eco.b.street_nesw2': 'Улица с северо-востока на юго-запад: дом',
    'eco.b.street_nwse1': 'Улица с северо-запада на юго-восток', 'eco.b.street_nwse2': 'Улица с северо-запада на юго-восток: дом',
    'eco.b.street_nwsw1': 'Улица с северо-запада на юго-запад', 'eco.b.street_nwsw2': 'Улица с северо-запада на юго-запад: дом',
    'eco.r.sand': 'Песок, т', 'eco.r.lime': 'Известь, т',
    'eco.r.clay': 'Глина, т', 'eco.job.roofing': 'Кровельные работы',
    'eco.job.parquet': 'Укладка паркета', 'works.trade.roofing': 'Кровельные работы',
    'works.trade.parquet': 'Укладка паркета', 'eco.street.gives': 'Дорога для соседних гексов; жильё для {n} жителей',
  },
};
for (const [lang, s] of Object.entries(STREETS_STRINGS)) Object.assign(DICT[lang], s);
