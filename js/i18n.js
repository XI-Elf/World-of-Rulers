// Языки интерфейса: английский, украинский, русский.
// Выбор игрока хранится в localStorage ('wor-lang'). Переключатель — слово «World» в названии
// «World of Rulers» (mountLangSwitch). Модуль работает и без DOM (тесты в node).
// Пока игрок сам не выбрал язык, он берётся по стране (просьба автора, 2026-12-24): Украина —
// украинский, страны СНГ — русский, остальной мир — английский. Страну ставит middleware.js
// в куку 'wor-cc' по заголовку Vercel x-vercel-ip-country (без внешних сервисов).

export const LANGS = [
  { code: 'en', name: 'English', locale: 'en-US' },
  { code: 'uk', name: 'Українська', locale: 'uk-UA' },
  { code: 'ru', name: 'Русский', locale: 'ru-RU' },
];
const DEFAULT = 'en';
const KEY = 'wor-lang';

/**
 * Страны, где по умолчанию русский: Россия, Беларусь, Казахстан, Кыргызстан, Таджикистан,
 * Узбекистан, Армения, Азербайджан. Грузия и Туркменистан — английский (ответ автора:
 * «Там английский»); Молдова тоже пока английский — спорная, как и они.
 */
export const RU_COUNTRIES = new Set(['RU', 'BY', 'KZ', 'KG', 'TJ', 'UZ', 'AM', 'AZ']);

/** Язык по коду страны (ISO 3166-1 alpha-2). */
export function langForCountry(cc) {
  const c = String(cc || '').toUpperCase();
  if (c === 'UA') return 'uk';
  if (RU_COUNTRIES.has(c)) return 'ru';
  return DEFAULT;
}

function stored() {
  try { return globalThis.localStorage?.getItem(KEY) || null; } catch { return null; }
}
function country() {
  try {
    const m = /(?:^|;\s*)wor-cc=([A-Za-z]{2})(?:;|$)/.exec(globalThis.document?.cookie || '');
    return m ? m[1] : null;
  } catch { return null; }
}
let lang = LANGS.some((l) => l.code === stored()) ? stored() : langForCountry(country());

export const getLang = () => lang;
export const locale = () => LANGS.find((l) => l.code === lang).locale;

