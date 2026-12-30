# Промпты: деревья (World of Rulers, 22.12.2026)

На каждое дерево 7 стадий, на каждую стадию три картинки:
- **Карта:** слой поверх поверхности (луг, равнина и т.д.). Вид строго сверху, только деревья, фон прозрачный. Бесшовная плитка 1026×1533; одна плитка ≈ 4 гекса в ширину и 6 в высоту, гекс ≈ 256 пикселей. Размер крон в промпте задан в пикселях под этот масштаб.
- **Мини-карта:** то же, крупнее и проще. Тоже прозрачный фон, 1026×1533.
- **Фото клетки:** фото для страницы клетки, 1536×1024.

Стадии 1–6 — как в Lands of Lords (Saplings, Young, Medium, Mature, High, Ancient); 7-я — мёртвые деревья без листьев и хвои.

Если генератор не умеет прозрачный фон, пусть рисует на чисто белом — фон уберу скриптом, как у руд.

Имя файла: `<дерево>_<стадия>_<вид>.png`, например `oak_4_mature_map.png`. Картинки — в папку своего дерева в «Деревья».

Что я выбрал сам (можно поменять): листва летняя; кедр — ливанский, как в Lands of Lords (не сибирский/европейский); каштан — съедобный, как там же (не конский); в Lands of Lords у каждой стадии ещё 5 вариантов густоты — здесь густота задана самой стадией.

| № | Стадия | Ключ |
|---|---|---|
| 1 | Ростки | sapling |
| 2 | Молодые | young |
| 3 | Средние | medium |
| 4 | Зрелые | mature |
| 5 | Высокие | high |
| 6 | Вековые | ancient |
| 7 | Мёртвые | dead |

| Дерево | Папка на Диске | Ключ |
|---|---|---|
| Дуб | Дуб | oak |
| Берёза | Береза | birch |
| Бук | Бук | beech |
| Ясень | Ясен | ash |
| Клён | Клен | maple |
| Липа | Липа | linden |
| Ольха | Вільха | alder |
| Ива | Верба | willow |
| Тополь | Тополя | poplar |
| Сосна | Сосна | pine |
| Ель | Ялина | spruce |
| Пихта | Ялиця | fir |
| Лиственница | Модрина | larch |
| Кедр | Кедр | cedar |
| Можжевельник | Ялівець | juniper |
| Яблоня | Яблуня | apple |
| Груша | Груша | pear |
| Вишня | Вишня | cherry |
| Каштан | Каштан | chestnut |
| Лещина | Ліщина | hazel |
| Грецкий орех | Волоський горіх | walnut |
| Абрикос | Абрикос | apricot |
| Слива | Слива | plum |

## Дуб (Дуб, `oak`)

### 1. Ростки

Карта — `oak_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted oak seedlings, each a tiny cluster of first leaves: a pair of deeply lobed oak leaves on a short stem beside a split acorn, each crown 9 to 22 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `oak_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted oak seedlings, each a tiny cluster of first leaves: a pair of deeply lobed oak leaves on a short stem beside a split acorn, drawn larger and simpler, each crown 11 to 29 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `oak_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted oak seedlings only a few centimetres high, a pair of deeply lobed oak leaves on a short stem beside a split acorn, among grass and old leaf litter, the camera low and close, open oak woodland with grass between the trees, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `oak_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young oak saplings with thin small crowns of dark green deeply lobed leaves, each crown 33 to 61 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `oak_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young oak saplings with thin small crowns of dark green deeply lobed leaves, drawn larger and simpler, each crown 43 to 79 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `oak_2_young_photo.png`:
```
Realistic landscape photograph of young oak saplings from knee to head height with thin stems and small crowns of dark green deeply lobed leaves, a sparse young growth on open ground, open oak woodland with grass between the trees, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `oak_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized oak trees, broad rounded crowns built of many lumpy clusters of dark green lobed leaves, each crown 77 to 121 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `oak_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized oak trees, broad rounded crowns built of many lumpy clusters of dark green lobed leaves, drawn larger and simpler, each crown 100 to 157 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `oak_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized oak trees about eight to twelve metres tall, slim trunks with thick deeply furrowed grey-brown bark, crowns of dark green deeply lobed leaves, open oak woodland with grass between the trees, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `oak_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature oak trees, broad rounded crowns built of many lumpy clusters of dark green lobed leaves, each crown 132 to 187 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `oak_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature oak trees, broad rounded crowns built of many lumpy clusters of dark green lobed leaves, drawn larger and simpler, each crown 172 to 243 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `oak_4_mature_photo.png`:
```
Realistic landscape photograph of a mature oak wood, full-grown trees with straight trunks and thick deeply furrowed grey-brown bark, crowns of dark green deeply lobed leaves, open oak woodland with grass between the trees, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `oak_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed oak forest canopy, broad rounded crowns built of many lumpy clusters of dark green lobed leaves, each crown 187 to 253 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `oak_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed oak forest canopy, broad rounded crowns built of many lumpy clusters of dark green lobed leaves, drawn larger and simpler, each crown 243 to 329 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `oak_5_high_photo.png`:
```
Realistic landscape photograph of a tall oak forest with high trunks and thick deeply furrowed grey-brown bark, a closed canopy of dark green deeply lobed leaves far overhead, shaded forest floor, open oak woodland with grass between the trees, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `oak_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth oak forest of a few huge irregular crowns, enormous spreading crowns on heavy gnarled crooked limbs, one or two fallen giant trunks lying in the gaps, each crown 253 to 352 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `oak_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth oak forest of a few huge irregular crowns, enormous spreading crowns on heavy gnarled crooked limbs, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 329 to 458 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `oak_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth oak forest, huge old trunks with thick deeply furrowed grey-brown bark, enormous spreading crowns on heavy gnarled crooked limbs, moss, a fallen giant trunk, dim light under the canopy, open oak woodland with grass between the trees, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `oak_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead oak trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thick crooked limbs with broken stubs, a few fallen grey trunks, each crown 132 to 220 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `oak_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead oak trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thick crooked limbs with broken stubs, a few fallen grey trunks, drawn larger and simpler, each crown 172 to 286 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `oak_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead oak trees, no leaves or needles at all, bare grey weathered branches, thick crooked limbs with broken stubs, broken tops, peeling bark, fallen dead trunks on the ground, open oak woodland with grass between the trees, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Берёза (Береза, `birch`)

### 1. Ростки

Карта — `birch_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted birch seedlings, each a tiny cluster of first leaves: tiny serrated triangular leaves on a thread-thin reddish stem, each crown 6 to 16 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `birch_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted birch seedlings, each a tiny cluster of first leaves: tiny serrated triangular leaves on a thread-thin reddish stem, drawn larger and simpler, each crown 8 to 21 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `birch_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted birch seedlings only a few centimetres high, tiny serrated triangular leaves on a thread-thin reddish stem, among grass and old leaf litter, the camera low and close, a bright birch grove with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `birch_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young birch saplings with thin small crowns of small light green serrated leaves on fine drooping twigs, each crown 24 to 44 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `birch_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young birch saplings with thin small crowns of small light green serrated leaves on fine drooping twigs, drawn larger and simpler, each crown 31 to 57 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `birch_2_young_photo.png`:
```
Realistic landscape photograph of young birch saplings from knee to head height with thin stems and small crowns of small light green serrated leaves on fine drooping twigs, a sparse young growth on open ground, a bright birch grove with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `birch_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized birch trees, small light airy crowns of fine drooping twigs with small fresh green leaves, each crown 56 to 88 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `birch_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized birch trees, small light airy crowns of fine drooping twigs with small fresh green leaves, drawn larger and simpler, each crown 73 to 114 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `birch_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized birch trees about eight to twelve metres tall, slim trunks with white bark with black horizontal marks, crowns of small light green serrated leaves on fine drooping twigs, a bright birch grove with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `birch_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature birch trees, small light airy crowns of fine drooping twigs with small fresh green leaves, each crown 96 to 136 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `birch_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature birch trees, small light airy crowns of fine drooping twigs with small fresh green leaves, drawn larger and simpler, each crown 125 to 177 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `birch_4_mature_photo.png`:
```
Realistic landscape photograph of a mature birch wood, full-grown trees with straight trunks and white bark with black horizontal marks, crowns of small light green serrated leaves on fine drooping twigs, a bright birch grove with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `birch_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed birch forest canopy, small light airy crowns of fine drooping twigs with small fresh green leaves, each crown 136 to 184 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `birch_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed birch forest canopy, small light airy crowns of fine drooping twigs with small fresh green leaves, drawn larger and simpler, each crown 177 to 239 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `birch_5_high_photo.png`:
```
Realistic landscape photograph of a tall birch forest with high trunks and white bark with black horizontal marks, a closed canopy of small light green serrated leaves on fine drooping twigs far overhead, shaded forest floor, a bright birch grove with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `birch_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth birch forest of a few huge irregular crowns, tall loose crowns with long weeping twigs, one or two fallen giant trunks lying in the gaps, each crown 184 to 256 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `birch_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth birch forest of a few huge irregular crowns, tall loose crowns with long weeping twigs, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 239 to 333 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `birch_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth birch forest, huge old trunks with white bark with black horizontal marks, tall loose crowns with long weeping twigs, moss, a fallen giant trunk, dim light under the canopy, a bright birch grove with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `birch_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead birch trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thin white trunks with peeling white bark and fine drooping dead twigs, a few fallen grey trunks, each crown 96 to 160 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `birch_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead birch trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thin white trunks with peeling white bark and fine drooping dead twigs, a few fallen grey trunks, drawn larger and simpler, each crown 125 to 208 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `birch_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead birch trees, no leaves or needles at all, bare grey weathered branches, thin white trunks with peeling white bark and fine drooping dead twigs, broken tops, peeling bark, fallen dead trunks on the ground, a bright birch grove with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Бук (Бук, `beech`)

### 1. Ростки

