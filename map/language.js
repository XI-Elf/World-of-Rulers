'use strict';
const Words=(()=>{
  const languages=['uk','en','ru'];
  const lang=AtlasI18n.language;
  const index=languages.indexOf(lang);
  const dict=new Map();
  for(const line of `
plan|Проєкт поселення|Settlement plan|Проект поселения
cityView|Панорама|Town view|Панорама
overviewLand|Околиці|Surroundings|Окрестности
supplyCost|Витрати матеріалів|Material costs|Затраты материалов
mapView|Карта|Map|Карта
manage|Управління|Management|Управление
funds|Фінанси|Finances|Финансы
units|Люди|People|Люди
buildings|Будівлі|Buildings|Здания
resources|Ресурси|Resources|Ресурсы
history|Останні події|Recent events|Последние события
revenue|Місцеві збори|Local revenue|Местные сборы
levy|Данина сюзерену|Tribute paid|Дань сюзерену
refund|Повернення|Refund|Возврат
incoming|Надходження|Income|Поступления
outgoing|Витрати|Expenses|Расходы
statement|Останні операції (до 100)|Recent transactions (up to 100)|Последние операции (до 100)
available|У наявності|In stock|В наличии
missing|Вичерпано|Out of stock|Закончились
listedGoods|На ринку|On market|На рынке
supply|Пропозиція|Supply|Предложение
distance|Відстань|Distance|Расстояние
all|Усі|All|Все
workplaces|Робочі місця|Workplaces|Рабочие места
production|Виробництво|Production|Производство
hour|Їжа за годину|Food per hour|Еда в час
nextDay|Прогноз зборів за добу|Estimated daily revenue|Прогноз сборов за сутки
locate|Знайти на карті|Locate on map|Найти на карте
links|Зв’язки у світі|World relationships|Связи в мире
clearing|Будівництво на ділянці прибере дерева. Лісництво збереже їх. Щоб отримати деревину одразу, спершу замовте вирубку.|Building clears trees except at a forester. Order clearing first to collect the timber.|При строительстве деревья исчезнут. Лесничество сохранит их. Для получения древесины сначала закажите вырубку.
wood|Деревина|Timber|Древесина
stone|Камінь|Stone|Камень
grain|Зерно|Grain|Зерно
planks|Дошки|Planks|Доски
food|Їжа|Food|Еда
ore|Руда|Ore|Руда
iron|Залізо|Iron|Железо
tools|Інструменти|Tools|Инструменты
coin|Монети|Coins|Монеты
hall|Ратуша|Town hall|Ратуша
field|Поле|Field|Поле
road|Дорога|Road|Дорога
house|Оселя|House|Дом
woodlot|Лісництво|Forester|Лесничество
quarry|Каменоломня|Quarry|Каменоломня
bakery|Пекарня|Bakery|Пекарня
sawmill|Тартак|Sawmill|Лесопилка
pit|Копальня|Mine|Рудник
foundry|Плавильня|Smelter|Плавильня
forge|Кузня|Forge|Кузница
barn|Комора|Granary|Амбар
orchard|Сад|Orchard|Сад
fishery|Рибальня|Fishery|Рыбный промысел
market|Ринок|Market|Рынок
shrine|Святилище|Shrine|Святилище
plant|Посадити гай|Plant grove|Посадить рощу
fell|Зрубати дерева|Clear trees|Срубить деревья
claim|Приєднати землю|Claim land|Присоединить землю
remove|Розібрати|Dismantle|Разобрать
gather|Зібрати припаси|Gather supplies|Собрать припасы
rank1|Староста|Elder|Староста
rank2|Володар|Landholder|Владетель
rank3|Земельний лорд|Landlord|Лорд-землевладелец
season0|Весна|Spring|Весна
season1|Літо|Summer|Лето
season2|Осінь|Autumn|Осень
season3|Зима|Winter|Зима
local|Локальна гра|Local game|Локальная игра
online|Спільний світ|Shared world|Общий мир
start|Заснувати поселення|Found settlement|Основать поселение
site|Місце для поселення|Settlement site|Место для поселения
choose|Оберіть гекс на карті. Золотий контур показує межі майбутнього володіння.|Select a hex on the map. The gold border marks your future domain.|Выберите гекс на карте. Золотой контур показывает границы будущего владения.
other|Інше місце|Another site|Другое место
name|Назва поселення|Settlement name|Название поселения
ruler|Ім’я правителя|Ruler’s name|Имя правителя
color|Колір герба|Heraldic colour|Цвет герба
district|Регіон|Region|Регион
arable|Рілля|Arable|Пашня
forest|З деревами|Wooded|С деревьями
land|Землі|Land|Земли
estate|Маєток|Estate|Поместье
court|Двір|Court|Двор
tasks|Роботи|Work|Работы
guide|Довідник|Guide|Справочник
at|На карті|Locate|На карте
details|Огляд ділянки|Inspect land|Осмотр участка
backMap|До карти|Back to map|К карте
stands|Покриття деревами|Tree cover|Древесный покров
plotUse|Використання|Land use|Использование
vacant|Вільна ділянка|Vacant plot|Свободный участок
idle|Вільні|Idle|Свободны
homes|Житло|Housing|Жильё
capacity|Місткість для кожного товару|Capacity per good|Вместимость каждого товара
next|Наступний розрахунок|Next cycle|Следующий расчёт
build|Будівництво|Construction|Строительство
queue|Черга робіт|Work queue|Очередь работ
first|Почніть з поля поруч із ратушею. На сусідньому гексі поставте пекарню, щоб переробляти зерно на їжу.|Start with a field next to the hall. Build a bakery on another adjacent hex to turn grain into food.|Начните с поля возле ратуши. На другом соседнем гексе постройте пекарню для переработки зерна в еду.
roadHint|Будуйте поруч із ратушею або дорогою. Залиште один підхід для продовження дороги.|Build beside the hall or a road. Leave one adjacent hex for extending the road.|Стройте у ратуши или дороги. Оставьте один подход для продолжения дороги.
freeSite|Знайти вільну ділянку|Find a building plot|Найти участок
assign|Призначити|Assign|Назначить
stop|Зупинити|Pause|Остановить
active|Працює|Working|Работает
paused|Без працівника|Unstaffed|Нет работника
blocked|Бракує сировини|Missing inputs|Нет сырья
full|Склад заповнений|Storage full|Склад полон
cancel|Скасувати останню роботу|Cancel last job|Отменить последнюю работу
empty|Поки порожньо|Nothing here yet|Пока пусто
done|Наказ прийнято|Order received|Приказ принят
exchange|Регіональні пропозиції|Regional listings|Региональные предложения
merchant|Мандрівний купець|Travelling trader|Странствующий торговец
amount|Кількість|Quantity|Количество
price|Ціна за одиницю|Unit price|Цена за единицу
import|Купити|Buy|Купить
export|Продати|Sell|Продать
sell|Виставити лот|List goods|Выставить лот
withdraw|Зняти лот|Withdraw|Снять лот
pledge|Просити про присягу|Offer allegiance|Предложить присягу
accept|Прийняти присягу|Accept oath|Принять присягу
release|Відкликати присягу|Revoke oath|Отозвать присягу
vote|Підтримати підвищення сюзерена|Support the liege’s promotion|Поддержать повышение сюзерена
unvote|Відкликати голос|Withdraw vote|Отозвать голос
votes|Потрібні голоси ⅔ прямих васалів.|Two thirds of direct vassals must agree.|Необходимо согласие ⅔ прямых вассалов.
promote|Провести церемонію|Hold ceremony|Провести церемонию
politics|Присяга передає сюзерену одну монету з кожних п’яти мешканців щодня. Володарем стають за наявності ринку й 10 мешканців.|An oath transfers one coin per five residents to the liege daily. A market and 10 residents earn the landholder title.|Сюзерен получает монету с каждых пяти жителей в сутки. Для титула владетеля нужны рынок и 10 жителей.
rankReq|Потрібні титул володаря, 3 прямі васали, святилище та 100 монет.|Requires a landholder, 3 direct vassals, a shrine and 100 coins.|Нужны титул владетеля, 3 прямых вассала, святилище и 100 монет.
switch|Інший правитель на цьому пристрої|Switch local ruler|Сменить местного правителя
new|Новий правитель|New ruler|Новый правитель
founded|Засновано поселення|Settlement founded|Основано поселение
finished|Завершено|Completed|Завершено
arrived|Прибув поселенець|Settler arrived|Прибыл поселенец
left|Мешканець пішов через голод|Resident left due to hunger|Житель ушёл из-за голода
rise|Отримано новий титул|New title granted|Получен новый титул
sold|Продано|Sold|Продано
bought|Придбано|Purchased|Куплено
tribute|Отримано данину|Tribute received|Получена дань
oath|Складено присягу|Oath sworn|Принесена присяга
vassal|Новий васал|New vassal|Новый вассал
released|Присягу відкликано|Oath revoked|Присяга отозвана
water|Потрібна суша.|Choose land.|Нужна суша.
inland|Для поселення потрібно 37 гексів суші.|Choose 37 land hexes.|Нужно 37 гексов суши.
poor|Ґрунт або рельєф не підходить.|Unsuitable ground or terrain.|Грунт или рельеф не подходит.
occupied|Територія вже зайнята.|Land already claimed.|Территория занята.
badName|Введіть 2–24 символи з літерами.|Use 2–24 characters including letters.|Введите 2–24 символа с буквами.
taken|Назва вже зайнята.|Name already taken.|Название уже занято.
reserved|Ділянку зарезервовано або триває демонтаж.|Reserved plot or demolition in progress.|Участок зарезервирован или идёт снос.
border|Оберіть гекс на межі володіння.|Select a neighbouring plot.|Выберите гекс на границе владения.
limit|Потрібно більше жителів.|More residents needed.|Нужно больше жителей.
foreign|Земля іншого власника.|Land belongs to another ruler.|Чужая земля.
needRoad|Потрібна сусідня дорога або ратуша.|Needs an adjacent road or hall.|Нужна соседняя дорога или ратуша.
noTrees|Потрібні дерева.|Trees required.|Нужны деревья.
needWater|Потрібна вода поруч.|Requires nearby water.|Нужна вода рядом.
core|Лише в радіусі 2 гексів від ратуші.|Within 2 hexes of the hall only.|В радиусе 2 гексов от ратуши.
fullQueue|У черзі вже 8 робіт.|Queue already has 8 jobs.|В очереди уже 8 работ.
noWorkers|Звільніть працівника.|Free a worker first.|Освободите работника.
short|Бракує запасів.|Insufficient stock.|Не хватает запасов.
housing|В оселі живуть люди.|House is occupied.|Дом заселён.
network|Дорога потрібна іншим спорудам.|Other sites need this road.|Дорога нужна другим постройкам.
listed|Спершу зніміть лоти.|Withdraw listings first.|Сначала снимите лоты.
needMarket|Для виставлення лотів побудуйте ринок.|Build a market to list goods.|Чтобы выставить лоты, постройте рынок.
badLot|Максимум 10 лотів. Ціна не вища за ціну купця.|Up to 10 listings. Price may not exceed trader price.|До 10 лотов. Цена не выше цены купца.
gone|Лот уже закрито.|Listing closed.|Лот уже закрыт.
cycle|Присяга створила б замкнене коло.|Oath would form a cycle.|Присяга создаст цикл.
invalid|Наказ недоступний.|Order unavailable.|Приказ недоступен.
failed|Не вдалося відкрити або зберегти світ. Спробуйте ще раз.|Could not open or save the world. Retry.|Не удалось открыть или сохранить мир. Повторите попытку.
localInfo|Цей світ зберігається лише в цьому браузері.|This world is saved in this browser only.|Мир хранится только в этом браузере.
serverInfo|Доступ до правителя прив’язаний до cookie цього браузера.|Your ruler is linked to this browser’s cookie.|Доступ к правителю привязан к cookie этого браузера.
daily|Кожні 15 хв працівники виробляють товари. Щогодини троє людей споживають одну їжу з округленням угору. За 6 годин голоду один житель іде. Для добового приросту потрібні житло та 4 їжі на людину.|Workers produce every 15 min. Hourly food use is one per three people, rounded up. Six hours of hunger cost one resident. Daily growth needs housing and 4 food per resident.|Работники производят товары каждые 15 мин. Расход еды в час — одна на троих с округлением вверх. После 6 часов голода уходит один житель. Для суточного роста нужны жильё и 4 еды на человека.
craft|Рілля родючіша на намулі. Взимку врожай менший. Камінь і руду краще видобувати на гравії та скелях. Інструмент скорочує роботу від 40 с на 40%.|Silt improves crops. Winter lowers yields. Gravel and rock boost stone and ore. One tool cuts jobs of 40s or more by 40%.|Ил улучшает урожай. Зимой урожай ниже. Гравий и скалы дают больше камня и руды. Инструмент сокращает работы от 40 с на 40%.
time|Виробництво за 15 хв|Output per 15 min|Производство за 15 мин
away|Поки вас не було|While you were away|Пока вас не было
`.trim().split('\n')){
    const parts=line.split('|');
    dict.set(parts[0],parts[parts.length-3+index]);
  }
  const t=id=>dict.get(id)??AtlasI18n.t(id);
  return {t,lang};
})();