const D = {
  en: {
    'brand.sub': 'continent map',
    'lang.title': 'Language · Мова · Язык',
    'title.map': 'World of Rulers — continent map',
    'menu.title': 'Map details',
    'loading.map': 'Loading map…',
    'goto.label': 'Open a cell',
    'goto.btn': 'Open',
    'help.map': 'A cell is a hex; centres of neighbouring cells are 1 yin apart (引 ≈ 33.33 m).<br>Drag to pan, wheel or pinch to zoom smoothly, tap or click a cell to open its page.<br>Press and hold on a cell to see its borders; without letting go, move the frame to the cell you want and release. If cells are small, a tap zooms the map in first.',
    'zoom.in': 'Zoom in', 'zoom.out': 'Zoom out', 'zoom.fit': 'Whole continent', 'zoom.geo': 'Geology layer', 'zoom.geoKey': 'G',
    'continent': 'Continent', 'width': 'Width', 'height': 'Height', 'area': 'Area', 'landCells': 'Land cells', 'cells': 'Cells',
    'cellsRange': 'x 0…{x}, rows 0…{y}',
    'yin': 'yin', 'qing': 'qing', 'km': 'km', 'km2': 'km²',
    'panel.note': 'Each cell opens as a separate page at its own address, for example {link}. Hold your finger or mouse button on the map to see a cell’s borders.',
    'legend.geology': 'Geology (“G” button on the map)',
    'legend.deposits': 'Deposits',
    'legend.water': 'water',
    'hover': '{code} · cell x {x}, row {y} · {kind}',
    'kind.land': 'land', 'kind.water': 'water', 'kind.outside': 'beyond the map edge',

    'title.cell': 'World of Rulers — cell', 'title.cellCode': 'World of Rulers — cell {code}',
    'title.bad': 'World of Rulers — invalid cell address',
    'back.title': 'Overall map', 'back.btn': '← Overall map',
    'mini.aria': 'Mini-map: cell and neighbours',
    'copy': 'Copy link', 'copied': 'Copied', 'copy.prompt': 'Link to the cell',
    'tools': 'Go to and distance',
    'dist.label': 'Distance to a cell', 'dist.ph': 'cell code', 'dist.btn': 'Calculate',
    'keys': 'Keys: ← → west/east, ↑ ↓ northeast/southwest (with Shift northwest/southeast), or Q W A D Z X.',
    'loading.cell': 'Loading cell…',
    'tab.info': 'Details', 'tab.near': 'Surroundings',
    'units.h': 'Selected units', 'units.none': 'No units selected.',
    'act.aria': 'Actions', 'act.none': 'Select units to perform actions.',
    'err.notFound': 'Cell not found.',
    'err.hint': 'Cell address: <code>/map/XXXXX[E|W]YYYYY[N|S]</code>: five digits and a direction for each axis, in yin from the south-west corner of the continent.',
    'err.extra': 'Extra parts in the cell address.',
    'err.empty': 'Empty cell code. Expected format 00000E00000N.',
    'err.bad': '“{raw}” is not a valid cell code. Use the format XXXXX[E|W]YYYYY[N|S], for example 02900E01000N.',
    'err.int': 'Cell coordinates must be whole numbers of yin.',
    'err.range': 'Coordinate out of range (at most {max} yin either way).',
    'stars': 'Quality {q} of 5',
    'field.aria': 'Cell field: 19 places',
    'outside.h': 'Beyond the map edge',
    'outside.p': 'The continent covers hexes x 0 to {x} and rows y 0 to {y}. There is only open sea here.',
    'bank': 'bank: {name}', 'elev.from': 'elevation from {a} yin', 'elev.range': 'elevation {a}–{b} yin',
    'noQuality': 'Quality is not rated.',
    'mining': 'Mining: ',
    'domain.size': '{n} {cells}, {area} qing',
    'continent.area': '{qing} qing',
    'noDomain': 'The cell is not part of any domain.',
    'dist.out': 'To {link}:<br>by hexes: <b>{steps} yin</b>, straight line: <b>{line} yin</b><br><span class="hint">≈ {km1} km and {km2} km</span>',
    'pl.cell': { one: 'cell', other: 'cells' },
    'pl.hex': { one: 'hex', other: 'hexes' },
    'pl.tree': { one: 'tree', other: 'trees' },
    'trees.climate': 'Grows from {a} to {b} °C.',
    'pl.domain': { one: 'domain', other: 'domains' },

    'surface.plain': 'plain', 'surface.meadow': 'meadow', 'surface.steppe': 'steppe', 'surface.marsh': 'marsh', 'surface.sand': 'sand', 'surface.rock': 'rocks', 'surface.coast': 'coast', 'surface.bank': 'bank', 'surface.drybed': 'dry riverbed',
    'geo.granite': 'granite', 'geo.basalt': 'basalt', 'geo.limestone': 'limestone', 'geo.sandstone': 'sandstone', 'geo.slate': 'slate', 'geo.marble': 'marble', 'geo.clay': 'clay', 'geo.alluvium': 'alluvium (sand and pebbles)', 'geo.peat': 'peat',
    'res.stone': 'stone', 'res.iron': 'iron ore', 'res.copper': 'copper ore', 'res.tin': 'tin ore', 'res.lead': 'lead ore', 'res.silver': 'silver ore', 'res.gold': 'gold', 'res.coal': 'hard coal', 'res.salt': 'salt', 'res.clay': 'clay', 'res.sand': 'sand', 'res.gravel': 'gravel', 'res.peat': 'peat', 'res.guano': 'guano',
    'terrain.plain': 'Plain', 'terrain.meadow': 'Meadow', 'terrain.steppe': 'Steppe', 'terrain.marsh': 'Marsh', 'terrain.sand': 'Sand', 'terrain.rock': 'Rocks', 'terrain.river': 'River', 'terrain.lake': 'Lake', 'terrain.sea': 'Sea', 'terrain.coast': 'Coast', 'terrain.bank': 'Bank', 'terrain.drybed': 'Dry riverbed',
    // описания поверхностей — перевод текстов автора игры (21.12.2026) с русского
    'text.plain': 'Plain: a vast, relatively flat area, usually lying at a low elevation; often found near rivers and coasts.',
    'text.meadow': 'Meadow: an area dominated by perennial grasses, with moderate moisture.',
    'text.steppe': 'Steppe: a grassland ecosystem dominated by plants adapted to dry conditions.',
    'text.marsh': 'Marsh: an area where the soil is permanently or periodically saturated with water, marsh plants grow and peat may accumulate.',
    'text.sand': 'Sand: natural small fragments of rock, roughly 0.0625–2 mm in size.',
    'text.rock': 'Stony land with outcrops of bedrock. Farming is impossible, but it is a good place to quarry stone and prospect for ore.',
    'text.river': 'River: a natural flow of surface water that moves along a channel and empties into a larger body of water or joins another river.',
    'text.lake': 'Lake: an inland body of water in a depression in the land, with no direct connection to the ocean.',
    'text.sea': 'Sea: a large body of salt water, part of the ocean system.',
    'text.coast': 'Sea coast: a strip of land by the sea that is shaped by waves, currents and tides.',
    'text.bank': 'Bank: the boundary between a river or lake and the land.',
    'text.drybed': 'Dry riverbed: the bed of a river that has dried up.',
    'text.granite': 'Granite mountains: mountains made up mainly of granite, a hard, coarse-grained igneous rock.',
    'text.basalt': 'Basalt mountains: mountains of basalt, a dense, dark volcanic rock; basalt lava flows can form large plateaus.',
    'text.limestone': 'Limestone mountains: mountains of sedimentary limestone; karst landforms such as caves can form in these rocks.',
    'text.sandstone': 'Sandstone mountains: mountains of sandstone, a sedimentary rock formed from cemented grains of sand.',
    'text.marble': 'Marble quarry: an open-air site where marble is extracted. Marble forms from limestone or dolomite through metamorphism.',
    'text.clay': 'Clay: a fine-grained natural earth made of particles smaller than about 0.002 mm; it is plastic when wet and hardens when fired.',
    'surface.granite': 'granite mountains', 'surface.basalt': 'basalt mountains', 'surface.limestone': 'limestone mountains', 'surface.sandstone': 'sandstone mountains', 'surface.marble': 'marble quarry',
    'terrain.granite': 'Granite mountains', 'terrain.basalt': 'Basalt mountains', 'terrain.limestone': 'Limestone mountains', 'terrain.sandstone': 'Sandstone mountains', 'terrain.marble': 'Marble quarry', 'terrain.clay': 'Clay', 'surface.clay': 'clay',
    'res.granite': 'granite', 'res.basalt': 'basalt', 'res.limestone': 'limestone', 'res.sandstone': 'sandstone', 'res.marble': 'marble',
    'use.plough': 'Ploughing', 'use.pasture': 'Pasture', 'use.bees': 'Beekeeping', 'use.horses': 'Horse breeding', 'use.forage': 'Foraging', 'use.peat': 'Peat', 'use.reed': 'Reeds', 'use.sanddig': 'Sand digging', 'use.claydig': 'Clay digging', 'use.quarry': 'Quarry', 'use.mine': 'Mine', 'use.fishing': 'Fishing', 'use.mill': 'Watermill', 'use.sailing': 'Seafaring',
    'weather.sun': 'Bright sun', 'weather.clear': 'Clear', 'weather.partly': 'Partly cloudy', 'weather.cloudy': 'Cloudy', 'weather.fog': 'Fog', 'weather.rain': 'Rain', 'weather.storm': 'Thunderstorm', 'weather.snow': 'Snow',
  },
  uk: {
    'brand.sub': 'карта материка',
    'lang.title': 'Language · Мова · Язык',
    'title.map': 'World of Rulers — карта материка',
    'menu.title': 'Відомості про карту',
    'loading.map': 'Завантаження карти…',
    'goto.label': 'Відкрити клітинку',
    'goto.btn': 'Відкрити',
    'help.map': 'Клітинка — гекс; центри сусідніх клітинок — 1 інь (引 ≈ 33,33 м).<br>Перетягування — зсув, коліщатко або щипок — плавний масштаб, дотик або клік по клітинці — відкрити її сторінку.<br>Утримання на клітинці показує її межі; не відпускаючи, можна довести рамку до потрібної клітинки й відпустити. Якщо клітинки дрібні, дотик спершу наближає карту.',
    'zoom.in': 'Наблизити', 'zoom.out': 'Віддалити', 'zoom.fit': 'Увесь материк', 'zoom.geo': 'Шар геології', 'zoom.geoKey': 'Г',
    'continent': 'Материк', 'width': 'Ширина', 'height': 'Висота', 'area': 'Площа', 'landCells': 'Клітинок суходолу', 'cells': 'Клітинки',
    'cellsRange': 'x 0…{x}, ряди 0…{y}',
    'yin': 'інь', 'qing': 'цин', 'km': 'км', 'km2': 'км²',
    'panel.note': 'Кожна клітинка відкривається окремою сторінкою за своєю адресою, наприклад {link}. Утримуйте палець або кнопку миші на карті, щоб побачити межі клітинки.',
    'legend.geology': 'Геологія (кнопка «Г» на карті)',
    'legend.deposits': 'Родовища',
    'legend.water': 'вода',
    'hover': '{code} · клітинка x {x}, ряд {y} · {kind}',
    'kind.land': 'суходіл', 'kind.water': 'вода', 'kind.outside': 'за краєм карти',

    'title.cell': 'World of Rulers — клітинка', 'title.cellCode': 'World of Rulers — клітинка {code}',
    'title.bad': 'World of Rulers — невірна адреса клітинки',
    'back.title': 'Загальна карта', 'back.btn': '← Загальна карта',
    'mini.aria': 'Міні-карта: клітинка й сусіди',
    'copy': 'Скопіювати посилання', 'copied': 'Скопійовано', 'copy.prompt': 'Посилання на клітинку',
    'tools': 'Перехід і відстань',
    'dist.label': 'Відстань до клітинки', 'dist.ph': 'код клітинки', 'dist.btn': 'Рахувати',
    'keys': 'Клавіші: ← → — захід/схід, ↑ ↓ — північний схід/південний захід (із Shift — північний захід/південний схід), або Q W A D Z X.',
    'loading.cell': 'Завантаження клітинки…',
    'tab.info': 'Відомості', 'tab.near': 'Околиці',
    'units.h': 'Вибрані юніти', 'units.none': 'Юнітів не вибрано.',
    'act.aria': 'Дії', 'act.none': 'Виберіть юнітів, щоб виконувати дії.',
    'err.notFound': 'Клітинку не знайдено.',
    'err.hint': 'Адреса клітинки: <code>/map/XXXXX[E|W]YYYYY[N|S]</code> — п’ять цифр і напрямок по кожній осі, в інях від південно-західного кута материка.',
    'err.extra': 'Зайві частини в адресі клітинки.',
    'err.empty': 'Порожній код клітинки. Очікується формат 00000E00000N.',
    'err.bad': '«{raw}» — невірний код клітинки. Потрібен формат XXXXX[E|W]YYYYY[N|S], наприклад 02900E01000N.',
    'err.int': 'Координати клітинки мають бути цілими числами інь.',
    'err.range': 'Координата поза форматом (не більше {max} інь за модулем).',
    'stars': 'Якість {q} з 5',
    'field.aria': 'Поле клітинки: 19 місць',
    'outside.h': 'За краєм карти',
    'outside.p': 'Материк займає гекси x від 0 до {x} і ряди y від 0 до {y}. Тут лише відкрите море.',
    'bank': 'берег: {name}', 'elev.from': 'висота від {a} інь', 'elev.range': 'висота {a}–{b} інь',
    'noQuality': 'Якість не оцінюється.',
    'mining': 'Видобуток: ',
    'domain.size': '{n} {cells}, {area} цин',
    'continent.area': '{qing} цин',
    'noDomain': 'Клітинка не входить до жодного домену.',
    'dist.out': 'До {link}:<br>по гексах — <b>{steps} інь</b>, по прямій — <b>{line} інь</b><br><span class="hint">≈ {km1} км і {km2} км</span>',
    'pl.cell': { one: 'клітинка', few: 'клітинки', many: 'клітинок', other: 'клітинки' },
    'pl.hex': { one: 'гекс', few: 'гекси', many: 'гексів', other: 'гекса' },
    'pl.tree': { one: 'дерево', few: 'дерева', many: 'дерев', other: 'дерева' },
    'trees.climate': 'Росте від {a} до {b} °C.',
    'pl.domain': { one: 'домен', few: 'домени', many: 'доменів', other: 'домену' },

    'surface.plain': 'рівнина', 'surface.meadow': 'луг', 'surface.steppe': 'степ', 'surface.marsh': 'болото', 'surface.sand': 'пісок', 'surface.rock': 'скелі', 'surface.coast': 'узбережжя', 'surface.bank': 'берег', 'surface.drybed': 'сухе русло',
    'geo.granite': 'граніт', 'geo.basalt': 'базальт', 'geo.limestone': 'вапняк', 'geo.sandstone': 'пісковик', 'geo.slate': 'сланець', 'geo.marble': 'мармур', 'geo.clay': 'глина', 'geo.alluvium': 'алювій (пісок і галька)', 'geo.peat': 'торф',
    'res.stone': 'камінь', 'res.iron': 'залізна руда', 'res.copper': 'мідна руда', 'res.tin': 'олов’яна руда', 'res.lead': 'свинцева руда', 'res.silver': 'срібна руда', 'res.gold': 'золото', 'res.coal': 'кам’яне вугілля', 'res.salt': 'сіль', 'res.clay': 'глина', 'res.sand': 'пісок', 'res.gravel': 'гравій', 'res.peat': 'торф', 'res.guano': 'гуано',
    'terrain.plain': 'Рівнина', 'terrain.meadow': 'Луг', 'terrain.steppe': 'Степ', 'terrain.marsh': 'Болото', 'terrain.sand': 'Пісок', 'terrain.rock': 'Скелі', 'terrain.river': 'Річка', 'terrain.lake': 'Озеро', 'terrain.sea': 'Море', 'terrain.coast': 'Узбережжя', 'terrain.bank': 'Берег', 'terrain.drybed': 'Сухе русло',
    // описания поверхностей — перевод текстов автора игры (21.12.2026) с русского
    'text.plain': 'Рівнина: простора відносно рівна місцевість, зазвичай розташована невисоко; часто трапляється біля річок і узбереж.',
    'text.meadow': 'Луг: місцевість із переважанням багаторічних трав і помірною вологістю.',
    'text.steppe': 'Степ: трав’яна екосистема, де переважають рослини, пристосовані до сухих умов.',
    'text.marsh': 'Болото: ділянка, де ґрунт постійно або періодично насичений водою, ростуть болотні рослини й може накопичуватися торф.',
    'text.sand': 'Пісок: природні дрібні уламки гірських порід розміром приблизно 0,0625–2 мм.',
    'text.rock': 'Кам’яниста місцевість із виходами корінної породи. Землеробство неможливе, зате тут зручно ламати камінь і шукати руду.',
    'text.river': 'Річка: природний потік поверхневої води, що рухається руслом і впадає в більшу водойму або зливається з іншою річкою.',
    'text.lake': 'Озеро: внутрішня водойма в заглибині суходолу, що не має прямого зв’язку з океаном.',
    'text.sea': 'Море: велика солона водойма, частина океанічної системи.',
    'text.coast': 'Морське узбережжя: смуга суходолу біля моря, на яку впливають хвилі, течії та припливи.',
    'text.bank': 'Берег: межа річки або озера із суходолом.',
    'text.drybed': 'Сухе русло: русло річки, яке пересохло.',
    'text.granite': 'Гранітні гори: гори, складені переважно гранітом — твердою крупнозернистою магматичною породою.',
    'text.basalt': 'Базальтові гори: гори з базальту — щільної темної вулканічної породи; потоки базальтової лави можуть утворювати великі плато.',
    'text.limestone': 'Вапнякові гори: гори з осадового вапняку; у таких породах можуть утворюватися карстові форми, наприклад печери.',
    'text.sandstone': 'Пісковикові гори: гори з пісковику — осадової породи, утвореної зі зцементованих піщинок.',
    'text.marble': 'Мармуровий кар’єр: відкрите місце видобутку мармуру. Мармур утворюється з вапняку або доломіту під дією метаморфізму.',
    'text.clay': 'Глина: дрібнозерниста природна порода з частинок, менших за 0,002 мм; у вологому стані пластична, після випалу твердне.',
    'surface.granite': 'гранітні гори', 'surface.basalt': 'базальтові гори', 'surface.limestone': 'вапнякові гори', 'surface.sandstone': 'пісковикові гори', 'surface.marble': 'мармуровий кар’єр',
    'terrain.granite': 'Гранітні гори', 'terrain.basalt': 'Базальтові гори', 'terrain.limestone': 'Вапнякові гори', 'terrain.sandstone': 'Пісковикові гори', 'terrain.marble': 'Мармуровий кар’єр', 'terrain.clay': 'Глина', 'surface.clay': 'глина',
    'res.granite': 'граніт', 'res.basalt': 'базальт', 'res.limestone': 'вапняк', 'res.sandstone': 'пісковик', 'res.marble': 'мармур',
    'use.plough': 'Оранка', 'use.pasture': 'Пасовище', 'use.bees': 'Бджільництво', 'use.horses': 'Конярство', 'use.forage': 'Збиральництво', 'use.peat': 'Торф', 'use.reed': 'Очерет', 'use.sanddig': 'Видобуток піску', 'use.claydig': 'Видобуток глини', 'use.quarry': 'Каменоломня', 'use.mine': 'Рудник', 'use.fishing': 'Рибальство', 'use.mill': 'Водяний млин', 'use.sailing': 'Мореплавство',
    'weather.sun': 'Яскраве сонце', 'weather.clear': 'Ясно', 'weather.partly': 'Мінлива хмарність', 'weather.cloudy': 'Хмарно', 'weather.fog': 'Туман', 'weather.rain': 'Дощ', 'weather.storm': 'Гроза', 'weather.snow': 'Сніг',
  },
  ru: {
    'brand.sub': 'карта материка',
    'lang.title': 'Language · Мова · Язык',
    'title.map': 'World of Rulers — карта материка',
    'menu.title': 'Сведения о карте',
    'loading.map': 'Загрузка карты…',
    'goto.label': 'Открыть клетку',
    'goto.btn': 'Открыть',
    'help.map': 'Клетка — гекс; центры соседних клеток — 1 инь (引 ≈ 33,33 м).<br>Перетаскивание — сдвиг, колесо или щипок — плавный масштаб, касание или клик по клетке — открыть её страницу.<br>Удержание на клетке показывает её границы; не отпуская, можно довести рамку до нужной клетки и отпустить. Если клетки мелкие, касание сначала приближает карту.',
    'zoom.in': 'Приблизить', 'zoom.out': 'Отдалить', 'zoom.fit': 'Весь материк', 'zoom.geo': 'Слой геологии', 'zoom.geoKey': 'Г',
    'continent': 'Материк', 'width': 'Ширина', 'height': 'Высота', 'area': 'Площадь', 'landCells': 'Клеток суши', 'cells': 'Клетки',
    'cellsRange': 'x 0…{x}, ряды 0…{y}',
    'yin': 'иней', 'qing': 'цин', 'km': 'км', 'km2': 'км²',
    'panel.note': 'Каждая клетка открывается отдельной страницей по своему адресу, например {link}. Удерживайте палец или кнопку мыши на карте, чтобы увидеть границы клетки.',
    'legend.geology': 'Геология (кнопка «Г» на карте)',
    'legend.deposits': 'Месторождения',
    'legend.water': 'вода',
    'hover': '{code} · клетка x {x}, ряд {y} · {kind}',
    'kind.land': 'суша', 'kind.water': 'вода', 'kind.outside': 'за краем карты',

    'title.cell': 'World of Rulers — клетка', 'title.cellCode': 'World of Rulers — клетка {code}',
    'title.bad': 'World of Rulers — неверный адрес клетки',
    'back.title': 'Общая карта', 'back.btn': '← Общая карта',
    'mini.aria': 'Мини-карта: клетка и соседи',
    'copy': 'Скопировать ссылку', 'copied': 'Скопировано', 'copy.prompt': 'Ссылка на клетку',
    'tools': 'Переход и расстояние',
    'dist.label': 'Расстояние до клетки', 'dist.ph': 'код клетки', 'dist.btn': 'Считать',
    'keys': 'Клавиши: ← → — запад/восток, ↑ ↓ — северо-восток/юго-запад (с Shift — северо-запад/юго-восток), или Q W A D Z X.',
    'loading.cell': 'Загрузка клетки…',
    'tab.info': 'Сведения', 'tab.near': 'Окрестности',
    'units.h': 'Выбранные юниты', 'units.none': 'Юниты не выбраны.',
    'act.aria': 'Действия', 'act.none': 'Выберите юнитов для выполнения действий.',
    'err.notFound': 'Клетка не найдена.',
    'err.hint': 'Адрес клетки: <code>/map/XXXXX[E|W]YYYYY[N|S]</code> — пять цифр и направление по каждой оси, в инях от юго-западного угла материка.',
    'err.extra': 'Лишние части в адресе клетки.',
    'err.empty': 'Пустой код клетки. Ожидается формат 00000E00000N.',
    'err.bad': '«{raw}» — неверный код клетки. Нужен формат XXXXX[E|W]YYYYY[N|S], например 02900E01000N.',
    'err.int': 'Координаты клетки должны быть целыми числами иней.',
    'err.range': 'Координата вне формата (не больше {max} иней по модулю).',
    'stars': 'Качество {q} из 5',
    'field.aria': 'Поле клетки: 19 мест',
    'outside.h': 'За краем карты',
    'outside.p': 'Материк занимает гексы x от 0 до {x} и ряды y от 0 до {y}. Здесь только открытое море.',
    'bank': 'берег: {name}', 'elev.from': 'высота от {a} иней', 'elev.range': 'высота {a}–{b} иней',
    'noQuality': 'Качество не оценивается.',
    'mining': 'Добыча: ',
    'domain.size': '{n} {cells}, {area} цин',
    'continent.area': '{qing} цин',
    'noDomain': 'Клетка не входит ни в один домен.',
    'dist.out': 'До {link}:<br>по гексам — <b>{steps} иней</b>, по прямой — <b>{line} иней</b><br><span class="hint">≈ {km1} км и {km2} км</span>',
    'pl.cell': { one: 'клетка', few: 'клетки', many: 'клеток', other: 'клетки' },
    'pl.hex': { one: 'гекс', few: 'гекса', many: 'гексов', other: 'гекса' },
    'pl.tree': { one: 'дерево', few: 'дерева', many: 'деревьев', other: 'дерева' },
    'trees.climate': 'Растёт от {a} до {b} °C.',
    'pl.domain': { one: 'домен', few: 'домена', many: 'доменов', other: 'домена' },

    'surface.plain': 'равнина', 'surface.meadow': 'луг', 'surface.steppe': 'степь', 'surface.marsh': 'болото', 'surface.sand': 'песок', 'surface.rock': 'скалы', 'surface.coast': 'побережье', 'surface.bank': 'берег', 'surface.drybed': 'сухое русло',
    'geo.granite': 'гранит', 'geo.basalt': 'базальт', 'geo.limestone': 'известняк', 'geo.sandstone': 'песчаник', 'geo.slate': 'сланец', 'geo.marble': 'мрамор', 'geo.clay': 'глина', 'geo.alluvium': 'аллювий (песок и галька)', 'geo.peat': 'торф',
    'res.stone': 'камень', 'res.iron': 'железная руда', 'res.copper': 'медная руда', 'res.tin': 'оловянная руда', 'res.lead': 'свинцовая руда', 'res.silver': 'серебряная руда', 'res.gold': 'золото', 'res.coal': 'каменный уголь', 'res.salt': 'соль', 'res.clay': 'глина', 'res.sand': 'песок', 'res.gravel': 'гравий', 'res.peat': 'торф', 'res.guano': 'гуано',
    'terrain.plain': 'Равнина', 'terrain.meadow': 'Луг', 'terrain.steppe': 'Степь', 'terrain.marsh': 'Болото', 'terrain.sand': 'Песок', 'terrain.rock': 'Скалы', 'terrain.river': 'Река', 'terrain.lake': 'Озеро', 'terrain.sea': 'Море', 'terrain.coast': 'Побережье', 'terrain.bank': 'Берег', 'terrain.drybed': 'Сухое русло',
    // описания поверхностей — тексты автора игры (21.12.2026, по статьям китайской Википедии), без изменений
    'text.plain': 'Равнина: обширная относительно ровная местность, обычно расположенная невысоко; часто встречается у рек и побережий.',
    'text.meadow': 'Луг: местность с преобладанием многолетних трав и умеренной влажностью.',
    'text.steppe': 'Степь: травяная экосистема, где преобладают растения, приспособленные к сухим условиям.',
    'text.marsh': 'Болото: участок, где почва постоянно или периодически насыщена водой, растут болотные растения и может накапливаться торф.',
    'text.sand': 'Песок: природные мелкие обломки горных пород размером примерно 0,0625–2 мм.',
    'text.rock': 'Каменистая местность с выходами коренной породы. Земледелие невозможно, но здесь удобно ломать камень и искать руду.',
    'text.river': 'Река: естественный поток поверхностной воды, который движется по руслу и впадает в более крупный водоём или сливается с другой рекой.',
    'text.lake': 'Озеро: внутренний водоём в углублении суши, не имеющий прямой связи с океаном.',
    'text.sea': 'Море: крупный солёный водоём, часть океанической системы.',
    'text.coast': 'Морское побережье: полоса суши у моря, на которую воздействуют волны, течения и приливы.',
    'text.bank': 'Берег: граница реки или озера с сушей.',
    'text.drybed': 'Сухое русло: русло реки, которое пересохло.',
    'text.granite': 'Гранитные горы: горы, сложенные преимущественно гранитом — твёрдой крупнозернистой магматической породой.',
    'text.basalt': 'Базальтовые горы: горы из базальта — плотной тёмной вулканической породы; потоки базальтовой лавы могут образовывать большие плато.',
    'text.limestone': 'Известняковые горы: горы из осадочного известняка; в таких породах могут образовываться карстовые формы, например пещеры.',
    'text.sandstone': 'Песчаниковые горы: горы из песчаника — осадочной породы, образованной из сцементированных песчинок.',
    'text.marble': 'Мраморный карьер: открытое место добычи мрамора. Мрамор образуется из известняка или доломита под воздействием метаморфизма.',
    'text.clay': 'Глина: мелкозернистая природная порода из частиц мельче 0,002 мм; во влажном состоянии пластична, после обжига твердеет.',
    'surface.granite': 'гранитные горы', 'surface.basalt': 'базальтовые горы', 'surface.limestone': 'известняковые горы', 'surface.sandstone': 'песчаниковые горы', 'surface.marble': 'мраморный карьер',
    'terrain.granite': 'Гранитные горы', 'terrain.basalt': 'Базальтовые горы', 'terrain.limestone': 'Известняковые горы', 'terrain.sandstone': 'Песчаниковые горы', 'terrain.marble': 'Мраморный карьер', 'terrain.clay': 'Глина', 'surface.clay': 'глина',
    'res.granite': 'гранит', 'res.basalt': 'базальт', 'res.limestone': 'известняк', 'res.sandstone': 'песчаник', 'res.marble': 'мрамор',
    'use.plough': 'Вспашка', 'use.pasture': 'Пастбище', 'use.bees': 'Пчеловодство', 'use.horses': 'Коневодство', 'use.forage': 'Собирательство', 'use.peat': 'Торф', 'use.reed': 'Тростник', 'use.sanddig': 'Добыча песка', 'use.claydig': 'Добыча глины', 'use.quarry': 'Каменоломня', 'use.mine': 'Рудник', 'use.fishing': 'Рыболовство', 'use.mill': 'Водяная мельница', 'use.sailing': 'Мореплавание',
    'weather.sun': 'Яркое солнце', 'weather.clear': 'Ясно', 'weather.partly': 'Переменная облачность', 'weather.cloudy': 'Облачно', 'weather.fog': 'Туман', 'weather.rain': 'Дождь', 'weather.storm': 'Гроза', 'weather.snow': 'Снег',
  },
};
export const DICT = D;

