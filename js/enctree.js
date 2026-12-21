// Энциклопедия: дерево «раздел → подразделы → предметы».
// Предметы берутся из того, что уже есть в игре: типы местности с их описаниями (i18n: terrain.*, text.*)
// и статьи о рудах (js/encarticles.js). Вступления разделов и названия подразделов — enc.<раздел>.intro,
// enc.sub.<подраздел> (черновик, ждёт одобрения автора). Модуль без DOM (тесты в node).
import { DICT } from './i18n.js';
import { ALL } from './encsections.js';
import { ORES } from './encarticles.js';
import { fieldPhotoUrl } from './fieldart.js';

// цвет квадрата, где своей картинки нет (как на мини-карте клетки)
const SWATCH = { coast: '#d8c690', bank: '#a3ad78', river: '#4f8fb0', ore: '#5b5244' };

const terrain = (k) => {
  const photo = fieldPhotoUrl(k);
  return { key: k, title: `terrain.${k}`, text: `text.${k}`,
    img: photo, thumb: photo && photo.replace('/field-photos/', '/field-photos/thumb/'), swatch: SWATCH[k] || '#5b5244' };
};
const ore = (k) => ({ key: k, title: `ore.${k}`, text: `ore.${k}.text`, img: null, thumb: null, swatch: SWATCH.ore });

/** Раздел -> { intro: ключ вступления, subs: [{ key, items }] }. Разделов без записи пока нет содержимого. */
export const TREE = {
  geology: { intro: 'enc.geology.intro', subs: [
    { key: 'plains', items: ['plain', 'meadow', 'steppe', 'sand'].map(terrain) },
    { key: 'mountains', items: ['rock', 'granite', 'basalt', 'limestone', 'sandstone', 'marble'].map(terrain) },
    { key: 'water', items: ['sea', 'lake', 'river'].map(terrain) },
    { key: 'shores', items: ['coast', 'bank', 'marsh', 'drybed'].map(terrain) },
  ] },
  resources: { intro: 'enc.resources.intro', subs: [
    { key: 'ores', items: ORES.map(ore) },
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
    'enc.resources.intro': 'Resources are what people take from the land: stone, ore and more. Ores lie hidden in the rock: a cell shows its ore only once it is part of a domain, so look for the signs described here.',
    'enc.sub.plains': 'Plains and steppes', 'enc.sub.mountains': 'Mountains and rocks', 'enc.sub.water': 'Water', 'enc.sub.shores': 'Shores and wetlands', 'enc.sub.ores': 'Ores',
    'enc.noPicture': 'No picture yet',
  },
  uk: {
    'enc.geology.intro': 'Тип місцевості визначає, що можна будувати, вирощувати й добувати на кожній клітинці. Тут зібрано всі види місцевості материка: рівнини, гори, воду й береги.',
    'enc.resources.intro': 'Ресурси — це те, що люди беруть від землі: камінь, руду та інше. Руди сховані в породі: клітинка показує свою руду, лише коли входить до домену, тож шукайте ознаки, описані тут.',
    'enc.sub.plains': 'Рівнини й степи', 'enc.sub.mountains': 'Гори й скелі', 'enc.sub.water': 'Вода', 'enc.sub.shores': 'Береги й болота', 'enc.sub.ores': 'Руди',
    'enc.noPicture': 'Зображення поки немає',
  },
  ru: {
    'enc.geology.intro': 'Тип местности определяет, что можно строить, выращивать и добывать на каждой клетке. Здесь собраны все виды местности материка: равнины, горы, вода и берега.',
    'enc.resources.intro': 'Ресурсы — это то, что люди берут у земли: камень, руду и другое. Руды спрятаны в породе: клетка показывает свою руду, только когда входит в домен, поэтому ищите приметы, описанные здесь.',
    'enc.sub.plains': 'Равнины и степи', 'enc.sub.mountains': 'Горы и скалы', 'enc.sub.water': 'Вода', 'enc.sub.shores': 'Берега и болота', 'enc.sub.ores': 'Руды',
    'enc.noPicture': 'Изображения пока нет',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
