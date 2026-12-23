// Подписи лорда как юнита (EN, UK, RU): меню в верхней полосе, страницы /lord и /lord/unit, переходы, аккаунт.
// march.err.* — коды функции march и поиска дороги.
import { DICT, t } from './i18n.js';
import { accountError } from './accountstrings.js';

/** Места экипировки и навыки по порядку (образец автора игры, 23.12.2026); предметов и роста навыков пока нет. */
export const SLOTS = ['weapon', 'armour', 'horse', 'saddle', 'spurs', 'stirrups', 'pistols', 'bullets', 'powder', 'music'];
export const SKILLS = ['literacy', 'speech', 'command', 'music', 'ceremony', 'furnishing', 'teaching', 'detection', 'haulage', 'robbery', 'melee',
  'machining', 'hospitality', 'glazing', 'fruit', 'ranged', 'ploughing', 'sawing', 'sowing', 'stoking', 'dismantling', 'churning', 'planting'];
/** Вкладки управления юнитом: ключ (он же в адресе после #) и значок. */
export const UNIT_TABS = [['equipment', '⚒️'], ['skills', '🎓'], ['auto', '⚙️'], ['happiness', '🙂'], ['cargo', '🛒']];
export const unitTab = (hash) => UNIT_TABS.find(([k]) => `#${k}` === hash)?.[0] ?? UNIT_TABS[0][0];

const names = (prefix, keys, values) => Object.fromEntries(keys.map((k, i) => [`${prefix}.${k}`, values[i]]));

