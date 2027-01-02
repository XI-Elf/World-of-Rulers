// Подписи лорда как юнита (EN, UK, RU): меню в верхней полосе, страницы /lord и /lord/unit, аккаунт.
import { DICT } from './i18n.js';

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
    'um.pick': 'Select {name} for moving', 'um.rename': 'Change the name', 'um.name.label': 'New name (Latin letters)', 'um.name.save': 'Save', 'um.name.cancel': 'Cancel', 'um.name.fail': 'The name could not be saved. Please try again.',
    'um.town': 'Settlement {name}', 'um.town.rename': 'Rename the settlement', 'um.town.show': 'Show the settlement on the map',
    'unit.house': 'House {house}', 'unit.manage': 'Unit management', 'unit.lord': 'Lord', 'unit.lady': 'Lady', 'unit.find': 'Find and select', 'unit.find1': 'Lord {name}',
    'unit.loading': 'Loading…', 'unit.error': 'The lord could not be loaded. Check the internet and reload the page.', 'unit.none': 'You have no lord yet.',
    'unit.born.m': 'Born {date}', 'unit.born.f': 'Born {date}', 'unit.where': 'Place', 'unit.speed': 'Moves to a neighbouring cell in {s} seconds. Mountains, marsh and dry riverbeds take twice as long, rivers and lakes four times.',
    'unit.lands': 'Settlements', 'unit.noLands': 'No settlements yet. Found one on the page of any suitable cell.', 'unit.noLands.other': 'No settlements yet.', 'unit.gone': 'There is no such lord.', 'unit.log': 'Chronicle',
    'unit.log.born.m': '{name} was born.', 'unit.log.born.f': '{name} was born.', 'unit.log.found.m': '{name} founded {place}.', 'unit.log.found.f': '{name} founded {place}.',
    'unit.about': 'Your lord is a unit: select them on the map or on a cell page and send them to another cell. They walk in real time, even while you are away, and are not seen on the map on the way.',
    'unit.tabs': 'Unit sections', 'unit.t.equipment': 'Equipment', 'unit.t.skills': 'Skills', 'unit.t.auto': 'Automatic actions', 'unit.t.happiness': 'Happiness', 'unit.t.cargo': 'Cargo',
    'unit.empty': 'empty', 'unit.equipment.note': 'The other items are not in the game yet.', 'unit.skills.note': 'Skills do not grow yet.',
    'unit.auto.retreat': 'Retreat', 'unit.auto.retreat.d': 'Goes to the centre of their settlement when losing a fight.', 'unit.auto.off': 'off', 'unit.auto.note': 'It can be turned on when fights appear in the game.',
    'unit.happy.base': 'Base happiness', 'unit.happy.weather': 'Weather: {name}, {temp} °C', 'unit.happy.sum': 'Happiness', 'unit.happy.note': 'A preliminary count: for now only the weather on the lord’s cell matters.', 'unit.happy.noPlace': 'The lord is not on the map yet, so there is no weather to count.',
    'unit.cargo.none': 'This unit carries nothing.',
    'unit.at': 'Stands on {at}.', 'unit.goes': 'Walking to {to}, {time} left.', 'unit.off': 'Not on the map yet.', 'unit.offline': 'The weather could not be loaded: no connection.',
    'acct.h': 'Account settings', 'acct.email': 'Email', 'acct.lang': 'Language', 'acct.pass': 'Change password', 'acct.new': 'New password', 'acct.again': 'Repeat the new password',
    ...names('slot', SLOTS, ['Swords', 'Doublet, brigandine or mail', 'Riding horse', 'Saddle', 'Spurs', 'Stirrups', 'Pistols', 'Bullets', 'Gunpowder', 'Musical instrument']),
    ...names('skill', SKILLS, ['Literacy', 'Public speaking', 'Management', 'Music', 'Ceremony', 'Furnishing', 'Teaching', 'Detection', 'Haulage', 'Robbery', 'Close combat', 'Machining', 'Hospitality', 'Glazing', 'Fruit picking', 'Ranged combat', 'Ploughing', 'Sawing', 'Sowing', 'Stoking', 'Dismantling', 'Butter churning', 'Planting']),
  },
  uk: {
    'um.title': 'Ваш лорд', 'um.open': 'Меню: {name}', 'um.out': 'Вийти',
    'um.pick': 'Обрати {name} для переміщення', 'um.rename': 'Змінити ім’я', 'um.name.label': 'Нове ім’я (латинськими літерами)', 'um.name.save': 'Зберегти', 'um.name.cancel': 'Скасувати', 'um.name.fail': 'Не вдалося зберегти ім’я. Спробуйте ще раз.',
    'um.town': 'Поселення {name}', 'um.town.rename': 'Перейменувати поселення', 'um.town.show': 'Показати поселення на мапі',
    'unit.house': 'Дім {house}', 'unit.manage': 'Керування юнітом', 'unit.lord': 'Лорд', 'unit.lady': 'Леді', 'unit.find': 'Знайти й вибрати', 'unit.find1': 'Лорд {name}',
    'unit.loading': 'Завантаження…', 'unit.error': 'Не вдалося завантажити лорда. Перевірте інтернет і оновіть сторінку.', 'unit.none': 'У вас ще немає лорда.',
    'unit.born.m': 'Народився {date}', 'unit.born.f': 'Народилася {date}', 'unit.where': 'Місце', 'unit.speed': 'Переходить на сусідню клітинку за {s} секунди. Гори, болото й сухе русло — удвічі довше, річки та озера — вчетверо.',
    'unit.lands': 'Поселення', 'unit.noLands': 'Поселень ще немає. Заснуйте перше на сторінці будь-якої придатної клітинки.', 'unit.noLands.other': 'Поселень ще немає.', 'unit.gone': 'Такого лорда немає.', 'unit.log': 'Літопис',
    'unit.log.born.m': '{name} народився.', 'unit.log.born.f': '{name} народилася.', 'unit.log.found.m': '{name} заснував {place}.', 'unit.log.found.f': '{name} заснувала {place}.',
    'unit.about': 'Ваш лорд — це юніт: виберіть його на карті або на сторінці клітинки й відправте на іншу клітинку. Він іде в реальному часі, навіть коли вас немає в грі, а в дорозі його не видно на карті.',
    'unit.tabs': 'Розділи юніта', 'unit.t.equipment': 'Спорядження', 'unit.t.skills': 'Навички', 'unit.t.auto': 'Автоматичні дії', 'unit.t.happiness': 'Щастя', 'unit.t.cargo': 'Вантаж',
    'unit.empty': 'порожньо', 'unit.equipment.note': 'Інших предметів у грі ще немає.', 'unit.skills.note': 'Навички поки не зростають.',
    'unit.auto.retreat': 'Відступ', 'unit.auto.retreat.d': 'Іде в центр свого поселення, якщо програє бій.', 'unit.auto.off': 'вимкнено', 'unit.auto.note': 'Увімкнути можна буде, коли в грі з’являться бої.',
    'unit.happy.base': 'Початкове щастя', 'unit.happy.weather': 'Погода: {name}, {temp} °C', 'unit.happy.sum': 'Щастя', 'unit.happy.note': 'Розрахунок попередній: поки впливає лише погода на клітинці лорда.', 'unit.happy.noPlace': 'Лорда ще немає на карті, тож погоду не враховано.',
    'unit.cargo.none': 'Цей юніт нічого не несе.',
    'unit.at': 'Стоїть на {at}.', 'unit.goes': 'Іде до {to}, залишилося {time}.', 'unit.off': 'Ще не на карті.', 'unit.offline': 'Не вдалося завантажити погоду: немає зв’язку.',
    'acct.h': 'Налаштування акаунта', 'acct.email': 'Email', 'acct.lang': 'Мова', 'acct.pass': 'Змінити пароль', 'acct.new': 'Новий пароль', 'acct.again': 'Повторіть новий пароль',
    ...names('slot', SLOTS, ['Мечі', 'Дублет, бригантина або кольчуга', 'Верховий кінь', 'Сідло', 'Остроги', 'Стремена', 'Пістолі', 'Кулі', 'Порох', 'Музичний інструмент']),
    ...names('skill', SKILLS, ['Грамота', 'Виступи', 'Управління', 'Музикування', 'Церемонія', 'Меблювання', 'Навчання', 'Виявлення', 'Перевезення', 'Грабіж', 'Ближній бій', 'Механічна обробка', 'Гостинність', 'Скління', 'Збирання фруктів', 'Дальній бій', 'Оранка', 'Розпилювання', 'Сівба', 'Паління печей', 'Розбирання', 'Збивання масла', 'Садіння']),
  },
  ru: {
    'um.title': 'Ваш лорд', 'um.open': 'Меню: {name}', 'um.out': 'Выйти',
    'um.pick': 'Выбрать {name} для перемещения', 'um.rename': 'Изменить имя', 'um.name.label': 'Новое имя (латинскими буквами)', 'um.name.save': 'Сохранить', 'um.name.cancel': 'Отмена', 'um.name.fail': 'Не удалось сохранить имя. Попробуйте ещё раз.',
    'um.town': 'Поселение {name}', 'um.town.rename': 'Переименовать поселение', 'um.town.show': 'Показать поселение на карте',
    'unit.house': 'Дом {house}', 'unit.manage': 'Управление юнитом', 'unit.lord': 'Лорд', 'unit.lady': 'Леди', 'unit.find': 'Найти и выбрать', 'unit.find1': 'Лорд {name}',
    'unit.loading': 'Загрузка…', 'unit.error': 'Не удалось загрузить лорда. Проверьте интернет и обновите страницу.', 'unit.none': 'У вас ещё нет лорда.',
    'unit.born.m': 'Родился {date}', 'unit.born.f': 'Родилась {date}', 'unit.where': 'Место', 'unit.speed': 'Переходит на соседнюю клетку за {s} секунды. Горы, болото и сухое русло — вдвое дольше, реки и озёра — вчетверо.',
    'unit.lands': 'Поселения', 'unit.noLands': 'Поселений ещё нет. Основать первое можно на странице любой подходящей клетки.', 'unit.noLands.other': 'Поселений ещё нет.', 'unit.gone': 'Такого лорда нет.', 'unit.log': 'Летопись',
    'unit.log.born.m': '{name} родился.', 'unit.log.born.f': '{name} родилась.', 'unit.log.found.m': '{name} основал {place}.', 'unit.log.found.f': '{name} основала {place}.',
    'unit.about': 'Ваш лорд — это юнит: выберите его на карте или на странице клетки и отправьте на другую клетку. Он идёт в реальном времени, даже когда вас нет в игре, а в пути его не видно на карте.',
    'unit.tabs': 'Разделы юнита', 'unit.t.equipment': 'Экипировка', 'unit.t.skills': 'Навыки', 'unit.t.auto': 'Автоматические действия', 'unit.t.happiness': 'Счастье', 'unit.t.cargo': 'Груз',
    'unit.empty': 'пусто', 'unit.equipment.note': 'Остальных предметов в игре ещё нет.', 'unit.skills.note': 'Навыки пока не растут.',
    'unit.auto.retreat': 'Отступление', 'unit.auto.retreat.d': 'Уходит в центр своего поселения, если проигрывает бой.', 'unit.auto.off': 'выключено', 'unit.auto.note': 'Включить можно будет, когда в игре появятся бои.',
    'unit.happy.base': 'Исходное счастье', 'unit.happy.weather': 'Погода: {name}, {temp} °C', 'unit.happy.sum': 'Счастье', 'unit.happy.note': 'Расчёт предварительный: пока влияет только погода на клетке лорда.', 'unit.happy.noPlace': 'Лорда ещё нет на карте, поэтому погода не учтена.',
    'unit.cargo.none': 'Этот юнит ничего не несёт.',
    'unit.at': 'Стоит на {at}.', 'unit.goes': 'Идёт к {to}, осталось {time}.', 'unit.off': 'Ещё не на карте.', 'unit.offline': 'Не удалось загрузить погоду: нет связи.',
    'acct.h': 'Настройки аккаунта', 'acct.email': 'Email', 'acct.lang': 'Язык', 'acct.pass': 'Сменить пароль', 'acct.new': 'Новый пароль', 'acct.again': 'Повторите новый пароль',
    ...names('slot', SLOTS, ['Мечи', 'Дублет, бригантина или кольчуга', 'Верховая лошадь', 'Седло', 'Шпоры', 'Стремена', 'Пистолеты', 'Пули', 'Порох', 'Музыкальный инструмент']),
    ...names('skill', SKILLS, ['Грамота', 'Выступления', 'Управление', 'Музицирование', 'Церемония', 'Меблировка', 'Обучение', 'Обнаружение', 'Перевозка', 'Грабёж', 'Ближний бой', 'Механическая обработка', 'Гостеприимство', 'Остекление', 'Сбор фруктов', 'Дальний бой', 'Вспашка', 'Распил', 'Посев', 'Топка', 'Демонтаж', 'Сбивание масла', 'Посадка']),
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

export const UNIT_STRINGS = STRINGS;
