// Энциклопедия: статьи. Тексты руд одобрены автором 2026-12-21 (черновик: world-of-rulers-map/ores.md).
// Модуль без DOM: строки добавляются в общий словарь i18n при импорте (тесты в node).
import { DICT } from './i18n.js';

/** Руды по порядку. Картинок пока нет: их делает автор по промптам. */
export const ORES = ['iron', 'copper', 'tin', 'lead', 'silver', 'gold'];
/** Статьи раздела: раздел -> список ключей (заголовок `<ключ>`, текст `<ключ>.text`). */
export const ARTICLES = { resources: ORES.map((k) => `ore.${k}`) };

const STRINGS = {
  "en": {
    "ore.iron.text": "Brown and red rock, heavy in the hand, smelted in a bloomery into iron for tools, nails and weapons. It is common, found in basalt, limestone and sandstone. On the map it shows as rusty orange stains on the stone.",
    "ore.iron": "Iron ore",
    "ore.copper.text": "Rock with green and blue veins, smelted into copper; copper alloyed with tin makes bronze. It is found in basalt and granite. On the map it shows as faint green and blue-green streaks on the rocks.",
    "ore.copper": "Copper ore",
    "ore.tin.text": "Dark, heavy grains in white quartz veins, from which tin is won; without tin there is no bronze. It is rare and found only in granite. On the map it shows as thin white veins with dark specks.",
    "ore.tin": "Tin ore",
    "ore.lead.text": "Grey rock with shiny little cubes, heavier than any stone; it is smelted into lead for roofs, pipes and seals. It is found in limestone, marble and granite. On the map it shows as grey veins with a dull metallic sheen.",
    "ore.lead": "Lead ore",
    "ore.silver.text": "A rare rock with black tarnish and pale sparks, mined for silver for coins and jewellery. It often lies next to lead ore, in limestone and granite. On the map it shows as dark branching smudges with a few pale dots.",
    "ore.silver": "Silver ore",
    "ore.gold.text": "White quartz veins with grains of yellow metal, and gold dust in riverbeds. The rarest ore: found in granite and as placer gold on plains by rivers. On the map it shows as barely visible yellow glints on stone or sand.",
    "ore.gold": "Gold ore"
  },
  "uk": {
    "ore.iron.text": "Бура й червона порода, важка в руці, з якої в горні виплавляють залізо для знарядь, цвяхів і зброї. Трапляється часто — у базальті, вапняку й пісковику. На мапі видає себе рудими іржавими плямами на камені.",
    "ore.iron": "Залізна руда",
    "ore.copper.text": "Порода із зеленими й синіми прожилками, з якої виплавляють мідь; сплав міді з оловом дає бронзу. Трапляється в базальті й граніті. На мапі видає себе блідими зеленими й синьо-зеленими потьоками на скелях.",
    "ore.copper": "Мідна руда",
    "ore.tin.text": "Темні важкі зерна в білих кварцових жилах, з яких отримують олово — без нього не зварити бронзу. Рідкісна й трапляється лише в граніті. На мапі видає себе тонкими білими жилами з темними цятками.",
    "ore.tin": "Олов’яна руда",
    "ore.lead.text": "Сіра порода з блискучими кубиками, важча за будь-який камінь; з неї плавлять свинець для покрівель, труб і печаток. Трапляється у вапняку, мармурі й граніті. На мапі видає себе сірими жилами з тьмяним металевим полиском.",
    "ore.lead": "Свинцева руда",
    "ore.silver.text": "Рідкісна порода з чорними нальотами й світлими іскрами, з якої видобувають срібло для монет і прикрас. Часто лежить поруч зі свинцевою рудою — у вапняку й граніті. На мапі видає себе темними гіллястими розводами з рідкими світлими цятками.",
    "ore.silver": "Срібна руда",
    "ore.gold.text": "Білі кварцові жили з крупинками жовтого металу, а ще золотий пісок у руслах. Найрідкісніша руда: трапляється в граніті й розсипом на рівнинах біля річок. На мапі видає себе ледь помітними жовтими блискітками на камені чи піску.",
    "ore.gold": "Золота руда"
  },
  "ru": {
    "ore.iron.text": "Бурая и красная порода, тяжёлая на руку, из которой в горне выплавляют железо для орудий, гвоздей и оружия. Встречается часто — в базальте, известняке и песчанике. На карте выдаёт себя рыжими ржавыми пятнами на камне.",
    "ore.iron": "Железная руда",
    "ore.copper.text": "Порода с зелёными и синими прожилками, из которой выплавляют медь; сплав меди с оловом даёт бронзу. Встречается в базальте и граните. На карте выдаёт себя бледными зелёными и сине-зелёными потёками на скалах.",
    "ore.copper": "Медная руда",
    "ore.tin.text": "Тёмные тяжёлые зёрна в белых кварцевых жилах, из которых получают олово — без него не сварить бронзу. Редка и встречается только в граните. На карте выдаёт себя тонкими белыми жилами с тёмными крапинками.",
    "ore.tin": "Оловянная руда",
    "ore.lead.text": "Серая порода с блестящими кубиками, тяжелее любого камня; из неё плавят свинец для кровель, труб и печатей. Встречается в известняке, мраморе и граните. На карте выдаёт себя серыми жилами с тусклым металлическим блеском.",
    "ore.lead": "Свинцовая руда",
    "ore.silver.text": "Редкая порода с чёрными налётами и светлыми искрами, из которой добывают серебро для монет и украшений. Часто лежит рядом со свинцовой рудой — в известняке и граните. На карте выдаёт себя тёмными ветвистыми разводами с редкими светлыми точками.",
    "ore.silver": "Серебряная руда",
    "ore.gold.text": "Белые кварцевые жилы с крупицами жёлтого металла, а ещё золотой песок в руслах. Самая редкая руда: встречается в граните и россыпью на равнинах у рек. На карте выдаёт себя едва заметными жёлтыми блёстками на камне или песке.",
    "ore.gold": "Золотая руда"
  }
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