Карта — `beech_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted beech seedlings, each a tiny cluster of first leaves: two broad kidney-shaped seed leaves and a first pair of small oval leaves, each crown 9 to 22 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `beech_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted beech seedlings, each a tiny cluster of first leaves: two broad kidney-shaped seed leaves and a first pair of small oval leaves, drawn larger and simpler, each crown 11 to 29 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `beech_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted beech seedlings only a few centimetres high, two broad kidney-shaped seed leaves and a first pair of small oval leaves, among grass and old leaf litter, the camera low and close, a beech forest floor of brown fallen leaves with little undergrowth, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `beech_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young beech saplings with thin small crowns of glossy oval green leaves in flat layered sprays, each crown 33 to 61 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `beech_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young beech saplings with thin small crowns of glossy oval green leaves in flat layered sprays, drawn larger and simpler, each crown 43 to 79 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `beech_2_young_photo.png`:
```
Realistic landscape photograph of young beech saplings from knee to head height with thin stems and small crowns of glossy oval green leaves in flat layered sprays, a sparse young growth on open ground, a beech forest floor of brown fallen leaves with little undergrowth, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `beech_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized beech trees, dense smooth rounded crowns of glossy oval green leaves in flat layered sprays, each crown 77 to 121 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `beech_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized beech trees, dense smooth rounded crowns of glossy oval green leaves in flat layered sprays, drawn larger and simpler, each crown 100 to 157 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `beech_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized beech trees about eight to twelve metres tall, slim trunks with smooth silver-grey bark, crowns of glossy oval green leaves in flat layered sprays, a beech forest floor of brown fallen leaves with little undergrowth, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `beech_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature beech trees, dense smooth rounded crowns of glossy oval green leaves in flat layered sprays, each crown 132 to 187 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `beech_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature beech trees, dense smooth rounded crowns of glossy oval green leaves in flat layered sprays, drawn larger and simpler, each crown 172 to 243 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `beech_4_mature_photo.png`:
```
Realistic landscape photograph of a mature beech wood, full-grown trees with straight trunks and smooth silver-grey bark, crowns of glossy oval green leaves in flat layered sprays, a beech forest floor of brown fallen leaves with little undergrowth, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `beech_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed beech forest canopy, dense smooth rounded crowns of glossy oval green leaves in flat layered sprays, each crown 187 to 253 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `beech_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed beech forest canopy, dense smooth rounded crowns of glossy oval green leaves in flat layered sprays, drawn larger and simpler, each crown 243 to 329 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `beech_5_high_photo.png`:
```
Realistic landscape photograph of a tall beech forest with high trunks and smooth silver-grey bark, a closed canopy of glossy oval green leaves in flat layered sprays far overhead, shaded forest floor, a beech forest floor of brown fallen leaves with little undergrowth, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `beech_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth beech forest of a few huge irregular crowns, huge domed crowns over massive smooth limbs, one or two fallen giant trunks lying in the gaps, each crown 253 to 352 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `beech_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth beech forest of a few huge irregular crowns, huge domed crowns over massive smooth limbs, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 329 to 458 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `beech_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth beech forest, huge old trunks with smooth silver-grey bark, huge domed crowns over massive smooth limbs, moss, a fallen giant trunk, dim light under the canopy, a beech forest floor of brown fallen leaves with little undergrowth, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `beech_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead beech trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, smooth grey trunks with bracket fungi, a few fallen grey trunks, each crown 132 to 220 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `beech_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead beech trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, smooth grey trunks with bracket fungi, a few fallen grey trunks, drawn larger and simpler, each crown 172 to 286 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `beech_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead beech trees, no leaves or needles at all, bare grey weathered branches, smooth grey trunks with bracket fungi, broken tops, peeling bark, fallen dead trunks on the ground, a beech forest floor of brown fallen leaves with little undergrowth, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Ясень (Ясен, `ash`)

### 1. Ростки

Карта — `ash_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted ash seedlings, each a tiny cluster of first leaves: a slim stem with a first small leaf made of a few pointed leaflets, each crown 8 to 20 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `ash_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted ash seedlings, each a tiny cluster of first leaves: a slim stem with a first small leaf made of a few pointed leaflets, drawn larger and simpler, each crown 10 to 26 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `ash_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted ash seedlings only a few centimetres high, a slim stem with a first small leaf made of a few pointed leaflets, among grass and old leaf litter, the camera low and close, a mixed lowland wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `ash_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young ash saplings with thin small crowns of light feathery compound leaves of many pointed leaflets, each crown 30 to 55 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `ash_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young ash saplings with thin small crowns of light feathery compound leaves of many pointed leaflets, drawn larger and simpler, each crown 39 to 72 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `ash_2_young_photo.png`:
```
Realistic landscape photograph of young ash saplings from knee to head height with thin stems and small crowns of light feathery compound leaves of many pointed leaflets, a sparse young growth on open ground, a mixed lowland wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `ash_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized ash trees, light open feathery crowns of bright green compound leaves, ground-coloured gaps showing through, each crown 70 to 110 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `ash_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized ash trees, light open feathery crowns of bright green compound leaves, ground-coloured gaps showing through, drawn larger and simpler, each crown 91 to 143 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `ash_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized ash trees about eight to twelve metres tall, slim trunks with pale grey bark with diamond-shaped ridges, crowns of light feathery compound leaves of many pointed leaflets, a mixed lowland wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `ash_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature ash trees, light open feathery crowns of bright green compound leaves, ground-coloured gaps showing through, each crown 120 to 170 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `ash_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature ash trees, light open feathery crowns of bright green compound leaves, ground-coloured gaps showing through, drawn larger and simpler, each crown 156 to 221 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `ash_4_mature_photo.png`:
```
Realistic landscape photograph of a mature ash wood, full-grown trees with straight trunks and pale grey bark with diamond-shaped ridges, crowns of light feathery compound leaves of many pointed leaflets, a mixed lowland wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `ash_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed ash forest canopy, light open feathery crowns of bright green compound leaves, ground-coloured gaps showing through, each crown 170 to 230 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `ash_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed ash forest canopy, light open feathery crowns of bright green compound leaves, ground-coloured gaps showing through, drawn larger and simpler, each crown 221 to 299 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `ash_5_high_photo.png`:
```
Realistic landscape photograph of a tall ash forest with high trunks and pale grey bark with diamond-shaped ridges, a closed canopy of light feathery compound leaves of many pointed leaflets far overhead, shaded forest floor, a mixed lowland wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `ash_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth ash forest of a few huge irregular crowns, tall open domed crowns on long upswept limbs, one or two fallen giant trunks lying in the gaps, each crown 230 to 320 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `ash_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth ash forest of a few huge irregular crowns, tall open domed crowns on long upswept limbs, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 299 to 416 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `ash_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth ash forest, huge old trunks with pale grey bark with diamond-shaped ridges, tall open domed crowns on long upswept limbs, moss, a fallen giant trunk, dim light under the canopy, a mixed lowland wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `ash_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead ash trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, pale grey upswept branches with stout thick twig tips, a few fallen grey trunks, each crown 120 to 200 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `ash_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead ash trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, pale grey upswept branches with stout thick twig tips, a few fallen grey trunks, drawn larger and simpler, each crown 156 to 260 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `ash_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead ash trees, no leaves or needles at all, bare grey weathered branches, pale grey upswept branches with stout thick twig tips, broken tops, peeling bark, fallen dead trunks on the ground, a mixed lowland wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Клён (Клен, `maple`)

### 1. Ростки

Карта — `maple_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted maple seedlings, each a tiny cluster of first leaves: two long strap-like seed leaves and a first pair of small lobed leaves, a winged seed lying nearby, each crown 8 to 19 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `maple_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted maple seedlings, each a tiny cluster of first leaves: two long strap-like seed leaves and a first pair of small lobed leaves, a winged seed lying nearby, drawn larger and simpler, each crown 10 to 25 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `maple_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted maple seedlings only a few centimetres high, two long strap-like seed leaves and a first pair of small lobed leaves, a winged seed lying nearby, among grass and old leaf litter, the camera low and close, a mixed broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `maple_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young maple saplings with thin small crowns of broad five-lobed bright green leaves, each crown 28 to 52 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `maple_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young maple saplings with thin small crowns of broad five-lobed bright green leaves, drawn larger and simpler, each crown 37 to 68 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `maple_2_young_photo.png`:
```
Realistic landscape photograph of young maple saplings from knee to head height with thin stems and small crowns of broad five-lobed bright green leaves, a sparse young growth on open ground, a mixed broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `maple_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized maple trees, round dense crowns of broad five-lobed bright green leaves, each crown 66 to 104 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `maple_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized maple trees, round dense crowns of broad five-lobed bright green leaves, drawn larger and simpler, each crown 86 to 136 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `maple_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized maple trees about eight to twelve metres tall, slim trunks with grey finely ridged bark, crowns of broad five-lobed bright green leaves, a mixed broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `maple_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature maple trees, round dense crowns of broad five-lobed bright green leaves, each crown 114 to 162 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `maple_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature maple trees, round dense crowns of broad five-lobed bright green leaves, drawn larger and simpler, each crown 148 to 210 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `maple_4_mature_photo.png`:
```
Realistic landscape photograph of a mature maple wood, full-grown trees with straight trunks and grey finely ridged bark, crowns of broad five-lobed bright green leaves, a mixed broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `maple_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed maple forest canopy, round dense crowns of broad five-lobed bright green leaves, each crown 162 to 218 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `maple_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed maple forest canopy, round dense crowns of broad five-lobed bright green leaves, drawn larger and simpler, each crown 210 to 284 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `maple_5_high_photo.png`:
```
Realistic landscape photograph of a tall maple forest with high trunks and grey finely ridged bark, a closed canopy of broad five-lobed bright green leaves far overhead, shaded forest floor, a mixed broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `maple_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth maple forest of a few huge irregular crowns, wide rounded crowns on thick forked limbs, one or two fallen giant trunks lying in the gaps, each crown 218 to 304 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `maple_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth maple forest of a few huge irregular crowns, wide rounded crowns on thick forked limbs, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 284 to 395 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `maple_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth maple forest, huge old trunks with grey finely ridged bark, wide rounded crowns on thick forked limbs, moss, a fallen giant trunk, dim light under the canopy, a mixed broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `maple_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead maple trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, regularly forked opposite branching, a few fallen grey trunks, each crown 114 to 190 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `maple_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead maple trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, regularly forked opposite branching, a few fallen grey trunks, drawn larger and simpler, each crown 148 to 247 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `maple_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead maple trees, no leaves or needles at all, bare grey weathered branches, regularly forked opposite branching, broken tops, peeling bark, fallen dead trunks on the ground, a mixed broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Липа (Липа, `linden`)

### 1. Ростки

Карта — `linden_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted linden (lime tree) seedlings, each a tiny cluster of first leaves: small heart-shaped serrated leaves on a short stem, each crown 8 to 21 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `linden_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted linden (lime tree) seedlings, each a tiny cluster of first leaves: small heart-shaped serrated leaves on a short stem, drawn larger and simpler, each crown 11 to 27 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `linden_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted linden (lime tree) seedlings only a few centimetres high, small heart-shaped serrated leaves on a short stem, among grass and old leaf litter, the camera low and close, a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `linden_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young linden (lime tree) saplings with thin small crowns of heart-shaped green leaves with pale yellow-green flower bracts, each crown 32 to 58 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `linden_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young linden (lime tree) saplings with thin small crowns of heart-shaped green leaves with pale yellow-green flower bracts, drawn larger and simpler, each crown 41 to 75 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `linden_2_young_photo.png`:
```
Realistic landscape photograph of young linden (lime tree) saplings from knee to head height with thin stems and small crowns of heart-shaped green leaves with pale yellow-green flower bracts, a sparse young growth on open ground, a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `linden_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized linden (lime tree) trees, dense tall dome-shaped crowns of heart-shaped green leaves with pale yellow-green flower bracts, each crown 74 to 116 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `linden_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized linden (lime tree) trees, dense tall dome-shaped crowns of heart-shaped green leaves with pale yellow-green flower bracts, drawn larger and simpler, each crown 96 to 150 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `linden_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized linden (lime tree) trees about eight to twelve metres tall, slim trunks with grey-brown ridged bark with sprouting shoots at the base, crowns of heart-shaped green leaves with pale yellow-green flower bracts, a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `linden_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature linden (lime tree) trees, dense tall dome-shaped crowns of heart-shaped green leaves with pale yellow-green flower bracts, each crown 126 to 178 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `linden_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature linden (lime tree) trees, dense tall dome-shaped crowns of heart-shaped green leaves with pale yellow-green flower bracts, drawn larger and simpler, each crown 164 to 232 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `linden_4_mature_photo.png`:
```
Realistic landscape photograph of a mature linden (lime tree) wood, full-grown trees with straight trunks and grey-brown ridged bark with sprouting shoots at the base, crowns of heart-shaped green leaves with pale yellow-green flower bracts, a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `linden_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed linden (lime tree) forest canopy, dense tall dome-shaped crowns of heart-shaped green leaves with pale yellow-green flower bracts, each crown 178 to 242 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `linden_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed linden (lime tree) forest canopy, dense tall dome-shaped crowns of heart-shaped green leaves with pale yellow-green flower bracts, drawn larger and simpler, each crown 232 to 314 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `linden_5_high_photo.png`:
```
Realistic landscape photograph of a tall linden (lime tree) forest with high trunks and grey-brown ridged bark with sprouting shoots at the base, a closed canopy of heart-shaped green leaves with pale yellow-green flower bracts far overhead, shaded forest floor, a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `linden_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth linden (lime tree) forest of a few huge irregular crowns, huge dense domes, several trunks grown from one old base, one or two fallen giant trunks lying in the gaps, each crown 242 to 336 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `linden_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth linden (lime tree) forest of a few huge irregular crowns, huge dense domes, several trunks grown from one old base, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 314 to 437 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `linden_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth linden (lime tree) forest, huge old trunks with grey-brown ridged bark with sprouting shoots at the base, huge dense domes, several trunks grown from one old base, moss, a fallen giant trunk, dim light under the canopy, a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `linden_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead linden (lime tree) trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, a dense mass of fine zigzag twigs and burls with shoots at the base, a few fallen grey trunks, each crown 126 to 210 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `linden_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead linden (lime tree) trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, a dense mass of fine zigzag twigs and burls with shoots at the base, a few fallen grey trunks, drawn larger and simpler, each crown 164 to 273 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `linden_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead linden (lime tree) trees, no leaves or needles at all, bare grey weathered branches, a dense mass of fine zigzag twigs and burls with shoots at the base, broken tops, peeling bark, fallen dead trunks on the ground, a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Ольха (Вільха, `alder`)

