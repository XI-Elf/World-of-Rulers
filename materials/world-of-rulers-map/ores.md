# Руды World of Rulers: описания и промпты (черновик на одобрение, 21.12.2026)

Шесть руд: железная, медная, оловянная, свинцовая, серебряная, золотая.
Пока на клетке нет домена, руда не видна ни в карточке клетки, ни в легенде, ни значком на карте. Её можно заметить только по неприметному рисунку на карте и сравнить с картинкой в энциклопедии.

Описания пойдут в энциклопедию (раздел «Ресурсы») и в карточку клетки, когда на ней появится домен. Последнее предложение каждого описания подсказывает, как руда выглядит на карте.

---

## 1. Описания

### Железная руда

RU: Бурая и красная порода, тяжёлая на руку, из которой в горне выплавляют железо для орудий, гвоздей и оружия. Встречается часто — в базальте, известняке и песчанике. На карте выдаёт себя рыжими ржавыми пятнами на камне.

UK: Бура й червона порода, важка в руці, з якої в горні виплавляють залізо для знарядь, цвяхів і зброї. Трапляється часто — у базальті, вапняку й пісковику. На мапі видає себе рудими іржавими плямами на камені.

EN: Brown and red rock, heavy in the hand, smelted in a bloomery into iron for tools, nails and weapons. It is common, found in basalt, limestone and sandstone. On the map it shows as rusty orange stains on the stone.

### Медная руда

RU: Порода с зелёными и синими прожилками, из которой выплавляют медь; сплав меди с оловом даёт бронзу. Встречается в базальте и граните. На карте выдаёт себя бледными зелёными и сине-зелёными потёками на скалах.

UK: Порода із зеленими й синіми прожилками, з якої виплавляють мідь; сплав міді з оловом дає бронзу. Трапляється в базальті й граніті. На мапі видає себе блідими зеленими й синьо-зеленими потьоками на скелях.

EN: Rock with green and blue veins, smelted into copper; copper alloyed with tin makes bronze. It is found in basalt and granite. On the map it shows as faint green and blue-green streaks on the rocks.

### Оловянная руда

RU: Тёмные тяжёлые зёрна в белых кварцевых жилах, из которых получают олово — без него не сварить бронзу. Редка и встречается только в граните. На карте выдаёт себя тонкими белыми жилами с тёмными крапинками.

UK: Темні важкі зерна в білих кварцових жилах, з яких отримують олово — без нього не зварити бронзу. Рідкісна й трапляється лише в граніті. На мапі видає себе тонкими білими жилами з темними цятками.

EN: Dark, heavy grains in white quartz veins, from which tin is won; without tin there is no bronze. It is rare and found only in granite. On the map it shows as thin white veins with dark specks.

### Свинцовая руда

RU: Серая порода с блестящими кубиками, тяжелее любого камня; из неё плавят свинец для кровель, труб и печатей. Встречается в известняке, мраморе и граните. На карте выдаёт себя серыми жилами с тусклым металлическим блеском.

UK: Сіра порода з блискучими кубиками, важча за будь-який камінь; з неї плавлять свинець для покрівель, труб і печаток. Трапляється у вапняку, мармурі й граніті. На мапі видає себе сірими жилами з тьмяним металевим полиском.

EN: Grey rock with shiny little cubes, heavier than any stone; it is smelted into lead for roofs, pipes and seals. It is found in limestone, marble and granite. On the map it shows as grey veins with a dull metallic sheen.

### Серебряная руда

RU: Редкая порода с чёрными налётами и светлыми искрами, из которой добывают серебро для монет и украшений. Часто лежит рядом со свинцовой рудой — в известняке и граните. На карте выдаёт себя тёмными ветвистыми разводами с редкими светлыми точками.

UK: Рідкісна порода з чорними нальотами й світлими іскрами, з якої видобувають срібло для монет і прикрас. Часто лежить поруч зі свинцевою рудою — у вапняку й граніті. На мапі видає себе темними гіллястими розводами з рідкими світлими цятками.

