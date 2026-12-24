// Энциклопедия: дерево «раздел → подразделы → предметы».
// Предметы берутся из того, что уже есть в игре: типы местности с их описаниями (i18n: terrain.*, text.*)
// и статьи о рудах (js/encarticles.js). Вступления разделов и названия подразделов — enc.<раздел>.intro,
// enc.sub.<подраздел> (черновик, ждёт одобрения автора). Модуль без DOM (тесты в node).
import { DICT } from './i18n.js';
import { ALL } from './encsections.js';
import { ORES } from './encarticles.js';
import { fieldPhotoUrl, orePhotoUrl, oreThumbUrl } from './fieldart.js';
import { TREES, stageUrl } from './trees.js';

// цвет квадрата, где своей картинки нет (как на мини-карте клетки)
const SWATCH = { coast: '#d8c690', bank: '#a3ad78', river: '#4f8fb0', ore: '#5b5244' };

const terrain = (k) => {
  const photo = fieldPhotoUrl(k);
  return { key: k, title: `terrain.${k}`, text: `text.${k}`,
    img: photo, thumb: photo && photo.replace('/field-photos/', '/field-photos/thumb/'), swatch: SWATCH[k] || '#5b5244' };
};
// фото руды — рисунок автора (22.12.2026)
const ore = (k) => ({ key: k, title: `ore.${k}`, text: `ore.${k}.text`, img: orePhotoUrl(k), thumb: oreThumbUrl(k), swatch: SWATCH.ore });

// деревья — породы, что есть в игре (js/trees.js): название и описание оттуда, картинка — зрелое дерево
for (const [k, sp] of Object.entries(TREES)) for (const lang of Object.keys(DICT)) {
  DICT[lang][`tree.${k}`] = sp.name[lang] || sp.name.en;
  DICT[lang][`tree.${k}.text`] = sp.text[lang] || sp.text.en;
}
const tree = (k) => ({ key: k, title: `tree.${k}`, text: `tree.${k}.text`, img: stageUrl(k, 4), thumb: stageUrl(k, 4), swatch: '#4f5a2e', contain: true });

/** Адрес статьи энциклопедии о предмете (тип местности, руда, порода дерева) или null. */
export function encUrl(key, kind = null) {
  for (const [sec, node] of Object.entries(TREE)) for (const sub of node.subs) {
    if (kind && sub.key !== kind) continue;
    if (sub.items.some((i) => i.key === key)) return `/encyclopedia/${sec}/${sub.key}/${key}`;
  }
  return null;
}

/** Раздел -> { intro: ключ вступления, subs: [{ key, items }] }. Разделов без записи пока нет содержимого. */
export const TREE = {
  buildings: { intro: 'enc.buildings.intro', subs: [
    { key: 'public', items: [{ key: 'square', title: 'bld.square', text: 'bld.square.text', img: null, thumb: null, swatch: '#a39a8a' }] },
  ] },
  geology: { intro: 'enc.geology.intro', subs: [
    { key: 'plains', items: ['plain', 'meadow', 'steppe', 'sand'].map(terrain) },
    { key: 'mountains', items: ['rock', 'granite', 'basalt', 'limestone', 'sandstone', 'marble'].map(terrain) },
    { key: 'water', items: ['sea', 'lake', 'river'].map(terrain) },
    { key: 'shores', items: ['coast', 'bank', 'marsh', 'drybed'].map(terrain) },
  ] },
  resources: { intro: 'enc.resources.intro', subs: [
    { key: 'ores', items: ORES.map(ore) },
    { key: 'trees', items: Object.keys(TREES).map(tree) },
  ] },
};

/**
 * Адрес -> { section, sub, item } (объекты или null) и канонический путь.
 * Неизвестные части отбрасываются: /encyclopedia/geology/xyz -> раздел «Геология».
 */