### 1. Ростки

Карта — `alder_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted black alder seedlings, each a tiny cluster of first leaves: tiny round leaves on wet dark mud, each crown 6 to 16 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `alder_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted black alder seedlings, each a tiny cluster of first leaves: tiny round leaves on wet dark mud, drawn larger and simpler, each crown 8 to 21 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `alder_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted black alder seedlings only a few centimetres high, tiny round leaves on wet dark mud, among grass and old leaf litter, the camera low and close, wet riverside ground with puddles and sedge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `alder_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young black alder saplings with thin small crowns of dark green round blunt-tipped leaves with small dark cones, each crown 24 to 44 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `alder_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young black alder saplings with thin small crowns of dark green round blunt-tipped leaves with small dark cones, drawn larger and simpler, each crown 31 to 57 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `alder_2_young_photo.png`:
```
Realistic landscape photograph of young black alder saplings from knee to head height with thin stems and small crowns of dark green round blunt-tipped leaves with small dark cones, a sparse young growth on open ground, wet riverside ground with puddles and sedge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `alder_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized black alder trees, dark green rounded to slightly conical crowns of round blunt leaves with small dark cones, each crown 56 to 88 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `alder_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized black alder trees, dark green rounded to slightly conical crowns of round blunt leaves with small dark cones, drawn larger and simpler, each crown 73 to 114 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `alder_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized black alder trees about eight to twelve metres tall, slim trunks with dark grey-brown bark, crowns of dark green round blunt-tipped leaves with small dark cones, wet riverside ground with puddles and sedge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `alder_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature black alder trees, dark green rounded to slightly conical crowns of round blunt leaves with small dark cones, each crown 96 to 136 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `alder_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature black alder trees, dark green rounded to slightly conical crowns of round blunt leaves with small dark cones, drawn larger and simpler, each crown 125 to 177 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `alder_4_mature_photo.png`:
```
Realistic landscape photograph of a mature black alder wood, full-grown trees with straight trunks and dark grey-brown bark, crowns of dark green round blunt-tipped leaves with small dark cones, wet riverside ground with puddles and sedge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `alder_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed black alder forest canopy, dark green rounded to slightly conical crowns of round blunt leaves with small dark cones, each crown 136 to 184 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `alder_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed black alder forest canopy, dark green rounded to slightly conical crowns of round blunt leaves with small dark cones, drawn larger and simpler, each crown 177 to 239 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `alder_5_high_photo.png`:
```
Realistic landscape photograph of a tall black alder forest with high trunks and dark grey-brown bark, a closed canopy of dark green round blunt-tipped leaves with small dark cones far overhead, shaded forest floor, wet riverside ground with puddles and sedge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `alder_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth black alder forest of a few huge irregular crowns, tall uneven crowns, several trunks from one stool, one or two fallen giant trunks lying in the gaps, each crown 184 to 256 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `alder_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth black alder forest of a few huge irregular crowns, tall uneven crowns, several trunks from one stool, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 239 to 333 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `alder_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth black alder forest, huge old trunks with dark grey-brown bark, tall uneven crowns, several trunks from one stool, moss, a fallen giant trunk, dim light under the canopy, wet riverside ground with puddles and sedge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `alder_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead black alder trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, dark branches with tiny black woody cones still hanging, a few fallen grey trunks, each crown 96 to 160 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `alder_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead black alder trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, dark branches with tiny black woody cones still hanging, a few fallen grey trunks, drawn larger and simpler, each crown 125 to 208 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `alder_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead black alder trees, no leaves or needles at all, bare grey weathered branches, dark branches with tiny black woody cones still hanging, broken tops, peeling bark, fallen dead trunks on the ground, wet riverside ground with puddles and sedge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Ива (Верба, `willow`)

### 1. Ростки

Карта — `willow_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted white willow seedlings, each a tiny cluster of first leaves: slender shoots with narrow silvery leaves, each crown 7 to 18 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `willow_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted white willow seedlings, each a tiny cluster of first leaves: slender shoots with narrow silvery leaves, drawn larger and simpler, each crown 9 to 23 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `willow_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted white willow seedlings only a few centimetres high, slender shoots with narrow silvery leaves, among grass and old leaf litter, the camera low and close, a riverbank with tall grass and water at the edge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `willow_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young white willow saplings with thin small crowns of narrow long silvery grey-green leaves, each crown 27 to 50 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `willow_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young white willow saplings with thin small crowns of narrow long silvery grey-green leaves, drawn larger and simpler, each crown 35 to 64 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `willow_2_young_photo.png`:
```
Realistic landscape photograph of young white willow saplings from knee to head height with thin stems and small crowns of narrow long silvery grey-green leaves, a sparse young growth on open ground, a riverbank with tall grass and water at the edge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `willow_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized white willow trees, soft loose silvery grey-green crowns of narrow long leaves, each crown 63 to 99 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `willow_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized white willow trees, soft loose silvery grey-green crowns of narrow long leaves, drawn larger and simpler, each crown 82 to 129 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `willow_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized white willow trees about eight to twelve metres tall, slim trunks with rough deeply fissured grey bark, crowns of narrow long silvery grey-green leaves, a riverbank with tall grass and water at the edge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `willow_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature white willow trees, soft loose silvery grey-green crowns of narrow long leaves, each crown 108 to 153 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `willow_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature white willow trees, soft loose silvery grey-green crowns of narrow long leaves, drawn larger and simpler, each crown 140 to 199 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `willow_4_mature_photo.png`:
```
Realistic landscape photograph of a mature white willow wood, full-grown trees with straight trunks and rough deeply fissured grey bark, crowns of narrow long silvery grey-green leaves, a riverbank with tall grass and water at the edge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `willow_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed white willow forest canopy, soft loose silvery grey-green crowns of narrow long leaves, each crown 153 to 207 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `willow_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed white willow forest canopy, soft loose silvery grey-green crowns of narrow long leaves, drawn larger and simpler, each crown 199 to 269 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `willow_5_high_photo.png`:
```
Realistic landscape photograph of a tall white willow forest with high trunks and rough deeply fissured grey bark, a closed canopy of narrow long silvery grey-green leaves far overhead, shaded forest floor, a riverbank with tall grass and water at the edge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `willow_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth white willow forest of a few huge irregular crowns, wide ragged crowns on leaning split trunks, one or two fallen giant trunks lying in the gaps, each crown 207 to 288 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `willow_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth white willow forest of a few huge irregular crowns, wide ragged crowns on leaning split trunks, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 269 to 374 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `willow_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth white willow forest, huge old trunks with rough deeply fissured grey bark, wide ragged crowns on leaning split trunks, moss, a fallen giant trunk, dim light under the canopy, a riverbank with tall grass and water at the edge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `willow_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead white willow trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, leaning split trunks and long thin whip-like twigs, a few fallen grey trunks, each crown 108 to 180 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `willow_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead white willow trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, leaning split trunks and long thin whip-like twigs, a few fallen grey trunks, drawn larger and simpler, each crown 140 to 234 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `willow_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead white willow trees, no leaves or needles at all, bare grey weathered branches, leaning split trunks and long thin whip-like twigs, broken tops, peeling bark, fallen dead trunks on the ground, a riverbank with tall grass and water at the edge, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Тополь (Тополя, `poplar`)

### 1. Ростки

