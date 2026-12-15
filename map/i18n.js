'use strict';
// Static UI copy is keyed by its Ukrainian source text. Terrain uses stable material IDs.
const AtlasI18n=(()=>{
  const copy={
    "Океанічна безодня":["Ocean abyss", "Океаническая бездна"],
    "Відкрите море":["Open sea", "Открытое море"],
    "Мілководдя":["Shallows", "Мелководье"],
    "Узбережжя":["Coast", "Побережье"],
    "Рівнина":["Plain", "Равнина"],
    "Ліс":["Forest", "Лес"],
    "Пагорби":["Hills", "Холмы"],
    "Гори":["Mountains", "Горы"],
    "Високогір’я":["Highlands", "Высокогорье"],
    "Посушливі землі":["Drylands", "Засушливые земли"],
    "Болота":["Wetlands", "Болота"],
    "Холодний степ":["Cold steppe", "Холодная степь"],
    "суха":["dry", "сухая"],
    "помірна":["moderate", "умеренная"],
    "волога":["moist", "влажная"],
    "дуже волога":["very moist", "очень влажная"],
    "Центр ":["Center ", "Центр "],
    " гексів завширшки":[" hexes across", " гексов в ширину"],
    "Висота русла":["Riverbed elevation", "Высота русла"],
    "Глибина":["Depth", "Глубина"],
    "Висота":["Elevation", "Высота"],
    " м":[" m", " м"],
    "Посилання":["Link", "Ссылка"],
    "Показати на карті":["Show on map", "Показать на карте"],
    "ТИТУЛ":["TITLE", "ТИТУЛ"],
    "Сільська громада":["Village community", "Сельская община"],
    "Нижча знать":["Lower nobility", "Низшая знать"],
    "Середня знать":["Middle nobility", "Средняя знать"],
    "Вища знать":["High nobility", "Высшая знать"],
    "Держава":["State", "Государство"],
    "Провінція":["Province", "Провинция"],
    "Місто":["Town", "Город"],
    "Світське духовенство":["Secular clergy", "Белое духовенство"],
    "Чернецтво":["Monastic order", "Монашество"],
    "Товариство":["Society", "Общество"],
    "Союз":["Union", "Союз"],
    "Попередній титул":["Previous title", "Предыдущий титул"],
    "Наступний титул":["Next title", "Следующий титул"],
    "Закрити сторінку титулу":["Close title page", "Закрыть страницу титула"],
    "заснований ":["Founded ", "Основан "],
    "Площа":["Area", "Площадь"],
    " гекс.":[" hex", " гекс."],
    "без землі":["No land", "Без земли"],
    " суходолу)":[" land)", " суши)"],
    "Разом з васалами":["Including vassals", "Вместе с вассалами"],
    "Населення":["Population", "Население"],
    "Скарбниця":["Treasury", "Казна"],
    "Власник":["Holder", "Владелец"],
    "Сюзерен":["Liege", "Сюзерен"],
    "Союзники":["Allies", "Союзники"],
    "Торгівля з":["Trades with", "Торгует с"],
    "Межує з":["Borders", "Граничит с"],
    "Володіння":["Domain", "Владение"],
    "Осідок ":["Seat ", "Резиденция "],
    "Висоти":["Elevation range", "Высоты"],
    "Середня висота":["Mean elevation", "Средняя высота"],
    "Місцевість":["Terrain", "Местность"],
    "Ієрархія":["Hierarchy", "Иерархия"],
    "Люди":["People", "Люди"],
    "Ремесла":["Trades", "Ремёсла"],
    "Будівлі й угіддя":["Buildings and holdings", "Здания и угодья"],
    "Запаси":["Stockpiles", "Запасы"],
    "Літопис":["Chronicle", "Летопись"],
    "нічия земля":["Unclaimed land", "Ничейная земля"],
    "Скопійовано":["Copied", "Скопировано"],
    "Посилання скопійовано.":["Link copied.", "Ссылка скопирована."],
    "Посилання на гекс":["Link to hex", "Ссылка на гекс"],
    "Не вдалося завантажити карту. Спробуй оновити сторінку.":["Could not load the map. Try refreshing the page.", "Не удалось загрузить карту. Попробуй обновить страницу."],
    "Інтерактивна гексова карта світу World of Rulers.":["Interactive hex map of the World of Rulers.", "Интерактивная гексовая карта мира World of Rulers."],
    "World of Rulers · Карта світу":["World of Rulers · World map", "World of Rulers · Карта мира"],
    "World of Rulers: карта світу":["World of Rulers: world map", "World of Rulers: карта мира"],
    "КАРТОГРАФІЧНА ПАЛАТА":["CHAMBER OF CARTOGRAPHY", "КАРТОГРАФИЧЕСКАЯ ПАЛАТА"],
    "Стовпець і рядок":["Column and row", "Столбец и строка"],
    "стовпець:рядок":["column:row", "столбец:строка"],
    "До гекса":["Go to hex", "К гексу"],
    "Введи два числа від 0 до 999: 500:500.":["Enter two numbers from 0 to 999: 500:500.", "Введи два числа от 0 до 999: 500:500."],
    "Масштаб карти":["Map scale", "Масштаб карты"],
    "Увесь світ (Home)":["Entire world (Home)", "Весь мир (Home)"],
    "Увесь світ":["Entire world", "Весь мир"],
    "Гексова карта. Стрілки рухають карту, Enter вибирає центральний гекс, плюс і мінус змінюють масштаб.":["Hex map. Arrow keys pan, Enter selects the center hex, plus and minus zoom.", "Гексовая карта. Стрелки двигают карту, Enter выбирает центральный гекс, плюс и минус меняют масштаб."],
    "Відкриваємо атлас…":["Opening the atlas…", "Открываем атлас…"],
    "Пн":["N", "С"],
    "Наблизити":["Zoom in", "Приблизить"],
    "Віддалити":["Zoom out", "Отдалить"],
    "ВИБРАНИЙ ГЕКС":["SELECTED HEX", "ВЫБРАННЫЙ ГЕКС"],
    "Закрити картку":["Close hex panel", "Закрыть карточку"],
    "Вологість":["Moisture", "Влажность"],
    "Сусідні гекси":["Adjacent hexes", "Соседние гексы"],
    "Крупний план":["Close-up", "Крупный план"],
    "Мінікарта: натисни, щоб перемістити огляд":["Minimap: click to move the view", "Мини-карта: нажми, чтобы переместить обзор"],
    "Мова":["Language", "Язык"],
  };
  const materials={
    "loam":["Суглинок", "Loam", "Суглинок"],
    "clay":["Глина", "Clay", "Глина"],
    "sand":["Пісок", "Sand", "Песок"],
    "silt":["Річковий намул", "River silt", "Речной ил"],
    "peat":["Торф", "Peat", "Торф"],
    "gravel":["Гравій", "Gravel", "Гравий"],
    "rock":["Скельна порода", "Bedrock", "Скальная порода"],
    "snow":["Сніг і мерзлий ґрунт", "Snow and frozen ground", "Снег и мёрзлый грунт"],
    "chalk":["Вапняковий ґрунт", "Calcareous soil", "Известковая почва"],
    "abyss":["Океанічна безодня", "Ocean abyss", "Океаническая бездна"],
    "sea":["Відкрите море", "Open sea", "Открытое море"],
    "shelf":["Мілководдя", "Shallows", "Мелководье"],
    "river":["Річкове русло", "River channel", "Речное русло"],
  };
  const locales={uk:'uk-UA',en:'en-US',ru:'ru-RU'}, key='world-of-rulers.atlas.language';
  const valid=v=>Object.hasOwn(locales,v);
  const url=new URL(location.href);
  const explicit=url.searchParams.get('lang');
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  const language=valid(explicit)?explicit:valid(saved)?saved:'uk';
  const column=['uk','en','ru'].indexOf(language);
  const t=source=>column===0?source:copy[source]?.[column-1]??source;
  const materialLabel=id=>materials[id]?.[column]??id;
  function switchLanguage(next){
    if(!valid(next)||next===language)return;
    try{localStorage.setItem(key,next)}catch{}
    const target=new URL(location.href);
    target.searchParams.set('lang',next);
    location.assign(target);
  }
  document.documentElement.lang=language;
  document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.textContent)});
  for(const attr of ['content','title','aria-label','placeholder']){
    document.querySelectorAll('[data-i18n-'+attr+']').forEach(el=>el.setAttribute(attr,t(el.getAttribute(attr))));
  }
  const select=document.getElementById('atlas-language');
  select.value=language;
  select.hidden=false;
  const brand=document.querySelector('.brand');
  if(valid(explicit))brand.href='./index.html?lang='+language;
  return {t,language,locale:locales[language],materialLabel,switchLanguage};
})();