export function parsePath(pathname) {
  const parts = pathname.replace(/^\/encyclopedia\/?/, '').split('/').filter(Boolean);
  const r = { section: null, sub: null, item: null, path: '/encyclopedia' };
  if (!pathname.startsWith('/encyclopedia') || !ALL.includes(parts[0])) return r;
  r.section = parts[0]; r.path += `/${parts[0]}`;
  const sub = TREE[r.section]?.subs.find((s) => s.key === parts[1]);
  if (!sub) return r;
  r.sub = sub; r.path += `/${sub.key}`;
  const item = sub.items.find((i) => i.key === parts[2]);
  if (!item) return r;
  r.item = item; r.path += `/${item.key}`;
  return r;
}

/**
 * Первое предложение текста — короткое описание в строке списка. Если текст начинается
 * с названия («Гранитные горы: твёрдая…»), название рядом уже есть, и оно отбрасывается.
 */
export function firstSentence(s, title = '') {
  if (title && s.startsWith(`${title}:`)) {
    const rest = s.slice(title.length + 1).trimStart();
    s = rest.charAt(0).toLocaleUpperCase() + rest.slice(1);
  }
  const m = /^.*?[.!?](?=\s|$)/s.exec(s);
  return m ? m[0] : s;
}

const STRINGS = {
  en: {
    'enc.geology.intro': 'The type of land decides what can be built, grown and mined on each cell. Here are all the kinds of land on the continent: plains, mountains, water and shores.',
    'enc.buildings.intro': 'Buildings stand on the cells of a domain. The first of them, the square, appears together with the settlement.', 'enc.sub.public': 'Public buildings',
    'bld.square': 'Square', 'bld.square.text': 'An open paved place in the centre of a settlement, where people gather. The square appears on the chosen cell when the settlement is founded, and the domain grows around it.',
    'enc.resources.intro': 'Resources are what people take from the land: stone, ore and more.',
    'enc.sub.plains': 'Plains and steppes', 'enc.sub.mountains': 'Mountains and rocks', 'enc.sub.water': 'Water', 'enc.sub.shores': 'Shores and wetlands', 'enc.sub.ores': 'Ores', 'enc.sub.trees': 'Trees',
    'enc.noPicture': 'No picture yet',
  },
  uk: {
    'enc.geology.intro': 'Тип місцевості визначає, що можна будувати, вирощувати й добувати на кожній клітинці. Тут зібрано всі види місцевості материка: рівнини, гори, воду й береги.',
    'enc.buildings.intro': 'Споруди стоять на клітинках домену. Перша з них, площа, з’являється разом із поселенням.', 'enc.sub.public': 'Громадські споруди',
    'bld.square': 'Площа', 'bld.square.text': 'Відкрите мощене місце в центрі поселення, де збираються люди. Площа з’являється на обраній клітинці під час заснування поселення, і домен росте навколо неї.',
    'enc.resources.intro': 'Ресурси — це те, що люди беруть від землі: камінь, руду та інше.',
    'enc.sub.plains': 'Рівнини й степи', 'enc.sub.mountains': 'Гори й скелі', 'enc.sub.water': 'Вода', 'enc.sub.shores': 'Береги й болота', 'enc.sub.ores': 'Руди', 'enc.sub.trees': 'Дерева',
    'enc.noPicture': 'Зображення поки немає',
  },
  ru: {
    'enc.geology.intro': 'Тип местности определяет, что можно строить, выращивать и добывать на каждой клетке. Здесь собраны все виды местности материка: равнины, горы, вода и берега.',
    'enc.buildings.intro': 'Постройки стоят на клетках домена. Первая из них, площадь, появляется вместе с поселением.', 'enc.sub.public': 'Общественные постройки',
    'bld.square': 'Площадь', 'bld.square.text': 'Открытое мощёное место в центре поселения, где собираются люди. Площадь появляется на выбранной клетке при основании поселения, и домен растёт вокруг неё.',
    'enc.resources.intro': 'Ресурсы — это то, что люди берут у земли: камень, руду и другое.',
    'enc.sub.plains': 'Равнины и степи', 'enc.sub.mountains': 'Горы и скалы', 'enc.sub.water': 'Вода', 'enc.sub.shores': 'Берега и болота', 'enc.sub.ores': 'Руды', 'enc.sub.trees': 'Деревья',
    'enc.noPicture': 'Изображения пока нет',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