Карта — `poplar_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted black poplar seedlings, each a tiny cluster of first leaves: tiny triangular shiny leaves on a thin stem, each crown 8 to 20 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `poplar_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted black poplar seedlings, each a tiny cluster of first leaves: tiny triangular shiny leaves on a thin stem, drawn larger and simpler, each crown 10 to 26 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `poplar_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted black poplar seedlings only a few centimetres high, tiny triangular shiny leaves on a thin stem, among grass and old leaf litter, the camera low and close, a floodplain with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `poplar_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young black poplar saplings with thin small crowns of triangular shiny green leaves with a silvery shimmer, each crown 30 to 55 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `poplar_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young black poplar saplings with thin small crowns of triangular shiny green leaves with a silvery shimmer, drawn larger and simpler, each crown 39 to 72 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `poplar_2_young_photo.png`:
```
Realistic landscape photograph of young black poplar saplings from knee to head height with thin stems and small crowns of triangular shiny green leaves with a silvery shimmer, a sparse young growth on open ground, a floodplain with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `poplar_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized black poplar trees, tall loose crowns of shiny triangular green leaves with a silvery shimmer, each crown 70 to 110 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `poplar_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized black poplar trees, tall loose crowns of shiny triangular green leaves with a silvery shimmer, drawn larger and simpler, each crown 91 to 143 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `poplar_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized black poplar trees about eight to twelve metres tall, slim trunks with dark deeply fissured grey bark with burls, crowns of triangular shiny green leaves with a silvery shimmer, a floodplain with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `poplar_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature black poplar trees, tall loose crowns of shiny triangular green leaves with a silvery shimmer, each crown 120 to 170 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `poplar_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature black poplar trees, tall loose crowns of shiny triangular green leaves with a silvery shimmer, drawn larger and simpler, each crown 156 to 221 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `poplar_4_mature_photo.png`:
```
Realistic landscape photograph of a mature black poplar wood, full-grown trees with straight trunks and dark deeply fissured grey bark with burls, crowns of triangular shiny green leaves with a silvery shimmer, a floodplain with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `poplar_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed black poplar forest canopy, tall loose crowns of shiny triangular green leaves with a silvery shimmer, each crown 170 to 230 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `poplar_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed black poplar forest canopy, tall loose crowns of shiny triangular green leaves with a silvery shimmer, drawn larger and simpler, each crown 221 to 299 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `poplar_5_high_photo.png`:
```
Realistic landscape photograph of a tall black poplar forest with high trunks and dark deeply fissured grey bark with burls, a closed canopy of triangular shiny green leaves with a silvery shimmer far overhead, shaded forest floor, a floodplain with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `poplar_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth black poplar forest of a few huge irregular crowns, very large irregular crowns with heavy arching limbs, one or two fallen giant trunks lying in the gaps, each crown 230 to 320 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `poplar_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth black poplar forest of a few huge irregular crowns, very large irregular crowns with heavy arching limbs, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 299 to 416 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `poplar_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth black poplar forest, huge old trunks with dark deeply fissured grey bark with burls, very large irregular crowns with heavy arching limbs, moss, a fallen giant trunk, dim light under the canopy, a floodplain with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `poplar_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead black poplar trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, tall straight trunks with steep upward branches, a few fallen grey trunks, each crown 120 to 200 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `poplar_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead black poplar trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, tall straight trunks with steep upward branches, a few fallen grey trunks, drawn larger and simpler, each crown 156 to 260 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `poplar_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead black poplar trees, no leaves or needles at all, bare grey weathered branches, tall straight trunks with steep upward branches, broken tops, peeling bark, fallen dead trunks on the ground, a floodplain with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Сосна (Сосна, `pine`)

### 1. Ростки

Карта — `pine_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted Scots pine seedlings, each a tiny cluster of first leaves: a tiny starburst of fine bluish-green needles on a thin stem, each crown 7 to 18 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pine_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted Scots pine seedlings, each a tiny cluster of first leaves: a tiny starburst of fine bluish-green needles on a thin stem, drawn larger and simpler, each crown 9 to 23 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pine_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted Scots pine seedlings only a few centimetres high, a tiny starburst of fine bluish-green needles on a thin stem, among grass and old leaf litter, the camera low and close, a sandy pine forest floor covered with fallen needles and moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `pine_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young Scots pine saplings with thin small crowns of tufts of long bluish-green needles, each crown 27 to 50 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pine_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young Scots pine saplings with thin small crowns of tufts of long bluish-green needles, drawn larger and simpler, each crown 35 to 64 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pine_2_young_photo.png`:
```
Realistic landscape photograph of young Scots pine saplings from knee to head height with thin stems and small crowns of tufts of long bluish-green needles, a sparse young growth on open ground, a sandy pine forest floor covered with fallen needles and moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `pine_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized Scots pine trees, rounded flat-topped crowns of bluish-green needle tufts in irregular clumps, orange branches visible between the clumps, each crown 63 to 99 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pine_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized Scots pine trees, rounded flat-topped crowns of bluish-green needle tufts in irregular clumps, orange branches visible between the clumps, drawn larger and simpler, each crown 82 to 129 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pine_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized Scots pine trees about eight to twelve metres tall, slim trunks with orange-red flaky bark high on the trunk and grey-brown plated bark below, crowns of tufts of long bluish-green needles, a sandy pine forest floor covered with fallen needles and moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `pine_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature Scots pine trees, rounded flat-topped crowns of bluish-green needle tufts in irregular clumps, orange branches visible between the clumps, each crown 108 to 153 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pine_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature Scots pine trees, rounded flat-topped crowns of bluish-green needle tufts in irregular clumps, orange branches visible between the clumps, drawn larger and simpler, each crown 140 to 199 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pine_4_mature_photo.png`:
```
Realistic landscape photograph of a mature Scots pine wood, full-grown trees with straight trunks and orange-red flaky bark high on the trunk and grey-brown plated bark below, crowns of tufts of long bluish-green needles, a sandy pine forest floor covered with fallen needles and moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `pine_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed Scots pine forest canopy, rounded flat-topped crowns of bluish-green needle tufts in irregular clumps, orange branches visible between the clumps, each crown 153 to 207 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pine_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed Scots pine forest canopy, rounded flat-topped crowns of bluish-green needle tufts in irregular clumps, orange branches visible between the clumps, drawn larger and simpler, each crown 199 to 269 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pine_5_high_photo.png`:
```
Realistic landscape photograph of a tall Scots pine forest with high trunks and orange-red flaky bark high on the trunk and grey-brown plated bark below, a closed canopy of tufts of long bluish-green needles far overhead, shaded forest floor, a sandy pine forest floor covered with fallen needles and moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `pine_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth Scots pine forest of a few huge irregular crowns, broad flat umbrella-like crowns on tall bare orange trunks, one or two fallen giant trunks lying in the gaps, each crown 207 to 288 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pine_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth Scots pine forest of a few huge irregular crowns, broad flat umbrella-like crowns on tall bare orange trunks, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 269 to 374 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pine_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth Scots pine forest, huge old trunks with orange-red flaky bark high on the trunk and grey-brown plated bark below, broad flat umbrella-like crowns on tall bare orange trunks, moss, a fallen giant trunk, dim light under the canopy, a sandy pine forest floor covered with fallen needles and moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `pine_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead Scots pine trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, bare orange-grey branches with flaking bark, a few fallen grey trunks, each crown 108 to 180 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pine_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead Scots pine trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, bare orange-grey branches with flaking bark, a few fallen grey trunks, drawn larger and simpler, each crown 140 to 234 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pine_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead Scots pine trees, no leaves or needles at all, bare grey weathered branches, bare orange-grey branches with flaking bark, broken tops, peeling bark, fallen dead trunks on the ground, a sandy pine forest floor covered with fallen needles and moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Ель (Ялина, `spruce`)

### 1. Ростки

Карта — `spruce_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted Norway spruce seedlings, each a tiny cluster of first leaves: a tiny whorl of short sharp dark green needles, each crown 6 to 15 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `spruce_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted Norway spruce seedlings, each a tiny cluster of first leaves: a tiny whorl of short sharp dark green needles, drawn larger and simpler, each crown 8 to 20 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `spruce_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted Norway spruce seedlings only a few centimetres high, a tiny whorl of short sharp dark green needles, among grass and old leaf litter, the camera low and close, a dark spruce forest floor with moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `spruce_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young Norway spruce saplings with thin small crowns of short dark green needles on drooping branchlets, each crown 22 to 41 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `spruce_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young Norway spruce saplings with thin small crowns of short dark green needles on drooping branchlets, drawn larger and simpler, each crown 29 to 54 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `spruce_2_young_photo.png`:
```
Realistic landscape photograph of young Norway spruce saplings from knee to head height with thin stems and small crowns of short dark green needles on drooping branchlets, a sparse young growth on open ground, a dark spruce forest floor with moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `spruce_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized Norway spruce trees, dark green star-shaped crowns with pointed tops and dense spoke-like radial branches, each crown 52 to 82 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `spruce_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized Norway spruce trees, dark green star-shaped crowns with pointed tops and dense spoke-like radial branches, drawn larger and simpler, each crown 68 to 107 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `spruce_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized Norway spruce trees about eight to twelve metres tall, slim trunks with reddish-grey scaly bark, crowns of short dark green needles on drooping branchlets, a dark spruce forest floor with moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `spruce_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature Norway spruce trees, dark green star-shaped crowns with pointed tops and dense spoke-like radial branches, each crown 90 to 128 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `spruce_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature Norway spruce trees, dark green star-shaped crowns with pointed tops and dense spoke-like radial branches, drawn larger and simpler, each crown 117 to 166 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `spruce_4_mature_photo.png`:
```
Realistic landscape photograph of a mature Norway spruce wood, full-grown trees with straight trunks and reddish-grey scaly bark, crowns of short dark green needles on drooping branchlets, a dark spruce forest floor with moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `spruce_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed Norway spruce forest canopy, dark green star-shaped crowns with pointed tops and dense spoke-like radial branches, each crown 128 to 172 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `spruce_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed Norway spruce forest canopy, dark green star-shaped crowns with pointed tops and dense spoke-like radial branches, drawn larger and simpler, each crown 166 to 224 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `spruce_5_high_photo.png`:
```
Realistic landscape photograph of a tall Norway spruce forest with high trunks and reddish-grey scaly bark, a closed canopy of short dark green needles on drooping branchlets far overhead, shaded forest floor, a dark spruce forest floor with moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `spruce_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth Norway spruce forest of a few huge irregular crowns, very tall dense dark crowns, some tops broken, one or two fallen giant trunks lying in the gaps, each crown 172 to 240 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `spruce_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth Norway spruce forest of a few huge irregular crowns, very tall dense dark crowns, some tops broken, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 224 to 312 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `spruce_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth Norway spruce forest, huge old trunks with reddish-grey scaly bark, very tall dense dark crowns, some tops broken, moss, a fallen giant trunk, dim light under the canopy, a dark spruce forest floor with moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `spruce_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead Norway spruce trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, bare grey branches radiating like spokes, a few with hanging lichen, a few fallen grey trunks, each crown 90 to 150 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `spruce_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead Norway spruce trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, bare grey branches radiating like spokes, a few with hanging lichen, a few fallen grey trunks, drawn larger and simpler, each crown 117 to 195 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `spruce_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead Norway spruce trees, no leaves or needles at all, bare grey weathered branches, bare grey branches radiating like spokes, a few with hanging lichen, broken tops, peeling bark, fallen dead trunks on the ground, a dark spruce forest floor with moss, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Пихта (Ялиця, `fir`)

### 1. Ростки

Карта — `fir_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted silver fir seedlings, each a tiny cluster of first leaves: a small whorl of soft flat needles, each crown 6 to 16 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `fir_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted silver fir seedlings, each a tiny cluster of first leaves: a small whorl of soft flat needles, drawn larger and simpler, each crown 8 to 21 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `fir_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted silver fir seedlings only a few centimetres high, a small whorl of soft flat needles, among grass and old leaf litter, the camera low and close, a shady mountain fir forest with moss and ferns, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `fir_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young silver fir saplings with thin small crowns of soft flat dark green needles with silvery undersides, each crown 24 to 44 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `fir_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young silver fir saplings with thin small crowns of soft flat dark green needles with silvery undersides, drawn larger and simpler, each crown 31 to 57 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `fir_2_young_photo.png`:
```
Realistic landscape photograph of young silver fir saplings from knee to head height with thin stems and small crowns of soft flat dark green needles with silvery undersides, a sparse young growth on open ground, a shady mountain fir forest with moss and ferns, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `fir_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized silver fir trees, dense dark green conical crowns of soft flat needles, upright cones on the tops, each crown 56 to 88 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `fir_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized silver fir trees, dense dark green conical crowns of soft flat needles, upright cones on the tops, drawn larger and simpler, each crown 73 to 114 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `fir_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized silver fir trees about eight to twelve metres tall, slim trunks with smooth silvery grey bark, crowns of soft flat dark green needles with silvery undersides, a shady mountain fir forest with moss and ferns, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `fir_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature silver fir trees, dense dark green conical crowns of soft flat needles, upright cones on the tops, each crown 96 to 136 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `fir_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature silver fir trees, dense dark green conical crowns of soft flat needles, upright cones on the tops, drawn larger and simpler, each crown 125 to 177 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `fir_4_mature_photo.png`:
```
Realistic landscape photograph of a mature silver fir wood, full-grown trees with straight trunks and smooth silvery grey bark, crowns of soft flat dark green needles with silvery undersides, a shady mountain fir forest with moss and ferns, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `fir_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed silver fir forest canopy, dense dark green conical crowns of soft flat needles, upright cones on the tops, each crown 136 to 184 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `fir_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed silver fir forest canopy, dense dark green conical crowns of soft flat needles, upright cones on the tops, drawn larger and simpler, each crown 177 to 239 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `fir_5_high_photo.png`:
```
Realistic landscape photograph of a tall silver fir forest with high trunks and smooth silvery grey bark, a closed canopy of soft flat dark green needles with silvery undersides far overhead, shaded forest floor, a shady mountain fir forest with moss and ferns, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `fir_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth silver fir forest of a few huge irregular crowns, flattened rounded nest-like tops on tall crowns, one or two fallen giant trunks lying in the gaps, each crown 184 to 256 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `fir_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth silver fir forest of a few huge irregular crowns, flattened rounded nest-like tops on tall crowns, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 239 to 333 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `fir_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth silver fir forest, huge old trunks with smooth silvery grey bark, flattened rounded nest-like tops on tall crowns, moss, a fallen giant trunk, dim light under the canopy, a shady mountain fir forest with moss and ferns, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `fir_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead silver fir trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, silvery grey trunks with bare spoke-like branches, a few fallen grey trunks, each crown 96 to 160 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `fir_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead silver fir trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, silvery grey trunks with bare spoke-like branches, a few fallen grey trunks, drawn larger and simpler, each crown 125 to 208 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `fir_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead silver fir trees, no leaves or needles at all, bare grey weathered branches, silvery grey trunks with bare spoke-like branches, broken tops, peeling bark, fallen dead trunks on the ground, a shady mountain fir forest with moss and ferns, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Лиственница (Модрина, `larch`)

