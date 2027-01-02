// Подписи гексов и окна материала (EN, UK, RU); js/goods.js, js/goodswin.js.
import { DICT } from './i18n.js';

export const GOODS_STRINGS = {
  en: {
    'goods.builder': 'Builder: your lord, the bar is strength', 'goods.lack': 'not enough', 'goods.extra': 'an optional material', 'goods.start': 'Begin', 'goods.buyall': 'Buy everything missing for {cost}',
    'goods.short': 'Not enough materials', 'goods.more': 'Works and skills', 'goods.close': 'Close', 'goods.prev': 'Previous material', 'goods.next': 'Next material', 'goods.choose': 'One of these will do',
    'goods.quality': 'Quality', 'goods.have': 'In stock', 'goods.coming': 'On the way', 'goods.need': 'Needed for the building', 'goods.need.repair': 'Needed for the repair', 'goods.miss': 'Missing', 'goods.none': 'none',
    'goods.by': 'Which offer', 'goods.by.value': 'Best value', 'goods.by.price': 'Lowest price', 'goods.by.quality': 'Highest quality', 'goods.by.route': 'Shortest route',
    'goods.seller': 'Seller', 'goods.merchant': 'Travelling merchant', 'goods.each': 'Price of one', 'goods.left': 'On sale', 'goods.time': 'Delivery', 'goods.now': 'at once', 'goods.n': 'Amount', 'goods.sum': 'Goods', 'goods.freight': 'Carriage', 'goods.total': 'Total',
    'goods.buy': 'Buy', 'goods.load': 'Looking for offers…', 'goods.offline': 'Offers of other lords could not be loaded.', 'goods.noroom': 'There is no space for the goods. Build a storage or a barn, or free some space.', 'goods.nomoney': 'There is not enough money even for one.',
    'goods.nooffers': 'Nobody sells it now. The travelling merchant comes only where there is a market square.', 'goods.bought': 'Bought: {n}.', 'goods.sent': 'Bought: {n}. The cart is on its way.', 'goods.stock': 'All goods of the settlement',
    'goods.extra.h': 'Optional material', 'goods.extra.d': 'The almanac also allows: {list}. These goods are not in the game yet; the building goes up without them.', 'goods.linseed': 'linseed oil', 'goods.wax': 'wax',
    'goods.expert': 'needs a specialist', 'goods.expert.no': 'You lack the skills', 'goods.expert.d': 'This work asks for skill {n}, your lord has {have}. The gap is too great: a specialist is needed.', 'goods.expert.none': 'None of your units can do it.', 'goods.expert.unit': 'Unit management',
  },
  uk: {
    'goods.builder': 'Будівельник: ваш лорд, смуга — сили', 'goods.lack': 'бракує', 'goods.extra': 'необов’язковий матеріал', 'goods.start': 'Почати', 'goods.buyall': 'Докупити все, чого бракує, за {cost}',
    'goods.short': 'Бракує матеріалів', 'goods.more': 'Роботи й навички', 'goods.close': 'Закрити', 'goods.prev': 'Попередній матеріал', 'goods.next': 'Наступний матеріал', 'goods.choose': 'Підійде будь-який із цих',
    'goods.quality': 'Якість', 'goods.have': 'У запасах', 'goods.coming': 'У дорозі', 'goods.need': 'Потрібно на споруду', 'goods.need.repair': 'Потрібно на ремонт', 'goods.miss': 'Бракує', 'goods.none': 'немає',
    'goods.by': 'Яку пропозицію взяти', 'goods.by.value': 'Найкраще співвідношення', 'goods.by.price': 'Найнижча ціна', 'goods.by.quality': 'Найвища якість', 'goods.by.route': 'Найкоротший шлях',
    'goods.seller': 'Продавець', 'goods.merchant': 'Мандрівний купець', 'goods.each': 'Ціна одиниці', 'goods.left': 'У продажу', 'goods.time': 'Доставка', 'goods.now': 'одразу', 'goods.n': 'Кількість', 'goods.sum': 'Товар', 'goods.freight': 'Перевезення', 'goods.total': 'Разом',
    'goods.buy': 'Купити', 'goods.load': 'Шукаємо пропозиції…', 'goods.offline': 'Пропозиції інших лордів не завантажилися.', 'goods.noroom': 'Немає місця для товарів. Збудуйте склад чи амбар або звільніть місце.', 'goods.nomoney': 'Грошей не вистачає навіть на одиницю.',
    'goods.nooffers': 'Зараз цього ніхто не продає. Мандрівний купець приходить лише туди, де є ринкова площа.', 'goods.bought': 'Куплено: {n}.', 'goods.sent': 'Куплено: {n}. Віз уже в дорозі.', 'goods.stock': 'Усі товари поселення',
    'goods.extra.h': 'Необов’язковий матеріал', 'goods.extra.d': 'За альманахом сюди можна додати: {list}. Цих товарів у грі ще немає, споруда зводиться й без них.', 'goods.linseed': 'лляна олія', 'goods.wax': 'віск',
    'goods.expert': 'потрібен фахівець', 'goods.expert.no': 'Вам бракує навичок', 'goods.expert.d': 'Для цієї роботи потрібна навичка {n}, а у вашого лорда {have}. Різниця завелика: потрібен фахівець.', 'goods.expert.none': 'Жоден із ваших юнітів цього не вміє.', 'goods.expert.unit': 'Керування юнітами',
  },
  ru: {
    'goods.builder': 'Строитель: ваш лорд, полоса — силы', 'goods.lack': 'не хватает', 'goods.extra': 'необязательный материал', 'goods.start': 'Начать', 'goods.buyall': 'Докупить всё недостающее за {cost}',
    'goods.short': 'Не хватает материалов', 'goods.more': 'Работы и навыки', 'goods.close': 'Закрыть', 'goods.prev': 'Предыдущий материал', 'goods.next': 'Следующий материал', 'goods.choose': 'Подойдёт любой из этих',
    'goods.quality': 'Качество', 'goods.have': 'В запасах', 'goods.coming': 'В пути', 'goods.need': 'Нужно на постройку', 'goods.need.repair': 'Нужно на ремонт', 'goods.miss': 'Не хватает', 'goods.none': 'нет',
    'goods.by': 'Какое предложение взять', 'goods.by.value': 'Лучшее соотношение', 'goods.by.price': 'Самая низкая цена', 'goods.by.quality': 'Самое высокое качество', 'goods.by.route': 'Самый короткий путь',
    'goods.seller': 'Продавец', 'goods.merchant': 'Странствующий купец', 'goods.each': 'Цена единицы', 'goods.left': 'В продаже', 'goods.time': 'Доставка', 'goods.now': 'сразу', 'goods.n': 'Количество', 'goods.sum': 'Товар', 'goods.freight': 'Перевозка', 'goods.total': 'Итого',
    'goods.buy': 'Купить', 'goods.load': 'Ищем предложения…', 'goods.offline': 'Предложения других лордов не загрузились.', 'goods.noroom': 'Нет места для товаров. Постройте склад или амбар либо освободите место.', 'goods.nomoney': 'Денег не хватает даже на единицу.',
    'goods.nooffers': 'Сейчас этого никто не продаёт. Странствующий купец приходит только туда, где есть рыночная площадь.', 'goods.bought': 'Куплено: {n}.', 'goods.sent': 'Куплено: {n}. Повозка уже в пути.', 'goods.stock': 'Все товары поселения',
    'goods.extra.h': 'Необязательный материал', 'goods.extra.d': 'По альманаху сюда можно добавить: {list}. Этих товаров в игре ещё нет, постройка возводится и без них.', 'goods.linseed': 'льняное масло', 'goods.wax': 'воск',
    'goods.expert': 'нужен специалист', 'goods.expert.no': 'Вам не хватает навыков', 'goods.expert.d': 'Для этой работы нужен навык {n}, а у вашего лорда {have}. Разница слишком велика: нужен специалист.', 'goods.expert.none': 'Никто из ваших юнитов этого не умеет.', 'goods.expert.unit': 'Управление юнитами',
  },
};
for (const [lang, s] of Object.entries(GOODS_STRINGS)) Object.assign(DICT[lang], s);