/** Строка по ключу с подстановкой {name}. Нет перевода — английский, затем сам ключ. */
export function t(key, vars) {
  let s = D[lang][key] ?? D.en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

/** Форма слова для числа n: t-ключ с формами {one, few, many, other}. */
export function plural(n, key) {
  const forms = D[lang][key] ?? D.en[key];
  return forms[new Intl.PluralRules(locale()).select(n)] ?? forms.other;
}

/**
 * Объект-словарь с переводом на лету: named('geo', ['granite', …]).granite — название
 * на текущем языке. Ключи перечислимы, поэтому Object.entries работает как с обычным объектом.
 */
export function named(prefix, keys) {
  const o = {};
  for (const k of keys) Object.defineProperty(o, k, { enumerable: true, get: () => t(`${prefix}.${k}`) });
  return o;
}

const listeners = new Set();
/** Вызвать fn после каждой смены языка; signal (AbortSignal страницы) снимает подписку, когда игрок уходит со страницы. */
export function onLangChange(fn, signal) {
  if (signal?.aborted) return;
  listeners.add(fn);
  signal?.addEventListener('abort', () => listeners.delete(fn), { once: true });
}

export function setLang(code) {
  if (!LANGS.some((l) => l.code === code)) return;
  // выбор игрока запоминаем, даже если он совпал с языком по стране: дальше страна его не перебивает
  try { globalThis.localStorage?.setItem(KEY, code); } catch { /* приватный режим */ }
  if (code === lang) return;
  lang = code;
  if (typeof document !== 'undefined') applyStatic();
  for (const fn of listeners) fn(code);
}

/**
 * Перевести статичную разметку: data-i18n (текст), data-i18n-html, а также
 * data-i18n-title, data-i18n-placeholder, data-i18n-aria-label (атрибуты).
 */
export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const [attr, ds] of [['title', 'i18nTitle'], ['placeholder', 'i18nPlaceholder'], ['aria-label', 'i18nAriaLabel']]) {
    for (const el of root.querySelectorAll(`[data-i18n-${attr}]`)) el.setAttribute(attr, t(el.dataset[ds]));
  }
}