### 1. Ростки

Карта — `larch_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted European larch seedlings, each a tiny cluster of first leaves: a tiny tuft of soft light green needles, each crown 7 to 17 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `larch_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted European larch seedlings, each a tiny cluster of first leaves: a tiny tuft of soft light green needles, drawn larger and simpler, each crown 9 to 22 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `larch_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted European larch seedlings only a few centimetres high, a tiny tuft of soft light green needles, among grass and old leaf litter, the camera low and close, a light mountain larch wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `larch_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young European larch saplings with thin small crowns of soft bright light green needle tufts, each crown 26 to 47 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `larch_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young European larch saplings with thin small crowns of soft bright light green needle tufts, drawn larger and simpler, each crown 33 to 61 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `larch_2_young_photo.png`:
```
Realistic landscape photograph of young European larch saplings from knee to head height with thin stems and small crowns of soft bright light green needle tufts, a sparse young growth on open ground, a light mountain larch wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `larch_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized European larch trees, airy soft conical crowns of bright light green needle tufts, branches showing through, each crown 60 to 94 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `larch_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized European larch trees, airy soft conical crowns of bright light green needle tufts, branches showing through, drawn larger and simpler, each crown 77 to 122 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `larch_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized European larch trees about eight to twelve metres tall, slim trunks with red-brown deeply furrowed bark, crowns of soft bright light green needle tufts, a light mountain larch wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `larch_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature European larch trees, airy soft conical crowns of bright light green needle tufts, branches showing through, each crown 102 to 144 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `larch_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature European larch trees, airy soft conical crowns of bright light green needle tufts, branches showing through, drawn larger and simpler, each crown 133 to 188 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `larch_4_mature_photo.png`:
```
Realistic landscape photograph of a mature European larch wood, full-grown trees with straight trunks and red-brown deeply furrowed bark, crowns of soft bright light green needle tufts, a light mountain larch wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `larch_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed European larch forest canopy, airy soft conical crowns of bright light green needle tufts, branches showing through, each crown 144 to 196 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `larch_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed European larch forest canopy, airy soft conical crowns of bright light green needle tufts, branches showing through, drawn larger and simpler, each crown 188 to 254 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `larch_5_high_photo.png`:
```
Realistic landscape photograph of a tall European larch forest with high trunks and red-brown deeply furrowed bark, a closed canopy of soft bright light green needle tufts far overhead, shaded forest floor, a light mountain larch wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `larch_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth European larch forest of a few huge irregular crowns, tall irregular crowns with long drooping branches, one or two fallen giant trunks lying in the gaps, each crown 196 to 272 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `larch_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth European larch forest of a few huge irregular crowns, tall irregular crowns with long drooping branches, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 254 to 354 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `larch_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth European larch forest, huge old trunks with red-brown deeply furrowed bark, tall irregular crowns with long drooping branches, moss, a fallen giant trunk, dim light under the canopy, a light mountain larch wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `larch_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead European larch trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, grey bare branches with a few small old cones and a broken top, a few fallen grey trunks, each crown 102 to 170 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `larch_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead European larch trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, grey bare branches with a few small old cones and a broken top, a few fallen grey trunks, drawn larger and simpler, each crown 133 to 221 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `larch_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead European larch trees, no leaves or needles at all, bare grey weathered branches, grey bare branches with a few small old cones and a broken top, broken tops, peeling bark, fallen dead trunks on the ground, a light mountain larch wood with grass, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Кедр (Кедр, `cedar`)

### 1. Ростки

Карта — `cedar_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted cedar of Lebanon seedlings, each a tiny cluster of first leaves: a small cluster of short blue-green needles, each crown 9 to 22 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cedar_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted cedar of Lebanon seedlings, each a tiny cluster of first leaves: a small cluster of short blue-green needles, drawn larger and simpler, each crown 11 to 29 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cedar_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted cedar of Lebanon seedlings only a few centimetres high, a small cluster of short blue-green needles, among grass and old leaf litter, the camera low and close, a dry mountain slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `cedar_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young cedar of Lebanon saplings with thin small crowns of clusters of short dark blue-green needles in flat horizontal layers, each crown 33 to 61 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cedar_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young cedar of Lebanon saplings with thin small crowns of clusters of short dark blue-green needles in flat horizontal layers, drawn larger and simpler, each crown 43 to 79 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cedar_2_young_photo.png`:
```
Realistic landscape photograph of young cedar of Lebanon saplings from knee to head height with thin stems and small crowns of clusters of short dark blue-green needles in flat horizontal layers, a sparse young growth on open ground, a dry mountain slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `cedar_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized cedar of Lebanon trees, broad flat-topped crowns of horizontal layered plates of dark blue-green needle clusters, each crown 77 to 121 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cedar_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized cedar of Lebanon trees, broad flat-topped crowns of horizontal layered plates of dark blue-green needle clusters, drawn larger and simpler, each crown 100 to 157 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cedar_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized cedar of Lebanon trees about eight to twelve metres tall, slim trunks with dark grey fissured bark, crowns of clusters of short dark blue-green needles in flat horizontal layers, a dry mountain slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `cedar_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature cedar of Lebanon trees, broad flat-topped crowns of horizontal layered plates of dark blue-green needle clusters, each crown 132 to 187 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cedar_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature cedar of Lebanon trees, broad flat-topped crowns of horizontal layered plates of dark blue-green needle clusters, drawn larger and simpler, each crown 172 to 243 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cedar_4_mature_photo.png`:
```
Realistic landscape photograph of a mature cedar of Lebanon wood, full-grown trees with straight trunks and dark grey fissured bark, crowns of clusters of short dark blue-green needles in flat horizontal layers, a dry mountain slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `cedar_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed cedar of Lebanon forest canopy, broad flat-topped crowns of horizontal layered plates of dark blue-green needle clusters, each crown 187 to 253 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cedar_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed cedar of Lebanon forest canopy, broad flat-topped crowns of horizontal layered plates of dark blue-green needle clusters, drawn larger and simpler, each crown 243 to 329 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cedar_5_high_photo.png`:
```
Realistic landscape photograph of a tall cedar of Lebanon forest with high trunks and dark grey fissured bark, a closed canopy of clusters of short dark blue-green needles in flat horizontal layers far overhead, shaded forest floor, a dry mountain slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `cedar_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth cedar of Lebanon forest of a few huge irregular crowns, huge flat tabletop crowns made of wide horizontal tiers, one or two fallen giant trunks lying in the gaps, each crown 253 to 352 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cedar_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth cedar of Lebanon forest of a few huge irregular crowns, huge flat tabletop crowns made of wide horizontal tiers, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 329 to 458 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cedar_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth cedar of Lebanon forest, huge old trunks with dark grey fissured bark, huge flat tabletop crowns made of wide horizontal tiers, moss, a fallen giant trunk, dim light under the canopy, a dry mountain slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `cedar_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead cedar of Lebanon trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, wide horizontal bare grey branches in tiers, a few fallen grey trunks, each crown 132 to 220 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cedar_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead cedar of Lebanon trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, wide horizontal bare grey branches in tiers, a few fallen grey trunks, drawn larger and simpler, each crown 172 to 286 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cedar_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead cedar of Lebanon trees, no leaves or needles at all, bare grey weathered branches, wide horizontal bare grey branches in tiers, broken tops, peeling bark, fallen dead trunks on the ground, a dry mountain slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Можжевельник (Ялівець, `juniper`)

### 1. Ростки

