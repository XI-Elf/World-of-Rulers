// Энциклопедия: дерево «раздел → подразделы → предметы».
// Предметы берутся из того, что есть в игре: действия (act.*), типы местности с их описаниями (i18n: terrain.*, text.*)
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
  actions: { intro: 'enc.actions.intro', subs: [
    { key: 'travel', items: ['move', 'voyage', 'intrusion', 'access', 'passage'].map((k) => ({ key: k, title: `act.${k}`, text: `act.${k}.text`, img: null, thumb: null, swatch: k === 'intrusion' ? '#7d3f3a' : '#3f5f86' })) },
  ] },
  buildings: { intro: 'enc.buildings.intro', subs: [
    { key: 'public', items: [{ key: 'square', title: 'bld.square', text: 'bld.square.text', img: null, thumb: null, swatch: '#a39a8a' },
      { key: 'market', title: 'bld.market', text: 'bld.market.text', img: null, thumb: null, swatch: '#b5402f' }] },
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
  if (!item) {
    // статья справочника (js/encdata.js): есть ли она, видно только после загрузки списка
    if (sub.data && /^[a-z0-9-]+$/.test(parts[2] || '')) { r.slug = parts[2]; r.path += `/${parts[2]}`; }
    return r;
  }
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
    'enc.actions.intro': 'Actions are what your characters can do on the map. The first group is moving from cell to cell.', 'enc.sub.travel': 'Moving',
    'act.move': 'Movement', 'act.move.text': 'Characters walk over land from one cell to another, however long the way is. An even cell takes 3 seconds; mountains, marsh and dry riverbeds take twice as long, fording a river or a lake four times. On the way a character is not on the map: only their own player sees the road. If the movement is cancelled, the character stays on the last cell of land they have reached.',
    'act.voyage': 'Sea voyage', 'act.voyage.text': 'Carrying characters by sea from a pier to another pier or to a landing place on the coast. The length of the voyage is not limited, the price depends on the distance and the load, and a landing cannot be cancelled. Not in the game yet: piers are needed first.',
    'act.intrusion': 'Intrusion', 'act.intrusion.text': 'Entering a hostile building by force. The time depends on how well the building is protected and on the Intrusion skill. An intrusion always counts as an attack. Not in the game yet: buildings one can enter are needed first.',
    'act.access': 'Access request', 'act.access.text': 'Asking the owner to be let into a building with restricted access. As soon as the owner agrees, the movement begins by itself. Not in the game yet: buildings with restricted access are needed first.',
    'act.passage': 'Right of passage', 'act.passage.text': 'Troops in a domain let their allies through at once, while strangers have to wait on arrival before they move on or attack. While nobody guards a domain, everyone passes freely. Not in the game yet: troops and fortifications are needed first.',
    'enc.geology.intro': 'The type of land decides what can be built, grown and mined on each cell. Here are all the kinds of land on the continent: plains, mountains, water and shores.',
    'enc.buildings.intro': 'Buildings stand on the cells of a domain. The first of them, the square, appears together with the settlement.', 'enc.sub.public': 'Public buildings',
    'bld.market': 'Market square', 'bld.market.text': 'The square in the centre of a settlement, rebuilt for trade. While there is none, no orders can be placed on the market of the settlement; carts and the travelling merchant do without it. The lord rebuilds the square in person, standing on it.',
    'bld.square': 'Square', 'bld.square.text': 'An open paved place in the centre of a settlement, where people gather. The square appears on the chosen cell when the settlement is founded, and the domain grows around it.',
    'enc.resources.intro': 'Resources are what people take from the land: stone, ore and more.',
    'enc.sub.plains': 'Plains and steppes', 'enc.sub.mountains': 'Mountains and rocks', 'enc.sub.water': 'Water', 'enc.sub.shores': 'Shores and wetlands', 'enc.sub.ores': 'Ores', 'enc.sub.trees': 'Trees',
    'enc.noPicture': 'No picture yet',
  },
  uk: {
    'enc.actions.intro': 'Дії — це те, що ваші персонажі можуть робити на карті. Перша група — переміщення між клітинками.', 'enc.sub.travel': 'Переміщення',
    'act.move': 'Рух', 'act.move.text': 'Персонажі йдуть сушею від клітинки до клітинки, хоч би якою довгою була дорога. Рівна клітинка займає 3 секунди; гори, болото й сухе русло — удвічі довше, брід через річку чи озеро — вчетверо. У дорозі персонажа немає на карті: шлях бачить лише його гравець. Якщо рух скасувати, персонаж залишиться на останній пройденій клітинці суші.',
    'act.voyage': 'Морська подорож', 'act.voyage.text': 'Перевезення персонажів морем від причалу до іншого причалу або до місця висадки на узбережжі. Тривалість подорожі не обмежена, ціна залежить від відстані й вантажу, а висадку не можна скасувати. У грі цього ще немає: спершу потрібні причали.',
    'act.intrusion': 'Вторгнення', 'act.intrusion.text': 'Вхід до ворожої споруди силою. Час залежить від того, наскільки споруда захищена, і від навички вторгнення. Вторгнення завжди вважається нападом. У грі цього ще немає: спершу потрібні споруди, до яких можна ввійти.',
    'act.access': 'Запит доступу', 'act.access.text': 'Прохання до власника впустити до споруди з обмеженим доступом. Щойно власник погодиться, рух почнеться сам. У грі цього ще немає: спершу потрібні споруди з обмеженим доступом.',
    'act.passage': 'Право проходу', 'act.passage.text': 'Військо в домені одразу пропускає союзників, а чужі мають чекати після прибуття, перш ніж іти далі чи нападати. Поки домен ніхто не охороняє, усі проходять вільно. У грі цього ще немає: спершу потрібні війська й укріплення.',
    'enc.geology.intro': 'Тип місцевості визначає, що можна будувати, вирощувати й добувати на кожній клітинці. Тут зібрано всі види місцевості материка: рівнини, гори, воду й береги.',
    'enc.buildings.intro': 'Споруди стоять на клітинках домену. Перша з них, площа, з’являється разом із поселенням.', 'enc.sub.public': 'Громадські споруди',
    'bld.market': 'Ринкова площа', 'bld.market.text': 'Площа в центрі поселення, перебудована для торгівлі. Поки її немає, на ринку поселення не приймають заявок; вози й мандрівний купець обходяться без неї. Лорд перебудовує площу особисто, стоячи на ній.',
    'bld.square': 'Площа', 'bld.square.text': 'Відкрите мощене місце в центрі поселення, де збираються люди. Площа з’являється на обраній клітинці під час заснування поселення, і домен росте навколо неї.',
    'enc.resources.intro': 'Ресурси — це те, що люди беруть від землі: камінь, руду та інше.',
    'enc.sub.plains': 'Рівнини й степи', 'enc.sub.mountains': 'Гори й скелі', 'enc.sub.water': 'Вода', 'enc.sub.shores': 'Береги й болота', 'enc.sub.ores': 'Руди', 'enc.sub.trees': 'Дерева',
    'enc.noPicture': 'Зображення поки немає',
  },
  ru: {
    'enc.actions.intro': 'Действия — это то, что ваши персонажи могут делать на карте. Первая группа — перемещение между клетками.', 'enc.sub.travel': 'Перемещение',
    'act.move': 'Движение', 'act.move.text': 'Персонажи идут по суше от клетки к клетке, какой бы длинной ни была дорога. Ровная клетка занимает 3 секунды; горы, болото и сухое русло — вдвое дольше, брод через реку или озеро — вчетверо. В пути персонажа нет на карте: дорогу видит только его игрок. Если движение отменить, персонаж останется на последней пройденной клетке суши.',
    'act.voyage': 'Морской вояж', 'act.voyage.text': 'Перевозка персонажей морем от причала к другому причалу или к месту высадки на побережье. Длительность вояжа не ограничена, цена зависит от расстояния и груза, а высадку нельзя отменить. В игре этого ещё нет: сначала нужны причалы.',
    'act.intrusion': 'Вторжение', 'act.intrusion.text': 'Вход во враждебную постройку силой. Время зависит от того, насколько постройка защищена, и от навыка вторжения. Вторжение всегда считается нападением. В игре этого ещё нет: сначала нужны постройки, в которые можно войти.',
    'act.access': 'Запрос доступа', 'act.access.text': 'Просьба к владельцу впустить в постройку с ограниченным доступом. Как только владелец согласится, движение начнётся само. В игре этого ещё нет: сначала нужны постройки с ограниченным доступом.',
    'act.passage': 'Право прохода', 'act.passage.text': 'Войско в домене сразу пропускает союзников, а чужие должны ждать после прибытия, прежде чем идти дальше или нападать. Пока домен никто не охраняет, все проходят свободно. В игре этого ещё нет: сначала нужны войска и укрепления.',
    'enc.geology.intro': 'Тип местности определяет, что можно строить, выращивать и добывать на каждой клетке. Здесь собраны все виды местности материка: равнины, горы, вода и берега.',
    'enc.buildings.intro': 'Постройки стоят на клетках домена. Первая из них, площадь, появляется вместе с поселением.', 'enc.sub.public': 'Общественные постройки',
    'bld.market': 'Рыночная площадь', 'bld.market.text': 'Площадь в центре поселения, перестроенная для торговли. Пока её нет, на рынке поселения не принимают заявок; повозки и странствующий купец обходятся без неё. Лорд перестраивает площадь лично, стоя на ней.',
    'bld.square': 'Площадь', 'bld.square.text': 'Открытое мощёное место в центре поселения, где собираются люди. Площадь появляется на выбранной клетке при основании поселения, и домен растёт вокруг неё.',
    'enc.resources.intro': 'Ресурсы — это то, что люди берут у земли: камень, руду и другое.',
    'enc.sub.plains': 'Равнины и степи', 'enc.sub.mountains': 'Горы и скалы', 'enc.sub.water': 'Вода', 'enc.sub.shores': 'Берега и болота', 'enc.sub.ores': 'Руды', 'enc.sub.trees': 'Деревья',
    'enc.noPicture': 'Изображения пока нет',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