const STRINGS = {
  en: {
    'um.title': 'Your lord', 'um.open': 'Menu: {name}', 'um.out': 'Sign out',
    'unit.house': 'House {house}', 'unit.manage': 'Unit management', 'unit.lord': 'Lord', 'unit.lady': 'Lady', 'unit.find': 'Find and select', 'unit.find1': 'Lord {name}',
    'unit.select': 'Select', 'unit.unselect': 'Deselect', 'unit.loading': 'Loading…', 'unit.error': 'The lord could not be loaded. Check the internet and reload the page.', 'unit.none': 'You have no lord yet.',
    'unit.born.m': 'Born {date}', 'unit.born.f': 'Born {date}', 'unit.where': 'Place', 'unit.speed': 'Walks 5 km/h: {s} seconds a cell. Mountains, marsh and dry riverbeds take twice as long, rivers and lakes four times.',
    'unit.lands': 'Settlements', 'unit.noLands': 'No settlements yet. Found one on the page of any suitable cell.', 'unit.noLands.other': 'No settlements yet.', 'unit.gone': 'There is no such lord.', 'unit.log': 'Chronicle',
    'unit.log.born.m': '{name} was born.', 'unit.log.born.f': '{name} was born.', 'unit.log.found.m': '{name} founded {place}.', 'unit.log.found.f': '{name} founded {place}.',
    'unit.about': 'Your lord is a unit: select them on the map or on a cell page and send them to another cell. They walk in real time, even while you are away.',
    'unit.tabs': 'Unit sections', 'unit.t.equipment': 'Equipment', 'unit.t.skills': 'Skills', 'unit.t.auto': 'Automatic actions', 'unit.t.happiness': 'Happiness', 'unit.t.cargo': 'Cargo',
    'unit.empty': 'empty', 'unit.equipment.note': 'There are no items in the game yet, so there is nothing to equip.', 'unit.skills.note': 'Skills do not grow yet: the game has no work that trains them.',
    'unit.auto.retreat': 'Retreat', 'unit.auto.retreat.d': 'Goes to the centre of their settlement when losing a fight.', 'unit.auto.off': 'off', 'unit.auto.note': 'It can be turned on when fights appear in the game.',
    'unit.happy.base': 'Base happiness', 'unit.happy.weather': 'Weather: {name}, {temp} °C', 'unit.happy.sum': 'Happiness', 'unit.happy.note': 'A preliminary count: for now only the weather on the lord’s cell matters.', 'unit.happy.noPlace': 'The lord is not on the map yet, so there is no weather to count.',
    'unit.cargo.none': 'This unit carries nothing.',
    'march.choose': 'Tap the cell where the lord will appear.', 'march.pick': 'On {at}. Tap a cell to go there.', 'march.stands': 'Stands on {at}.', 'march.walking': 'Walking to {to}, {time} left.', 'march.noPlace': 'Not on the map yet.',
    'march.plan': 'To {to}: {n} {cells}, {time}.', 'march.cost': 'The way here: {n} {cells}, {time}.', 'march.appearAt': 'Appear on {at}? This can be done once.', 'march.first': 'The lord is not on the map yet. They can appear on this cell; this can be done once.',
    'march.go': 'Go', 'march.goHere': 'Go here', 'march.appear': 'Appear here', 'march.cancel': 'Cancel', 'march.stop': 'Stop', 'march.here': 'The lord is on this cell. Open another cell to go there.', 'march.search': 'Looking for a way…',
    'march.err.water': 'One cannot stop on water: choose a cell on land.', 'march.err.sea': 'The way crosses the sea.', 'march.err.no_way': 'This cell cannot be reached by land.', 'march.err.far': 'Too far for one march: at most 2000 cells.',
    'march.err.here': 'The lord is already here.', 'march.err.moved': 'The lord has walked on. Try again.', 'march.err.placed': 'The lord is already on the map.', 'march.err.no_place': 'The lord is not on the map yet.', 'march.err.no_lord': 'You have no lord yet.', 'march.err.offline': 'The way could not be found: no connection.',
    'time.h': '{n} h', 'time.m': '{n} min', 'time.soon': 'less than a minute',
    'acct.h': 'Account settings', 'acct.email': 'Email', 'acct.lang': 'Language', 'acct.pass': 'Change password', 'acct.new': 'New password', 'acct.again': 'Repeat the new password',
    ...names('slot', SLOTS, ['Swords', 'Doublet, brigandine or mail', 'Riding horse', 'Saddle', 'Spurs', 'Stirrups', 'Pistols', 'Bullets', 'Gunpowder', 'Musical instrument']),
    ...names('skill', SKILLS, ['Literacy', 'Public speaking', 'Management', 'Music', 'Ceremony', 'Furnishing', 'Teaching', 'Detection', 'Haulage', 'Robbery', 'Close combat', 'Machining', 'Hospitality', 'Glazing', 'Fruit picking', 'Ranged combat', 'Ploughing', 'Sawing', 'Sowing', 'Stoking', 'Dismantling', 'Butter churning', 'Planting']),
  },
  uk: {
    'um.title': 'Твій лорд', 'um.open': 'Меню: {name}', 'um.out': 'Вийти',
    'unit.house': 'Дім {house}', 'unit.manage': 'Керування юнітом', 'unit.lord': 'Лорд', 'unit.lady': 'Леді', 'unit.find': 'Знайти й вибрати', 'unit.find1': 'Лорд {name}',
    'unit.select': 'Вибрати', 'unit.unselect': 'Зняти вибір', 'unit.loading': 'Завантаження…', 'unit.error': 'Не вдалося завантажити лорда. Перевір інтернет і онови сторінку.', 'unit.none': 'У тебе ще немає лорда.',
    'unit.born.m': 'Народився {date}', 'unit.born.f': 'Народилася {date}', 'unit.where': 'Місце', 'unit.speed': 'Іде пішки 5 км/год: {s} секунди на клітинку. Гори, болото й сухе русло — удвічі довше, річки та озера — вчетверо.',
    'unit.lands': 'Поселення', 'unit.noLands': 'Поселень ще немає. Заснуй перше на сторінці будь-якої придатної клітинки.', 'unit.noLands.other': 'Поселень ще немає.', 'unit.gone': 'Такого лорда немає.', 'unit.log': 'Літопис',
    'unit.log.born.m': '{name} народився.', 'unit.log.born.f': '{name} народилася.', 'unit.log.found.m': '{name} заснував {place}.', 'unit.log.found.f': '{name} заснувала {place}.',
    'unit.about': 'Твій лорд — це юніт: вибери його на мапі або на сторінці клітинки й відправ в іншу клітинку. Він іде в реальному часі, навіть коли тебе немає в грі.',
    'unit.tabs': 'Розділи юніта', 'unit.t.equipment': 'Спорядження', 'unit.t.skills': 'Навички', 'unit.t.auto': 'Автоматичні дії', 'unit.t.happiness': 'Щастя', 'unit.t.cargo': 'Вантаж',
    'unit.empty': 'порожньо', 'unit.equipment.note': 'Предметів у грі ще немає, тож споряджати поки нічим.', 'unit.skills.note': 'Навички поки не зростають: у грі ще немає занять, які їх розвивають.',
    'unit.auto.retreat': 'Відступ', 'unit.auto.retreat.d': 'Іде в центр свого поселення, якщо програє бій.', 'unit.auto.off': 'вимкнено', 'unit.auto.note': 'Увімкнути можна буде, коли в грі з’являться бої.',
    'unit.happy.base': 'Початкове щастя', 'unit.happy.weather': 'Погода: {name}, {temp} °C', 'unit.happy.sum': 'Щастя', 'unit.happy.note': 'Розрахунок попередній: поки впливає лише погода на клітинці лорда.', 'unit.happy.noPlace': 'Лорда ще немає на мапі, тож погоду не враховано.',
    'unit.cargo.none': 'Цей юніт нічого не несе.',
    'march.choose': 'Торкнися клітинки, де з’явиться лорд.', 'march.pick': 'На {at}. Торкнися клітинки, щоб іти туди.', 'march.stands': 'Стоїть на {at}.', 'march.walking': 'Іде до {to}, залишилося {time}.', 'march.noPlace': 'Ще не на мапі.',
    'march.plan': 'До {to}: {n} {cells}, {time}.', 'march.cost': 'Дорога сюди: {n} {cells}, {time}.', 'march.appearAt': 'З’явитися на {at}? Це можна зробити один раз.', 'march.first': 'Лорда ще немає на мапі. Він може з’явитися на цій клітинці; це можна зробити один раз.',
    'march.go': 'Іти', 'march.goHere': 'Іти сюди', 'march.appear': 'З’явитися тут', 'march.cancel': 'Скасувати', 'march.stop': 'Зупинитися', 'march.here': 'Лорд на цій клітинці. Відкрий іншу клітинку, щоб іти туди.', 'march.search': 'Шукаємо дорогу…',
    'march.err.water': 'На воді не зупиняються: вибери клітинку на суші.', 'march.err.sea': 'Дорога йде через море.', 'march.err.no_way': 'Сушею до цієї клітинки не дійти.', 'march.err.far': 'Задалеко для одного переходу: не більше 2000 клітинок.',
    'march.err.here': 'Лорд уже тут.', 'march.err.moved': 'Лорд уже пішов далі. Спробуй ще раз.', 'march.err.placed': 'Лорд уже на мапі.', 'march.err.no_place': 'Лорда ще немає на мапі.', 'march.err.no_lord': 'У тебе ще немає лорда.', 'march.err.offline': 'Не вдалося знайти дорогу: немає зв’язку.',
    'time.h': '{n} год', 'time.m': '{n} хв', 'time.soon': 'менше хвилини',
    'acct.h': 'Налаштування акаунта', 'acct.email': 'Email', 'acct.lang': 'Мова', 'acct.pass': 'Змінити пароль', 'acct.new': 'Новий пароль', 'acct.again': 'Повтори новий пароль',
    ...names('slot', SLOTS, ['Мечі', 'Дублет, бригантина або кольчуга', 'Верховий кінь', 'Сідло', 'Остроги', 'Стремена', 'Пістолі', 'Кулі', 'Порох', 'Музичний інструмент']),
    ...names('skill', SKILLS, ['Грамота', 'Виступи', 'Управління', 'Музикування', 'Церемонія', 'Меблювання', 'Навчання', 'Виявлення', 'Перевезення', 'Грабіж', 'Ближній бій', 'Механічна обробка', 'Гостинність', 'Скління', 'Збирання фруктів', 'Дальній бій', 'Оранка', 'Розпилювання', 'Сівба', 'Паління печей', 'Розбирання', 'Збивання масла', 'Садіння']),
  },
  ru: {
    'um.title': 'Твой лорд', 'um.open': 'Меню: {name}', 'um.out': 'Выйти',
    'unit.house': 'Дом {house}', 'unit.manage': 'Управление юнитом', 'unit.lord': 'Лорд', 'unit.lady': 'Леди', 'unit.find': 'Найти и выбрать', 'unit.find1': 'Лорд {name}',
    'unit.select': 'Выбрать', 'unit.unselect': 'Снять выбор', 'unit.loading': 'Загрузка…', 'unit.error': 'Не удалось загрузить лорда. Проверь интернет и обнови страницу.', 'unit.none': 'У тебя ещё нет лорда.',
    'unit.born.m': 'Родился {date}', 'unit.born.f': 'Родилась {date}', 'unit.where': 'Место', 'unit.speed': 'Идёт пешком 5 км/ч: {s} секунды на клетку. Горы, болото и сухое русло — вдвое дольше, реки и озёра — вчетверо.',
    'unit.lands': 'Поселения', 'unit.noLands': 'Поселений ещё нет. Основать первое можно на странице любой подходящей клетки.', 'unit.noLands.other': 'Поселений ещё нет.', 'unit.gone': 'Такого лорда нет.', 'unit.log': 'Летопись',
    'unit.log.born.m': '{name} родился.', 'unit.log.born.f': '{name} родилась.', 'unit.log.found.m': '{name} основал {place}.', 'unit.log.found.f': '{name} основала {place}.',
    'unit.about': 'Твой лорд — это юнит: выбери его на карте или на странице клетки и отправь в другую клетку. Он идёт в реальном времени, даже когда тебя нет в игре.',
    'unit.tabs': 'Разделы юнита', 'unit.t.equipment': 'Экипировка', 'unit.t.skills': 'Навыки', 'unit.t.auto': 'Автоматические действия', 'unit.t.happiness': 'Счастье', 'unit.t.cargo': 'Груз',
    'unit.empty': 'пусто', 'unit.equipment.note': 'Предметов в игре ещё нет, поэтому экипировать пока нечем.', 'unit.skills.note': 'Навыки пока не растут: в игре ещё нет занятий, которые их развивают.',
    'unit.auto.retreat': 'Отступление', 'unit.auto.retreat.d': 'Уходит в центр своего поселения, если проигрывает бой.', 'unit.auto.off': 'выключено', 'unit.auto.note': 'Включить можно будет, когда в игре появятся бои.',
    'unit.happy.base': 'Исходное счастье', 'unit.happy.weather': 'Погода: {name}, {temp} °C', 'unit.happy.sum': 'Счастье', 'unit.happy.note': 'Расчёт предварительный: пока влияет только погода на клетке лорда.', 'unit.happy.noPlace': 'Лорда ещё нет на карте, поэтому погода не учтена.',
    'unit.cargo.none': 'Этот юнит ничего не несёт.',
    'march.choose': 'Нажми на клетку, где появится лорд.', 'march.pick': 'На {at}. Нажми на клетку, чтобы идти туда.', 'march.stands': 'Стоит на {at}.', 'march.walking': 'Идёт в {to}, осталось {time}.', 'march.noPlace': 'Ещё не на карте.',
    'march.plan': 'До {to}: {n} {cells}, {time}.', 'march.cost': 'Дорога сюда: {n} {cells}, {time}.', 'march.appearAt': 'Появиться на {at}? Это можно сделать один раз.', 'march.first': 'Лорда ещё нет на карте. Он может появиться на этой клетке; это можно сделать один раз.',
    'march.go': 'Идти', 'march.goHere': 'Идти сюда', 'march.appear': 'Появиться здесь', 'march.cancel': 'Отмена', 'march.stop': 'Остановиться', 'march.here': 'Лорд на этой клетке. Открой другую клетку, чтобы идти туда.', 'march.search': 'Ищем дорогу…',
    'march.err.water': 'На воде не останавливаются: выбери клетку на суше.', 'march.err.sea': 'Дорога идёт через море.', 'march.err.no_way': 'По суше до этой клетки не дойти.', 'march.err.far': 'Слишком далеко для одного перехода: не больше 2000 клеток.',
    'march.err.here': 'Лорд уже здесь.', 'march.err.moved': 'Лорд уже ушёл дальше. Попробуй ещё раз.', 'march.err.placed': 'Лорд уже на карте.', 'march.err.no_place': 'Лорда ещё нет на карте.', 'march.err.no_lord': 'У тебя ещё нет лорда.', 'march.err.offline': 'Не удалось найти дорогу: нет связи.',
    'time.h': '{n} ч', 'time.m': '{n} мин', 'time.soon': 'меньше минуты',
    'acct.h': 'Настройки аккаунта', 'acct.email': 'Email', 'acct.lang': 'Язык', 'acct.pass': 'Сменить пароль', 'acct.new': 'Новый пароль', 'acct.again': 'Повтори новый пароль',
    ...names('slot', SLOTS, ['Мечи', 'Дублет, бригантина или кольчуга', 'Верховая лошадь', 'Седло', 'Шпоры', 'Стремена', 'Пистолеты', 'Пули', 'Порох', 'Музыкальный инструмент']),
    ...names('skill', SKILLS, ['Грамота', 'Выступления', 'Управление', 'Музицирование', 'Церемония', 'Меблировка', 'Обучение', 'Обнаружение', 'Перевозка', 'Грабёж', 'Ближний бой', 'Механическая обработка', 'Гостеприимство', 'Остекление', 'Сбор фруктов', 'Дальний бой', 'Вспашка', 'Распил', 'Посев', 'Топка', 'Демонтаж', 'Сбивание масла', 'Посадка']),
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

export const UNIT_STRINGS = STRINGS;
/** Текст ошибки перехода по коду; остальные коды — общие тексты аккаунта. */
export const marchError = (code) => (STRINGS.en[`march.err.${code}`] ? t(`march.err.${code}`) : accountError(code));