Карта — `juniper_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted common juniper seedlings, each a tiny cluster of first leaves: a tiny sprig of prickly grey-green needles, each crown 3 to 8 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `juniper_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted common juniper seedlings, each a tiny cluster of first leaves: a tiny sprig of prickly grey-green needles, drawn larger and simpler, each crown 4 to 10 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `juniper_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted common juniper seedlings only a few centimetres high, a tiny sprig of prickly grey-green needles, among grass and old leaf litter, the camera low and close, a dry heathland slope with grass and stones, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `juniper_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young common juniper saplings with thin small crowns of prickly grey-green to blue-green needles with dark blue berries, each crown 12 to 22 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `juniper_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young common juniper saplings with thin small crowns of prickly grey-green to blue-green needles with dark blue berries, drawn larger and simpler, each crown 16 to 29 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `juniper_2_young_photo.png`:
```
Realistic landscape photograph of young common juniper saplings from knee to head height with thin stems and small crowns of prickly grey-green to blue-green needles with dark blue berries, a sparse young growth on open ground, a dry heathland slope with grass and stones, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `juniper_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized common juniper trees, small dense clumps of prickly grey-green to blue-green needles, some narrow and columnar, some low and spreading, with dark blue berries, each crown 28 to 44 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `juniper_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized common juniper trees, small dense clumps of prickly grey-green to blue-green needles, some narrow and columnar, some low and spreading, with dark blue berries, drawn larger and simpler, each crown 36 to 57 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `juniper_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized common juniper trees about eight to twelve metres tall, slim trunks with thin reddish-brown shredding bark, crowns of prickly grey-green to blue-green needles with dark blue berries, a dry heathland slope with grass and stones, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `juniper_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature common juniper trees, small dense clumps of prickly grey-green to blue-green needles, some narrow and columnar, some low and spreading, with dark blue berries, each crown 48 to 68 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `juniper_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature common juniper trees, small dense clumps of prickly grey-green to blue-green needles, some narrow and columnar, some low and spreading, with dark blue berries, drawn larger and simpler, each crown 62 to 88 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `juniper_4_mature_photo.png`:
```
Realistic landscape photograph of a mature common juniper wood, full-grown trees with straight trunks and thin reddish-brown shredding bark, crowns of prickly grey-green to blue-green needles with dark blue berries, a dry heathland slope with grass and stones, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `juniper_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed common juniper forest canopy, small dense clumps of prickly grey-green to blue-green needles, some narrow and columnar, some low and spreading, with dark blue berries, each crown 68 to 92 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `juniper_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed common juniper forest canopy, small dense clumps of prickly grey-green to blue-green needles, some narrow and columnar, some low and spreading, with dark blue berries, drawn larger and simpler, each crown 88 to 120 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `juniper_5_high_photo.png`:
```
Realistic landscape photograph of a tall common juniper forest with high trunks and thin reddish-brown shredding bark, a closed canopy of prickly grey-green to blue-green needles with dark blue berries far overhead, shaded forest floor, a dry heathland slope with grass and stones, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `juniper_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth common juniper forest of a few huge irregular crowns, large sprawling clumps and twisted columns, one or two fallen giant trunks lying in the gaps, each crown 92 to 128 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `juniper_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth common juniper forest of a few huge irregular crowns, large sprawling clumps and twisted columns, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 120 to 166 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `juniper_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth common juniper forest, huge old trunks with thin reddish-brown shredding bark, large sprawling clumps and twisted columns, moss, a fallen giant trunk, dim light under the canopy, a dry heathland slope with grass and stones, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `juniper_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead common juniper trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, twisted silver-grey dead stems, a few fallen grey trunks, each crown 48 to 80 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `juniper_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead common juniper trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, twisted silver-grey dead stems, a few fallen grey trunks, drawn larger and simpler, each crown 62 to 104 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `juniper_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead common juniper trees, no leaves or needles at all, bare grey weathered branches, twisted silver-grey dead stems, broken tops, peeling bark, fallen dead trunks on the ground, a dry heathland slope with grass and stones, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Яблоня (Яблуня, `apple`)

### 1. Ростки

Карта — `apple_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted apple seedlings, each a tiny cluster of first leaves: a few small oval serrated leaves on a short stem, each crown 5 to 12 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apple_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted apple seedlings, each a tiny cluster of first leaves: a few small oval serrated leaves on a short stem, drawn larger and simpler, each crown 6 to 16 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apple_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted apple seedlings only a few centimetres high, a few small oval serrated leaves on a short stem, among grass and old leaf litter, the camera low and close, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `apple_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young apple saplings with thin small crowns of mid-green oval leaves with small red-green apples, each crown 18 to 33 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apple_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young apple saplings with thin small crowns of mid-green oval leaves with small red-green apples, drawn larger and simpler, each crown 23 to 43 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apple_2_young_photo.png`:
```
Realistic landscape photograph of young apple saplings from knee to head height with thin stems and small crowns of mid-green oval leaves with small red-green apples, a sparse young growth on open ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `apple_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized apple trees, low broad rounded crowns of mid-green oval leaves dotted with small red-green apples, each crown 42 to 66 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apple_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized apple trees, low broad rounded crowns of mid-green oval leaves dotted with small red-green apples, drawn larger and simpler, each crown 55 to 86 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apple_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized apple trees about eight to twelve metres tall, slim trunks with scaly grey-brown bark, crowns of mid-green oval leaves with small red-green apples, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `apple_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature apple trees, low broad rounded crowns of mid-green oval leaves dotted with small red-green apples, each crown 72 to 102 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apple_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature apple trees, low broad rounded crowns of mid-green oval leaves dotted with small red-green apples, drawn larger and simpler, each crown 94 to 133 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apple_4_mature_photo.png`:
```
Realistic landscape photograph of a mature apple wood, full-grown trees with straight trunks and scaly grey-brown bark, crowns of mid-green oval leaves with small red-green apples, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `apple_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed apple forest canopy, low broad rounded crowns of mid-green oval leaves dotted with small red-green apples, each crown 102 to 138 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apple_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed apple forest canopy, low broad rounded crowns of mid-green oval leaves dotted with small red-green apples, drawn larger and simpler, each crown 133 to 179 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apple_5_high_photo.png`:
```
Realistic landscape photograph of a tall apple forest with high trunks and scaly grey-brown bark, a closed canopy of mid-green oval leaves with small red-green apples far overhead, shaded forest floor, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `apple_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth apple forest of a few huge irregular crowns, wide low crowns on gnarled leaning hollow trunks, one or two fallen giant trunks lying in the gaps, each crown 138 to 192 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apple_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth apple forest of a few huge irregular crowns, wide low crowns on gnarled leaning hollow trunks, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 179 to 250 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apple_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth apple forest, huge old trunks with scaly grey-brown bark, wide low crowns on gnarled leaning hollow trunks, moss, a fallen giant trunk, dim light under the canopy, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `apple_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead apple trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, gnarled crooked branches on hollow leaning trunks, a few fallen grey trunks, each crown 72 to 120 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apple_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead apple trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, gnarled crooked branches on hollow leaning trunks, a few fallen grey trunks, drawn larger and simpler, each crown 94 to 156 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apple_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead apple trees, no leaves or needles at all, bare grey weathered branches, gnarled crooked branches on hollow leaning trunks, broken tops, peeling bark, fallen dead trunks on the ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Груша (Груша, `pear`)

### 1. Ростки

Карта — `pear_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted pear seedlings, each a tiny cluster of first leaves: a few small glossy oval leaves on a short stem, each crown 5 to 12 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pear_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted pear seedlings, each a tiny cluster of first leaves: a few small glossy oval leaves on a short stem, drawn larger and simpler, each crown 6 to 16 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pear_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted pear seedlings only a few centimetres high, a few small glossy oval leaves on a short stem, among grass and old leaf litter, the camera low and close, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `pear_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young pear saplings with thin small crowns of glossy dark green leaves with a few small yellow-green pears, each crown 18 to 33 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pear_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young pear saplings with thin small crowns of glossy dark green leaves with a few small yellow-green pears, drawn larger and simpler, each crown 23 to 43 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pear_2_young_photo.png`:
```
Realistic landscape photograph of young pear saplings from knee to head height with thin stems and small crowns of glossy dark green leaves with a few small yellow-green pears, a sparse young growth on open ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `pear_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized pear trees, upright narrow pyramid-shaped crowns of glossy dark green leaves with a few small yellow-green pears, each crown 42 to 66 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pear_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized pear trees, upright narrow pyramid-shaped crowns of glossy dark green leaves with a few small yellow-green pears, drawn larger and simpler, each crown 55 to 86 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pear_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized pear trees about eight to twelve metres tall, slim trunks with dark grey bark cracked into small square plates, crowns of glossy dark green leaves with a few small yellow-green pears, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `pear_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature pear trees, upright narrow pyramid-shaped crowns of glossy dark green leaves with a few small yellow-green pears, each crown 72 to 102 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pear_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature pear trees, upright narrow pyramid-shaped crowns of glossy dark green leaves with a few small yellow-green pears, drawn larger and simpler, each crown 94 to 133 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pear_4_mature_photo.png`:
```
Realistic landscape photograph of a mature pear wood, full-grown trees with straight trunks and dark grey bark cracked into small square plates, crowns of glossy dark green leaves with a few small yellow-green pears, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `pear_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed pear forest canopy, upright narrow pyramid-shaped crowns of glossy dark green leaves with a few small yellow-green pears, each crown 102 to 138 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pear_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed pear forest canopy, upright narrow pyramid-shaped crowns of glossy dark green leaves with a few small yellow-green pears, drawn larger and simpler, each crown 133 to 179 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pear_5_high_photo.png`:
```
Realistic landscape photograph of a tall pear forest with high trunks and dark grey bark cracked into small square plates, a closed canopy of glossy dark green leaves with a few small yellow-green pears far overhead, shaded forest floor, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `pear_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth pear forest of a few huge irregular crowns, tall upright crowns on thick dark trunks, one or two fallen giant trunks lying in the gaps, each crown 138 to 192 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pear_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth pear forest of a few huge irregular crowns, tall upright crowns on thick dark trunks, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 179 to 250 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pear_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth pear forest, huge old trunks with dark grey bark cracked into small square plates, tall upright crowns on thick dark trunks, moss, a fallen giant trunk, dim light under the canopy, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `pear_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead pear trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, steep upward dark branches, a few fallen grey trunks, each crown 72 to 120 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `pear_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead pear trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, steep upward dark branches, a few fallen grey trunks, drawn larger and simpler, each crown 94 to 156 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `pear_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead pear trees, no leaves or needles at all, bare grey weathered branches, steep upward dark branches, broken tops, peeling bark, fallen dead trunks on the ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Вишня (Вишня, `cherry`)

### 1. Ростки

Карта — `cherry_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted sour cherry seedlings, each a tiny cluster of first leaves: small glossy oval serrated leaves on a reddish stem, each crown 4 to 10 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cherry_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted sour cherry seedlings, each a tiny cluster of first leaves: small glossy oval serrated leaves on a reddish stem, drawn larger and simpler, each crown 5 to 13 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cherry_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted sour cherry seedlings only a few centimetres high, small glossy oval serrated leaves on a reddish stem, among grass and old leaf litter, the camera low and close, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `cherry_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young sour cherry saplings with thin small crowns of glossy green leaves with clusters of small dark red cherries, each crown 15 to 28 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cherry_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young sour cherry saplings with thin small crowns of glossy green leaves with clusters of small dark red cherries, drawn larger and simpler, each crown 20 to 36 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cherry_2_young_photo.png`:
```
Realistic landscape photograph of young sour cherry saplings from knee to head height with thin stems and small crowns of glossy green leaves with clusters of small dark red cherries, a sparse young growth on open ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `cherry_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized sour cherry trees, small rounded crowns of glossy green leaves with clusters of small dark red cherries, each crown 35 to 55 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cherry_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized sour cherry trees, small rounded crowns of glossy green leaves with clusters of small dark red cherries, drawn larger and simpler, each crown 46 to 72 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cherry_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized sour cherry trees about eight to twelve metres tall, slim trunks with shiny red-brown bark with horizontal bands, crowns of glossy green leaves with clusters of small dark red cherries, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `cherry_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature sour cherry trees, small rounded crowns of glossy green leaves with clusters of small dark red cherries, each crown 60 to 85 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cherry_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature sour cherry trees, small rounded crowns of glossy green leaves with clusters of small dark red cherries, drawn larger and simpler, each crown 78 to 110 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cherry_4_mature_photo.png`:
```
Realistic landscape photograph of a mature sour cherry wood, full-grown trees with straight trunks and shiny red-brown bark with horizontal bands, crowns of glossy green leaves with clusters of small dark red cherries, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `cherry_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed sour cherry forest canopy, small rounded crowns of glossy green leaves with clusters of small dark red cherries, each crown 85 to 115 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cherry_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed sour cherry forest canopy, small rounded crowns of glossy green leaves with clusters of small dark red cherries, drawn larger and simpler, each crown 110 to 150 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cherry_5_high_photo.png`:
```
Realistic landscape photograph of a tall sour cherry forest with high trunks and shiny red-brown bark with horizontal bands, a closed canopy of glossy green leaves with clusters of small dark red cherries far overhead, shaded forest floor, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `cherry_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth sour cherry forest of a few huge irregular crowns, wide crowns on thin twisted trunks with drooping branches, one or two fallen giant trunks lying in the gaps, each crown 115 to 160 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cherry_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth sour cherry forest of a few huge irregular crowns, wide crowns on thin twisted trunks with drooping branches, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 150 to 208 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cherry_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth sour cherry forest, huge old trunks with shiny red-brown bark with horizontal bands, wide crowns on thin twisted trunks with drooping branches, moss, a fallen giant trunk, dim light under the canopy, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `cherry_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead sour cherry trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thin twisted branches with dried gum on the bark, a few fallen grey trunks, each crown 60 to 100 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `cherry_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead sour cherry trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thin twisted branches with dried gum on the bark, a few fallen grey trunks, drawn larger and simpler, each crown 78 to 130 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `cherry_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead sour cherry trees, no leaves or needles at all, bare grey weathered branches, thin twisted branches with dried gum on the bark, broken tops, peeling bark, fallen dead trunks on the ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Каштан (Каштан, `chestnut`)