EN: A rare rock with black tarnish and pale sparks, mined for silver for coins and jewellery. It often lies next to lead ore, in limestone and granite. On the map it shows as dark branching smudges with a few pale dots.

### Золотая руда

RU: Белые кварцевые жилы с крупицами жёлтого металла, а ещё золотой песок в руслах. Самая редкая руда: встречается в граните и россыпью на равнинах у рек. На карте выдаёт себя едва заметными жёлтыми блёстками на камне или песке.

UK: Білі кварцові жили з крупинками жовтого металу, а ще золотий пісок у руслах. Найрідкісніша руда: трапляється в граніті й розсипом на рівнинах біля річок. На мапі видає себе ледь помітними жовтими блискітками на камені чи піску.

EN: White quartz veins with grains of yellow metal, and gold dust in riverbeds. The rarest ore: found in granite and as placer gold on plains by rivers. On the map it shows as barely visible yellow glints on stone or sand.

---

## 2. Промпты текстур

Три картинки на каждую руду:
- **Карта:** рисунок руды для общей карты. Только сами пятна или жилы на ровном сером фоне (50% серого). Игра наложит его поверх той породы, где лежит руда (базальт, гранит, равнина…), серый фон станет невидимым, останутся только неприметные следы руды. Поэтому одна картинка подойдёт к любой породе. 1026×1533, как текстуры камня.
- **Мини-карта:** то же, но крупнее и проще, чтобы читалось в маленьком гексе. Тоже на сером фоне.
- **Фото гекса:** фото для страницы клетки, 1536×1024. Показывается только когда на клетке есть домен (иначе оно выдало бы руду). Его же можно поставить в энциклопедию.

Промпты на английском: генераторы понимают его лучше.

### Железная руда

Карта:
```
Seamless tileable top-down overlay texture for a strategy game map, viewed straight from above, faint irregular rusty orange and reddish-brown stains and streaks like weathered iron oxide on rock, soft blotchy edges, sparse and subtle, the stains cover about a quarter of the area, everything else is flat uniform neutral 50% grey background, no rock detail, no shadows, no objects, no text, portrait 1026x1533
```
Мини-карта:
```
Seamless tileable top-down overlay texture for a small minimap, a few large soft rusty orange blotches, low detail, simple shapes, on a flat uniform neutral 50% grey background, no shadows, no objects, no text, portrait 1026x1533
```
Фото гекса:
```
Realistic landscape photograph of an iron ore outcrop on a rocky hillside, close view of the ground from a slight downward angle, rust-red and orange-brown weathered rock (gossan), heavy dark red-brown lumps of hematite and limonite, ochre-stained soil and gravel, overcast daylight, natural muted colors, no sky, no people, no buildings, no tools, no text, landscape 1536x1024
```

### Медная руда

Карта:
```
Seamless tileable top-down overlay texture for a strategy game map, viewed straight from above, faint thin green and blue-green streaks and crusty patches like malachite and azurite staining on rock, following hairline cracks, sparse and subtle, covering about a fifth of the area, everything else is flat uniform neutral 50% grey background, no rock detail, no shadows, no objects, no text, portrait 1026x1533
```
Мини-карта:
```
Seamless tileable top-down overlay texture for a small minimap, a few soft pale green and teal streaks, low detail, simple shapes, on a flat uniform neutral 50% grey background, no shadows, no objects, no text, portrait 1026x1533
```
Фото гекса:
```
Realistic landscape photograph of a copper ore outcrop in a rocky mountain slope, close view of the ground from a slight downward angle, grey and dark rock with bright green malachite crusts and blue azurite stains running along cracks, green-tinted gravel, overcast daylight, natural muted colors, no sky, no people, no buildings, no tools, no text, landscape 1536x1024
```

### Оловянная руда

