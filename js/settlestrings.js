// Тексты поселений и доменов на трёх языках (EN, UK, RU). settle.err.* — коды функции settle.
import { DICT, t } from './i18n.js';

const STRINGS = {
  en: {
    'settle.twin.brother': 'Brother city: {name}, house {house}', 'settle.twin.frenemy': 'Frenemy city: {name}, house {house}',
    'settle.firstName': 'Your first domain will be named {name}, after your house.',
    'settle.away': 'To found a settlement here, move your lord {name} to this cell.', 'settle.err.away': 'Your lord must stand on this cell to found a settlement here.',
    'settle.home': 'My domains',
    'settle.h': 'Found a settlement', 'settle.p': 'This cell will be its centre forever. You get a domain of 0.4 square mile; its shape is random.',
    'settle.first': 'The first settlement is free.', 'settle.have': 'Your settlements: {n} of {limit}.',
    'settle.name': 'Settlement name', 'settle.btn': 'Found', 'settle.busy': 'Founding…', 'settle.next': 'Next settlement: from {time}',
    'settle.level.1': 'Hamlet', 'settle.level.2': 'Village', 'settle.level.3': 'Town', 'settle.level.4': 'City',
    'settle.lord': 'Lord: {name}, house {house}', 'settle.mine': 'your domain', 'settle.map': 'Domain of {name}', 'settle.contours': 'Contour interval, yin: {n}', 'settle.centre': 'Go to the centre',
    'settle.founded': 'Founded: {date}', 'settle.influence': 'Influence area: {r} yin around the centre.',
    'settle.offline': 'Domains could not be loaded. Check the internet and reload the page.',
    'settle.err.water': 'A settlement cannot be founded on water.', 'settle.err.rough': 'The centre cannot stand on mountains, in a marsh or in a dry riverbed.',
    'settle.err.near': 'Too close to another settlement: at least 48 yin between centres.', 'settle.near': 'Too close to {name}: {d} yin, at least 48 needed.',
    'settle.err.taken': 'This cell already belongs to a domain.', 'settle.err.limit': 'You already hold as many settlements as you may.',
    'settle.err.wait': 'A new settlement can be founded 24 hours after the previous one.', 'settle.err.no_lord': 'You have no lord yet.',
    'settle.err.no_room': 'There is not enough free land around this cell. Choose another one.', 'settle.err.busy': 'Someone is founding a settlement nearby. Try again.',
    'settle.err.bad_name': 'Name: 2 to 40 Latin letters (A–Z); only spaces and apostrophes between them.',
  },
  uk: {
    'settle.twin.brother': 'Місто-брат: {name}, дім {house}', 'settle.twin.frenemy': 'Заклятий друг: {name}, дім {house}',
    'settle.firstName': 'Ваш перший домен називатиметься {name}, за назвою вашого дому.',
    'settle.away': 'Щоб заснувати тут поселення, перемістіть сюди лорда: {name}.', 'settle.err.away': 'Щоб заснувати тут поселення, ваш лорд має стояти на цій клітинці.',
    'settle.home': 'Мої володіння',
    'settle.h': 'Заснувати поселення', 'settle.p': 'Ця клітинка назавжди стане його центром. Ви отримаєте домен у 0,4 квадратної милі, форма випадкова.',
    'settle.first': 'Перше поселення безкоштовне.', 'settle.have': 'Ваші поселення: {n} з {limit}.',
    'settle.name': 'Назва поселення', 'settle.btn': 'Заснувати', 'settle.busy': 'Засновуємо…', 'settle.next': 'Наступне поселення: з {time}',
    'settle.level.1': 'Хутір', 'settle.level.2': 'Село', 'settle.level.3': 'Містечко', 'settle.level.4': 'Місто',
    'settle.lord': 'Лорд: {name}, дім {house}', 'settle.mine': 'ваш домен', 'settle.map': 'Домен {name}', 'settle.contours': 'Переріз горизонталей, інів: {n}', 'settle.centre': 'До центру',
    'settle.founded': 'Засновано: {date}', 'settle.influence': 'Район впливу: {r} інів навколо центру.',
    'settle.offline': 'Не вдалося завантажити домени. Перевірте інтернет і оновіть сторінку.',
    'settle.err.water': 'На воді поселення не заснувати.', 'settle.err.rough': 'Центр не можна поставити на горах, у болоті чи в сухому руслі.',
    'settle.err.near': 'Надто близько до іншого поселення: між центрами щонайменше 48 інів.', 'settle.near': 'Надто близько до поселення {name}: {d} інів, треба щонайменше 48.',
    'settle.err.taken': 'Ця клітинка вже належить до домену.', 'settle.err.limit': 'У вас уже найбільша дозволена кількість поселень.',
    'settle.err.wait': 'Нове поселення можна заснувати через 24 години після попереднього.', 'settle.err.no_lord': 'У вас ще немає лорда.',
    'settle.err.no_room': 'Навколо цієї клітинки замало вільної суші. Оберіть іншу.', 'settle.err.busy': 'Поруч хтось саме засновує поселення. Спробуйте ще раз.',
    'settle.err.bad_name': 'Назва: від 2 до 40 латинських літер (A–Z); між ними лише пробіли й апострофи.',
  },
  ru: {
    'settle.twin.brother': 'Город-брат: {name}, дом {house}', 'settle.twin.frenemy': 'Заклятый друг: {name}, дом {house}',
    'settle.firstName': 'Ваш первый домен будет называться {name}, по имени вашего дома.',
    'settle.away': 'Чтобы основать здесь поселение, переместите сюда лорда: {name}.', 'settle.err.away': 'Чтобы основать здесь поселение, ваш лорд должен стоять на этой клетке.',
    'settle.home': 'Мои владения',
    'settle.h': 'Основать поселение', 'settle.p': 'Эта клетка навсегда станет его центром. Вы получите домен в 0,4 квадратной мили, форма случайная.',
    'settle.first': 'Первое поселение бесплатно.', 'settle.have': 'Ваши поселения: {n} из {limit}.',
    'settle.name': 'Название поселения', 'settle.btn': 'Основать', 'settle.busy': 'Основываем…', 'settle.next': 'Следующее поселение: с {time}',
    'settle.level.1': 'Хутор', 'settle.level.2': 'Деревня', 'settle.level.3': 'Городок', 'settle.level.4': 'Город',
    'settle.lord': 'Лорд: {name}, дом {house}', 'settle.mine': 'ваш домен', 'settle.map': 'Домен {name}', 'settle.contours': 'Сечение горизонталей, иней: {n}', 'settle.centre': 'К центру',
    'settle.founded': 'Основано: {date}', 'settle.influence': 'Район влияния: {r} иней вокруг центра.',
    'settle.offline': 'Не удалось загрузить домены. Проверьте интернет и обновите страницу.',
    'settle.err.water': 'На воде поселение не основать.', 'settle.err.rough': 'Центр нельзя поставить на горах, в болоте или в сухом русле.',
    'settle.err.near': 'Слишком близко к другому поселению: между центрами не меньше 48 иней.', 'settle.near': 'Слишком близко к поселению {name}: {d} иней, нужно не меньше 48.',
    'settle.err.taken': 'Эта клетка уже принадлежит домену.', 'settle.err.limit': 'У вас уже наибольшее дозволенное число поселений.',
    'settle.err.wait': 'Новое поселение можно основать через 24 часа после предыдущего.', 'settle.err.no_lord': 'У вас ещё нет лорда.',
    'settle.err.no_room': 'Вокруг этой клетки слишком мало свободной суши. Выберите другую.', 'settle.err.busy': 'Рядом кто-то как раз основывает поселение. Попробуйте ещё раз.',
    'settle.err.bad_name': 'Название: от 2 до 40 латинских букв (A–Z); между ними только пробелы и апострофы.',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

export const SETTLE_STRINGS = STRINGS;
export const hasSettleError = (code) => `settle.err.${code}` in STRINGS.en;
export const settleText = (code) => t(`settle.err.${code}`);