### 1. Ростки

Карта — `chestnut_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted sweet chestnut seedlings, each a tiny cluster of first leaves: a pair of long narrow serrated leaves on a short stem beside an opened chestnut, each crown 8 to 21 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `chestnut_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted sweet chestnut seedlings, each a tiny cluster of first leaves: a pair of long narrow serrated leaves on a short stem beside an opened chestnut, drawn larger and simpler, each crown 11 to 27 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `chestnut_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted sweet chestnut seedlings only a few centimetres high, a pair of long narrow serrated leaves on a short stem beside an opened chestnut, among grass and old leaf litter, the camera low and close, a broadleaf hillside wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `chestnut_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young sweet chestnut saplings with thin small crowns of long narrow glossy serrated leaves with pale spiny green husks, each crown 32 to 58 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `chestnut_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young sweet chestnut saplings with thin small crowns of long narrow glossy serrated leaves with pale spiny green husks, drawn larger and simpler, each crown 41 to 75 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `chestnut_2_young_photo.png`:
```
Realistic landscape photograph of young sweet chestnut saplings from knee to head height with thin stems and small crowns of long narrow glossy serrated leaves with pale spiny green husks, a sparse young growth on open ground, a broadleaf hillside wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `chestnut_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized sweet chestnut trees, broad rounded crowns of long narrow glossy green leaves dotted with pale spiny green husks, each crown 74 to 116 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `chestnut_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized sweet chestnut trees, broad rounded crowns of long narrow glossy green leaves dotted with pale spiny green husks, drawn larger and simpler, each crown 96 to 150 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `chestnut_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized sweet chestnut trees about eight to twelve metres tall, slim trunks with deeply furrowed grey-brown bark twisting in a spiral, crowns of long narrow glossy serrated leaves with pale spiny green husks, a broadleaf hillside wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `chestnut_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature sweet chestnut trees, broad rounded crowns of long narrow glossy green leaves dotted with pale spiny green husks, each crown 126 to 178 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `chestnut_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature sweet chestnut trees, broad rounded crowns of long narrow glossy green leaves dotted with pale spiny green husks, drawn larger and simpler, each crown 164 to 232 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `chestnut_4_mature_photo.png`:
```
Realistic landscape photograph of a mature sweet chestnut wood, full-grown trees with straight trunks and deeply furrowed grey-brown bark twisting in a spiral, crowns of long narrow glossy serrated leaves with pale spiny green husks, a broadleaf hillside wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `chestnut_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed sweet chestnut forest canopy, broad rounded crowns of long narrow glossy green leaves dotted with pale spiny green husks, each crown 178 to 242 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `chestnut_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed sweet chestnut forest canopy, broad rounded crowns of long narrow glossy green leaves dotted with pale spiny green husks, drawn larger and simpler, each crown 232 to 314 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `chestnut_5_high_photo.png`:
```
Realistic landscape photograph of a tall sweet chestnut forest with high trunks and deeply furrowed grey-brown bark twisting in a spiral, a closed canopy of long narrow glossy serrated leaves with pale spiny green husks far overhead, shaded forest floor, a broadleaf hillside wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `chestnut_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth sweet chestnut forest of a few huge irregular crowns, huge wide crowns on massive spirally twisted trunks, one or two fallen giant trunks lying in the gaps, each crown 242 to 336 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `chestnut_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth sweet chestnut forest of a few huge irregular crowns, huge wide crowns on massive spirally twisted trunks, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 314 to 437 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `chestnut_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth sweet chestnut forest, huge old trunks with deeply furrowed grey-brown bark twisting in a spiral, huge wide crowns on massive spirally twisted trunks, moss, a fallen giant trunk, dim light under the canopy, a broadleaf hillside wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `chestnut_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead sweet chestnut trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, massive spirally twisted trunks with hollow cavities, a few fallen grey trunks, each crown 126 to 210 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `chestnut_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead sweet chestnut trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, massive spirally twisted trunks with hollow cavities, a few fallen grey trunks, drawn larger and simpler, each crown 164 to 273 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `chestnut_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead sweet chestnut trees, no leaves or needles at all, bare grey weathered branches, massive spirally twisted trunks with hollow cavities, broken tops, peeling bark, fallen dead trunks on the ground, a broadleaf hillside wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Лещина (Ліщина, `hazel`)

### 1. Ростки

Карта — `hazel_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted hazel seedlings, each a tiny cluster of first leaves: a few small round soft hairy leaves on a short stem, each crown 4 to 11 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `hazel_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted hazel seedlings, each a tiny cluster of first leaves: a few small round soft hairy leaves on a short stem, drawn larger and simpler, each crown 6 to 14 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `hazel_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted hazel seedlings only a few centimetres high, a few small round soft hairy leaves on a short stem, among grass and old leaf litter, the camera low and close, the edge of a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `hazel_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young hazel saplings with thin small crowns of round soft serrated leaves with clusters of green hazelnuts in leafy husks, each crown 16 to 30 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `hazel_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young hazel saplings with thin small crowns of round soft serrated leaves with clusters of green hazelnuts in leafy husks, drawn larger and simpler, each crown 21 to 39 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `hazel_2_young_photo.png`:
```
Realistic landscape photograph of young hazel saplings from knee to head height with thin stems and small crowns of round soft serrated leaves with clusters of green hazelnuts in leafy husks, a sparse young growth on open ground, the edge of a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `hazel_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized hazel trees, low wide multi-stemmed bushy crowns of round soft green leaves, each crown 38 to 61 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `hazel_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized hazel trees, low wide multi-stemmed bushy crowns of round soft green leaves, drawn larger and simpler, each crown 50 to 79 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `hazel_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized hazel trees about eight to twelve metres tall, slim trunks with smooth shiny grey-brown bark on many thin stems, crowns of round soft serrated leaves with clusters of green hazelnuts in leafy husks, the edge of a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `hazel_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature hazel trees, low wide multi-stemmed bushy crowns of round soft green leaves, each crown 66 to 94 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `hazel_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature hazel trees, low wide multi-stemmed bushy crowns of round soft green leaves, drawn larger and simpler, each crown 86 to 122 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `hazel_4_mature_photo.png`:
```
Realistic landscape photograph of a mature hazel wood, full-grown trees with straight trunks and smooth shiny grey-brown bark on many thin stems, crowns of round soft serrated leaves with clusters of green hazelnuts in leafy husks, the edge of a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `hazel_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed hazel forest canopy, low wide multi-stemmed bushy crowns of round soft green leaves, each crown 94 to 127 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `hazel_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed hazel forest canopy, low wide multi-stemmed bushy crowns of round soft green leaves, drawn larger and simpler, each crown 122 to 164 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `hazel_5_high_photo.png`:
```
Realistic landscape photograph of a tall hazel forest with high trunks and smooth shiny grey-brown bark on many thin stems, a closed canopy of round soft serrated leaves with clusters of green hazelnuts in leafy husks far overhead, shaded forest floor, the edge of a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `hazel_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth hazel forest of a few huge irregular crowns, large sprawling clumps of many old stems from one base, one or two fallen giant trunks lying in the gaps, each crown 127 to 176 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `hazel_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth hazel forest of a few huge irregular crowns, large sprawling clumps of many old stems from one base, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 164 to 229 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `hazel_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth hazel forest, huge old trunks with smooth shiny grey-brown bark on many thin stems, large sprawling clumps of many old stems from one base, moss, a fallen giant trunk, dim light under the canopy, the edge of a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `hazel_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead hazel trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, clumps of thin grey stems fanning out from one base, a few fallen grey trunks, each crown 66 to 110 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `hazel_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead hazel trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, clumps of thin grey stems fanning out from one base, a few fallen grey trunks, drawn larger and simpler, each crown 86 to 143 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `hazel_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead hazel trees, no leaves or needles at all, bare grey weathered branches, clumps of thin grey stems fanning out from one base, broken tops, peeling bark, fallen dead trunks on the ground, the edge of a broadleaf wood, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Грецкий орех (Волоський горіх, `walnut`)

### 1. Ростки