/**
 * Переключатель языка: каждая кнопка [data-lang-switch] (в названии его больше нет, 25.12.2026 — язык выбирают на начальной странице)
 * открывает список EN / UK / RU под собой. Один обработчик на документ: кнопки, которые
 * появятся позже (переходы между разделами без перезагрузки, js/router.js), работают сами.
 */
let langSwitchOn = false;
export function mountLangSwitch() {
  if (langSwitchOn) return;
  langSwitchOn = true;
  let menu = null, owner = null;
  const close = () => {
    if (!menu) return;
    menu.remove(); menu = null;
    owner?.setAttribute('aria-expanded', 'false'); owner = null;
  };
  const openFor = (btn) => {
    close();
    owner = btn;
    btn.setAttribute('aria-expanded', 'true');
    menu = document.createElement('div');
    menu.className = 'lang-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = LANGS.map((l) => `<button type="button" role="menuitemradio" aria-checked="${l.code === lang}" data-lang="${l.code}"><b>${l.code.toUpperCase()}</b> ${l.name}</button>`).join('');
    document.body.append(menu);
    const r = btn.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(r.left, innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${r.bottom + 4}px`;
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (!b) return;
      close();
      setLang(b.dataset.lang);
    });
    (menu.querySelector('[aria-checked="true"]') || menu.firstChild).focus({ preventScroll: true });
  };
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-lang-switch]');
    if (btn) { e.preventDefault(); if (owner === btn) close(); else openFor(btn); return; }
    if (menu && !menu.contains(e.target)) close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  addEventListener('resize', close);
  addEventListener('scroll', close, true);
  addEventListener('wor:navigate', close); // переход в другой раздел
}

/** Начальная настройка страницы: язык разметки, статичные строки, переключатель. */
export function initPage() {
  applyStatic();
  mountLangSwitch();
}