Карта:
```
Seamless tileable top-down overlay texture for a strategy game map, viewed straight from above, a few thin pale white quartz veins crossing at different angles with tiny dark brown-black specks along them, very sparse and subtle, everything else is flat uniform neutral 50% grey background, no rock detail, no shadows, no objects, no text, portrait 1026x1533
```
Мини-карта:
```
Seamless tileable top-down overlay texture for a small minimap, two or three soft pale white lines with a few dark dots, low detail, simple shapes, on a flat uniform neutral 50% grey background, no shadows, no objects, no text, portrait 1026x1533
```
Фото гекса:
```
Realistic landscape photograph of a tin ore outcrop in granite, close view of the ground from a slight downward angle, pinkish-grey granite cut by white quartz veins studded with dark brown-black cassiterite crystals, heavy dark pebbles in the gravel, overcast daylight, natural muted colors, no sky, no people, no buildings, no tools, no text, landscape 1536x1024
```

### Свинцовая руда

Карта:
```
Seamless tileable top-down overlay texture for a strategy game map, viewed straight from above, faint narrow veins of dull lead-grey with a slight metallic sheen and small blocky crystal shapes, bordered by thin whitish crust, sparse and subtle, everything else is flat uniform neutral 50% grey background, no rock detail, no shadows, no objects, no text, portrait 1026x1533
```
Мини-карта:
```
Seamless tileable top-down overlay texture for a small minimap, a few soft darker grey bands with pale edges, low detail, simple shapes, on a flat uniform neutral 50% grey background, no shadows, no objects, no text, portrait 1026x1533
```
Фото гекса:
```
Realistic landscape photograph of a lead ore outcrop in pale limestone, close view of the ground from a slight downward angle, veins of shiny lead-grey cubic galena crystals in white calcite, weathered whitish crust around them, broken heavy grey lumps in the rubble, overcast daylight, natural muted colors, no sky, no people, no buildings, no tools, no text, landscape 1536x1024
```

### Серебряная руда

Карта:
```
Seamless tileable top-down overlay texture for a strategy game map, viewed straight from above, faint dark charcoal branching smudges like tarnish and fern-like dendrites on rock, with a few tiny pale silvery dots, very sparse and subtle, everything else is flat uniform neutral 50% grey background, no rock detail, no shadows, no objects, no text, portrait 1026x1533
```
Мини-карта:
```
Seamless tileable top-down overlay texture for a small minimap, a few soft dark branching marks with one or two pale dots, low detail, simple shapes, on a flat uniform neutral 50% grey background, no shadows, no objects, no text, portrait 1026x1533
```
Фото гекса:
```
Realistic landscape photograph of a silver ore vein in a rocky slope, close view of the ground from a slight downward angle, white quartz and grey rock with black tarnished silver-bearing streaks, thin wiry native silver glinting in a crack, dark sooty patches, overcast daylight, natural muted colors, no sky, no people, no buildings, no tools, no text, landscape 1536x1024
```

### Золотая руда

Карта:
```
Seamless tileable top-down overlay texture for a strategy game map, viewed straight from above, very sparse tiny warm yellow glints and a few thin faint whitish quartz threads, scattered unevenly in small clusters, extremely subtle, everything else is flat uniform neutral 50% grey background, no rock detail, no shadows, no objects, no text, portrait 1026x1533
```
Мини-карта:
```
Seamless tileable top-down overlay texture for a small minimap, a few small soft yellow specks in two or three clusters, low detail, on a flat uniform neutral 50% grey background, no shadows, no objects, no text, portrait 1026x1533
```
Фото гекса:
```
Realistic landscape photograph of a gold-bearing quartz vein and a gravel stream bed below it, close view from a slight downward angle, milky white quartz with small irregular specks and flakes of yellow gold, dark wet sand with a few tiny gold grains, overcast daylight, natural muted colors, no sky, no people, no buildings, no tools, no text, landscape 1536x1024
```
