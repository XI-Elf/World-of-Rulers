// Статьи справочника автора (Encyclopedia-50, tools/enc50/build.py) в энциклопедии.
// Списки разделов (enc/<язык>/<раздел>.json) и сами статьи (enc/<язык>/a/<адрес>.json) грузятся
// только когда их открывают — на старте страницы ничего лишнего не скачивается.
// Подразделы со статьями справочника помечены data: true и добавляются в дерево js/enctree.js при импорте.
import { DICT, getLang, locale } from './i18n.js';
import { TREE } from './enctree.js';
import { rankOf } from './encorder.js';
import './enc50strings.js';
import { loadRules, sortKey } from './holidays.js';

/** Раздел -> подразделы справочника (key; existing — подраздел уже есть в дереве, к нему добавляются статьи). */
export const DATA_SUBS = {
  organizations: ['power', 'secular', 'regular', 'societies'],
  units: ['troops', 'siege', 'outlaws', 'court', 'clergy', 'service', 'farming', 'building', 'crafts', 'animals',
    'pos_power', 'pos_secular', 'pos_regular', 'pos_societies'],
  buildings: ['public', 'residences', 'urban', 'religious', 'forts', 'workshops', 'farms', 'mines', 'storage', 'ships', 'wonders'],
  items: ['weapons', 'armour', 'ammo', 'tools', 'provisions', 'clothing', 'household', 'culture', 'transport', 'textiles', 'relics'],
  resources: ['ores', 'trees', 'wood', 'crops', 'animals', 'stone', 'metals', 'gems', 'fibres', 'wares'],
  geology: ['terrain'],
  skills: ['attributes', 'skills'],
  actions: ['travel', 'politics', 'war', 'ceremonies', 'performances', 'work'],
  almanac: ['holidays', 'notation'],
};

for (const [sec, subs] of Object.entries(DATA_SUBS)) {
  const node = TREE[sec] || (TREE[sec] = { intro: `enc.${sec}.intro`, subs: [] });
  for (const key of subs) {
    const have = node.subs.find((s) => s.key === key);
    if (have) have.data = true;
    else node.subs.push({ key, items: [], data: true });
  }
}

const SWATCH = { organizations: '#5b4a6b', units: '#6b4f3a', buildings: '#7a6a55', items: '#6b5d45', resources: '#5b5244',
  geology: '#5f6b4a', skills: '#3f5f86', actions: '#3f5f86', almanac: '#7d5f3a' };

/** Картинки автора к статьям справочника (tools/enc50/images.py): значок 96×96 и полное фото, по коду статьи. */
export const iconUrl = (code) => `/enc-img/icon/${code}.webp`;
export const photoUrl = (code, ext = 'webp') => `/enc-img/photo/${code}.${ext === 1 ? 'webp' : ext}`; // файлы автора как есть
const picsOf = (x) => (x?.c ? { thumb: iconUrl(x.c), img: x.p ? photoUrl(x.c, x.p) : null, icon: iconUrl(x.c) } : { thumb: null, img: null, icon: null });

const cache = new Map(); // `${lang}/${file}` -> Promise
function get(file, lang = getLang()) {
  const k = `${lang}/${file}`;
  if (!cache.has(k)) {
    cache.set(k, fetch(`/enc/${k}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((v) => { if (v === null) cache.delete(k); return v; }));
  }
  return cache.get(k);
}

/** Список статей раздела: [{ key, sub, title, short, swatch }] по подразделам, внутри — по алфавиту текущего языка, организации — по рангу; [] — если нет. */
export async function listOf(sec, lang = getLang()) {
  if (!DATA_SUBS[sec]) return [];
  const raw = await get(sec, lang);
  if (!raw) return [];
  // праздники альманаха — по календарю (js/holidays.js, data/holidays.json)
  const rules = sec === 'almanac' ? await loadRules() : {};
  if (!raw.sorted) {
    const coll = new Intl.Collator(locale());
    const keep = new Map(raw.map((x, i) => [x, i]));
    // условные обозначения и характеристики — в порядке справочника, организации — от простой к высокой (js/encorder.js), остальное — по алфавиту
    const subs = DATA_SUBS[sec];
    raw.sort((a, b) => {
      if (a.s !== b.s) return subs.indexOf(a.s) - subs.indexOf(b.s);
      if (['notation', 'attributes'].includes(a.s)) return keep.get(a) - keep.get(b);
      if (a.s === 'holidays') return (sortKey(rules[a.k]) - sortKey(rules[b.k])) || coll.compare(a.t, b.t);
      const ra = rankOf(a.s, a.k), rb = rankOf(b.s, b.k);
      return ra === rb ? coll.compare(a.t, b.t) : ra - rb;
    });
    raw.sorted = true;
  }
  return raw.map((x) => ({ key: x.k, sub: x.s, title: x.t, short: x.d, swatch: SWATCH[sec], data: true, rule: rules[x.k] || null, ...picsOf(x) }));
}

/** Статьи справочника в подразделе. */
export async function dataItems(sec, subKey, lang = getLang()) {
  return (await listOf(sec, lang)).filter((x) => x.sub === subKey);
}

/** Картинки автора к уже написанным статьям: 'раздел/подраздел/ключ' -> { thumb, img, icon } (enc/written.json). */
let written = null;
export async function writtenPics() {
  written ??= fetch('/enc/written.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    .then((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, picsOf(v)])));
  return written;
}

/** Статья справочника: { title, html, img, icon } или null (img — полное фото, icon — значок; пока фото нет, только значок). */
export async function article(slug, lang = getLang()) {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const a = await get(`a/${slug}`, lang);
  return a && { title: a.t, html: a.h, ...picsOf(a) };
}

/** Данные справочника к уже написанной статье (раздел/подраздел/ключ): { html, img, icon } или null. */
export async function extraFor(sec, sub, key, lang = getLang()) {
  const a = await get(`a/${sec}~${sub}~${key}`, lang);
  return a ? { html: a.h, ...picsOf(a) } : null;
}

/** Вступление раздела навыков берётся из справочника (meta.json) и кладётся в словарь. */
export async function loadMeta(lang = getLang()) {
  const m = await get('meta', lang);
  if (m?.skillsIntro) DICT[lang]['enc.skills.intro'] = m.skillsIntro;
}

/** Для поиска: все загруженные списки текущего языка; load() догружает остальные, готовность — onReady. */
export function loadedLists(lang = getLang()) {
  const out = [];
  for (const sec of Object.keys(DATA_SUBS)) {
    const v = cached[`${lang}/${sec}`];
    if (v) for (const x of v) out.push({ sec, ...x });
  }
  return out;
}
const cached = {};
export async function loadAll(lang = getLang()) {
  await Promise.all(Object.keys(DATA_SUBS).map(async (sec) => { cached[`${lang}/${sec}`] = await get(sec, lang) || []; }));
}