Карта — `walnut_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted walnut seedlings, each a tiny cluster of first leaves: a short stem with a first compound leaf of a few large leaflets beside a split walnut shell, each crown 8 to 20 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `walnut_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted walnut seedlings, each a tiny cluster of first leaves: a short stem with a first compound leaf of a few large leaflets beside a split walnut shell, drawn larger and simpler, each crown 10 to 26 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `walnut_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted walnut seedlings only a few centimetres high, a short stem with a first compound leaf of a few large leaflets beside a split walnut shell, among grass and old leaf litter, the camera low and close, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `walnut_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young walnut saplings with thin small crowns of large compound leaves of broad leathery leaflets with round green walnut husks, each crown 30 to 55 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `walnut_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young walnut saplings with thin small crowns of large compound leaves of broad leathery leaflets with round green walnut husks, drawn larger and simpler, each crown 39 to 72 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `walnut_2_young_photo.png`:
```
Realistic landscape photograph of young walnut saplings from knee to head height with thin stems and small crowns of large compound leaves of broad leathery leaflets with round green walnut husks, a sparse young growth on open ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `walnut_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized walnut trees, broad open rounded crowns of large compound leaves of broad leathery leaflets with round green walnut husks, each crown 70 to 110 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `walnut_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized walnut trees, broad open rounded crowns of large compound leaves of broad leathery leaflets with round green walnut husks, drawn larger and simpler, each crown 91 to 143 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `walnut_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized walnut trees about eight to twelve metres tall, slim trunks with silvery grey bark with deep diamond-shaped furrows, crowns of large compound leaves of broad leathery leaflets with round green walnut husks, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `walnut_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature walnut trees, broad open rounded crowns of large compound leaves of broad leathery leaflets with round green walnut husks, each crown 120 to 170 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `walnut_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature walnut trees, broad open rounded crowns of large compound leaves of broad leathery leaflets with round green walnut husks, drawn larger and simpler, each crown 156 to 221 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `walnut_4_mature_photo.png`:
```
Realistic landscape photograph of a mature walnut wood, full-grown trees with straight trunks and silvery grey bark with deep diamond-shaped furrows, crowns of large compound leaves of broad leathery leaflets with round green walnut husks, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `walnut_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed walnut forest canopy, broad open rounded crowns of large compound leaves of broad leathery leaflets with round green walnut husks, each crown 170 to 230 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `walnut_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed walnut forest canopy, broad open rounded crowns of large compound leaves of broad leathery leaflets with round green walnut husks, drawn larger and simpler, each crown 221 to 299 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `walnut_5_high_photo.png`:
```
Realistic landscape photograph of a tall walnut forest with high trunks and silvery grey bark with deep diamond-shaped furrows, a closed canopy of large compound leaves of broad leathery leaflets with round green walnut husks far overhead, shaded forest floor, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `walnut_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth walnut forest of a few huge irregular crowns, very wide crowns on thick low-branching trunks, one or two fallen giant trunks lying in the gaps, each crown 230 to 320 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `walnut_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth walnut forest of a few huge irregular crowns, very wide crowns on thick low-branching trunks, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 299 to 416 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `walnut_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth walnut forest, huge old trunks with silvery grey bark with deep diamond-shaped furrows, very wide crowns on thick low-branching trunks, moss, a fallen giant trunk, dim light under the canopy, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `walnut_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead walnut trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thick pale grey limbs spreading wide, a few fallen grey trunks, each crown 120 to 200 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `walnut_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead walnut trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thick pale grey limbs spreading wide, a few fallen grey trunks, drawn larger and simpler, each crown 156 to 260 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `walnut_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead walnut trees, no leaves or needles at all, bare grey weathered branches, thick pale grey limbs spreading wide, broken tops, peeling bark, fallen dead trunks on the ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Абрикос (Абрикос, `apricot`)

### 1. Ростки

Карта — `apricot_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted apricot seedlings, each a tiny cluster of first leaves: a few small heart-round glossy leaves on a reddish stem, each crown 5 to 12 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apricot_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted apricot seedlings, each a tiny cluster of first leaves: a few small heart-round glossy leaves on a reddish stem, drawn larger and simpler, each crown 6 to 16 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apricot_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted apricot seedlings only a few centimetres high, a few small heart-round glossy leaves on a reddish stem, among grass and old leaf litter, the camera low and close, an old grassy orchard on a sunny slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `apricot_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young apricot saplings with thin small crowns of round heart-shaped glossy leaves with small orange apricots, each crown 18 to 33 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apricot_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young apricot saplings with thin small crowns of round heart-shaped glossy leaves with small orange apricots, drawn larger and simpler, each crown 23 to 43 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apricot_2_young_photo.png`:
```
Realistic landscape photograph of young apricot saplings from knee to head height with thin stems and small crowns of round heart-shaped glossy leaves with small orange apricots, a sparse young growth on open ground, an old grassy orchard on a sunny slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `apricot_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized apricot trees, rounded spreading crowns of round glossy green leaves dotted with small orange apricots, each crown 42 to 66 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apricot_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized apricot trees, rounded spreading crowns of round glossy green leaves dotted with small orange apricots, drawn larger and simpler, each crown 55 to 86 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apricot_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized apricot trees about eight to twelve metres tall, slim trunks with dark reddish-brown cracked bark, crowns of round heart-shaped glossy leaves with small orange apricots, an old grassy orchard on a sunny slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `apricot_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature apricot trees, rounded spreading crowns of round glossy green leaves dotted with small orange apricots, each crown 72 to 102 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apricot_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature apricot trees, rounded spreading crowns of round glossy green leaves dotted with small orange apricots, drawn larger and simpler, each crown 94 to 133 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apricot_4_mature_photo.png`:
```
Realistic landscape photograph of a mature apricot wood, full-grown trees with straight trunks and dark reddish-brown cracked bark, crowns of round heart-shaped glossy leaves with small orange apricots, an old grassy orchard on a sunny slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `apricot_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed apricot forest canopy, rounded spreading crowns of round glossy green leaves dotted with small orange apricots, each crown 102 to 138 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apricot_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed apricot forest canopy, rounded spreading crowns of round glossy green leaves dotted with small orange apricots, drawn larger and simpler, each crown 133 to 179 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apricot_5_high_photo.png`:
```
Realistic landscape photograph of a tall apricot forest with high trunks and dark reddish-brown cracked bark, a closed canopy of round heart-shaped glossy leaves with small orange apricots far overhead, shaded forest floor, an old grassy orchard on a sunny slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `apricot_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth apricot forest of a few huge irregular crowns, wide crowns on crooked dark trunks, one or two fallen giant trunks lying in the gaps, each crown 138 to 192 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apricot_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth apricot forest of a few huge irregular crowns, wide crowns on crooked dark trunks, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 179 to 250 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apricot_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth apricot forest, huge old trunks with dark reddish-brown cracked bark, wide crowns on crooked dark trunks, moss, a fallen giant trunk, dim light under the canopy, an old grassy orchard on a sunny slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `apricot_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead apricot trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, crooked dark branches with dried gum on the bark, a few fallen grey trunks, each crown 72 to 120 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `apricot_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead apricot trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, crooked dark branches with dried gum on the bark, a few fallen grey trunks, drawn larger and simpler, each crown 94 to 156 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `apricot_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead apricot trees, no leaves or needles at all, bare grey weathered branches, crooked dark branches with dried gum on the bark, broken tops, peeling bark, fallen dead trunks on the ground, an old grassy orchard on a sunny slope, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

## Слива (Слива, `plum`)

### 1. Ростки

Карта — `plum_1_sapling_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, freshly sprouted plum seedlings, each a tiny cluster of first leaves: a few small oval serrated leaves on a reddish stem, each crown 4 to 10 pixels across, scattered unevenly and naturally, trees cover less than a tenth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `plum_1_sapling_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, freshly sprouted plum seedlings, each a tiny cluster of first leaves: a few small oval serrated leaves on a reddish stem, drawn larger and simpler, each crown 5 to 13 pixels across, trees cover less than a tenth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `plum_1_sapling_photo.png`:
```
Realistic landscape photograph of a close view of the ground with freshly sprouted plum seedlings only a few centimetres high, a few small oval serrated leaves on a reddish stem, among grass and old leaf litter, the camera low and close, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 2. Молодые

Карта — `plum_2_young_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, young plum saplings with thin small crowns of oval dull green leaves with small dark blue-purple plums, each crown 15 to 28 pixels across, scattered unevenly and naturally, trees cover about a fifth of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `plum_2_young_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, young plum saplings with thin small crowns of oval dull green leaves with small dark blue-purple plums, drawn larger and simpler, each crown 20 to 36 pixels across, trees cover about a fifth of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `plum_2_young_photo.png`:
```
Realistic landscape photograph of young plum saplings from knee to head height with thin stems and small crowns of oval dull green leaves with small dark blue-purple plums, a sparse young growth on open ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 3. Средние

Карта — `plum_3_medium_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, medium-sized plum trees, small rounded upright crowns of oval green leaves dotted with small dark blue-purple plums, each crown 35 to 55 pixels across, scattered unevenly and naturally, trees cover about half of the image, clear gaps between crowns, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `plum_3_medium_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, medium-sized plum trees, small rounded upright crowns of oval green leaves dotted with small dark blue-purple plums, drawn larger and simpler, each crown 46 to 72 pixels across, trees cover about half of the image, clear gaps between crowns, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `plum_3_medium_photo.png`:
```
Realistic landscape photograph of a stand of medium-sized plum trees about eight to twelve metres tall, slim trunks with dark grey-brown bark, crowns of oval dull green leaves with small dark blue-purple plums, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 4. Зрелые

Карта — `plum_4_mature_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, mature plum trees, small rounded upright crowns of oval green leaves dotted with small dark blue-purple plums, each crown 60 to 85 pixels across, scattered unevenly and naturally, trees cover about three quarters of the image, crowns touching in places, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `plum_4_mature_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, mature plum trees, small rounded upright crowns of oval green leaves dotted with small dark blue-purple plums, drawn larger and simpler, each crown 78 to 110 pixels across, trees cover about three quarters of the image, crowns touching in places, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `plum_4_mature_photo.png`:
```
Realistic landscape photograph of a mature plum wood, full-grown trees with straight trunks and dark grey-brown bark, crowns of oval dull green leaves with small dark blue-purple plums, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 5. Высокие

Карта — `plum_5_high_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, a tall closed plum forest canopy, small rounded upright crowns of oval green leaves dotted with small dark blue-purple plums, each crown 85 to 115 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, a closed canopy with only small gaps, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `plum_5_high_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, a tall closed plum forest canopy, small rounded upright crowns of oval green leaves dotted with small dark blue-purple plums, drawn larger and simpler, each crown 110 to 150 pixels across, trees cover nearly all of the image, a closed canopy with only small gaps, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `plum_5_high_photo.png`:
```
Realistic landscape photograph of a tall plum forest with high trunks and dark grey-brown bark, a closed canopy of oval dull green leaves with small dark blue-purple plums far overhead, shaded forest floor, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 6. Вековые

Карта — `plum_6_ancient_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, an ancient old-growth plum forest of a few huge irregular crowns, crowded crowns on thin leaning trunks with suckers at the base, one or two fallen giant trunks lying in the gaps, each crown 115 to 160 pixels across, scattered unevenly and naturally, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `plum_6_ancient_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, an ancient old-growth plum forest of a few huge irregular crowns, crowded crowns on thin leaning trunks with suckers at the base, one or two fallen giant trunks lying in the gaps, drawn larger and simpler, each crown 150 to 208 pixels across, trees cover nearly all of the image, an uneven canopy with one or two gaps where an old giant has fallen, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `plum_6_ancient_photo.png`:
```
Realistic landscape photograph of an ancient old-growth plum forest, huge old trunks with dark grey-brown bark, crowded crowns on thin leaning trunks with suckers at the base, moss, a fallen giant trunk, dim light under the canopy, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```

### 7. Мёртвые

Карта — `plum_7_dead_map.png`:
```
Seamless tileable top-down overlay texture for a strategy game map, dead plum trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thin dark crooked branches and suckers at the base, a few fallen grey trunks, each crown 60 to 100 pixels across, scattered unevenly and naturally, trees cover about two fifths of the image, everything else fully transparent, seen from straight above (orthographic top view, no perspective), painterly realistic style matching a medieval world map, soft even daylight, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no grass, no soil, no cast shadows on the ground, no text, no borders, portrait 1026x1533
```

Мини-карта — `plum_7_dead_minimap.png`:
```
Seamless tileable top-down overlay texture for a small minimap, dead plum trees of full size with no leaves or needles at all, bare grey and silver-brown branches spreading from the trunks like skeletons, thin dark crooked branches and suckers at the base, a few fallen grey trunks, drawn larger and simpler, each crown 78 to 130 pixels across, trees cover about two fifths of the image, seen from straight above, simplified for a small minimap: big simple shapes, low detail, flat clear readable colours, only the trees on a fully transparent background (PNG with alpha); if transparency is not possible, a flat pure white background; no ground, no shadows, no text, no borders, portrait 1026x1533
```

Фото клетки — `plum_7_dead_photo.png`:
```
Realistic landscape photograph of standing dead plum trees, no leaves or needles at all, bare grey weathered branches, thin dark crooked branches and suckers at the base, broken tops, peeling bark, fallen dead trunks on the ground, an old grassy orchard, summer, overcast daylight, natural muted colours, no people, no animals, no buildings, no fences, no tools, no text, landscape 1536x1024
```
