// Названия свай и построек на сваях (EN, UK, RU): docs/stilts.md.
import { DICT } from './i18n.js';

export const STILTS_STRINGS = {
  en: { 'eco.b.stone_stilt_houses_s1': 'Stilt Houses: stage 1', 'eco.b.stone_stilt_houses_s2': 'Stilt Houses: stage 2', 'eco.b.stone_stilt_houses_s3': 'Stilt Houses: stage 3', 'eco.b.stone_stilt_houses_s4': 'Stilt Houses: stage 4', 'eco.b.stone_stilt_houses_s5': 'Stilt Houses: stage 5',
    'eco.b.stilt_barn_s1': 'Barn on stilts', 'eco.b.stone_stilt_barn_s1': 'Barn on stilts', 'eco.b.stilt_trappers_cabin_s1': 'Trappers cabin on stilts', 'eco.b.stone_stilt_trappers_cabin_s1': 'Trappers cabin on stilts',
    'eco.b.stilt_hunter_shelter_s1': 'Hunter shelter on stilts', 'eco.b.stone_stilt_hunter_shelter_s1': 'Hunter shelter on stilts', 'eco.b.stilt_school_s1': 'School on stilts', 'eco.b.stone_stilt_school_s1': 'School on stilts',
    'eco.b.stilts_s1': 'Stilts, wooden', 'eco.b.stone_stilts_s1': 'Stilts, stone', 'eco.b.stilt_hut_s1': 'Hut on stilts', 'eco.b.stone_stilt_hut_s1': 'Hut on stilts',
    'eco.b.stilt_workshop_s1': 'Workshop on stilts', 'eco.b.stone_stilt_workshop_s1': 'Workshop on stilts' },
  uk: { 'eco.b.stone_stilt_houses_s1': 'Будинки на палях: стадія 1', 'eco.b.stone_stilt_houses_s2': 'Будинки на палях: стадія 2', 'eco.b.stone_stilt_houses_s3': 'Будинки на палях: стадія 3', 'eco.b.stone_stilt_houses_s4': 'Будинки на палях: стадія 4', 'eco.b.stone_stilt_houses_s5': 'Будинки на палях: стадія 5',
    'eco.b.stilt_barn_s1': 'Комора на палях', 'eco.b.stone_stilt_barn_s1': 'Комора на палях', 'eco.b.stilt_trappers_cabin_s1': 'Хатина траперів на палях', 'eco.b.stone_stilt_trappers_cabin_s1': 'Хатина траперів на палях',
    'eco.b.stilt_hunter_shelter_s1': 'Хатина мисливця на палях', 'eco.b.stone_stilt_hunter_shelter_s1': 'Хатина мисливця на палях', 'eco.b.stilt_school_s1': 'Школа на палях', 'eco.b.stone_stilt_school_s1': 'Школа на палях',
    'eco.b.stilts_s1': 'Палі дерев’яні', 'eco.b.stone_stilts_s1': 'Палі кам’яні', 'eco.b.stilt_hut_s1': 'Хатина на палях', 'eco.b.stone_stilt_hut_s1': 'Хатина на палях',
    'eco.b.stilt_workshop_s1': 'Майстерня на палях', 'eco.b.stone_stilt_workshop_s1': 'Майстерня на палях' },
  ru: { 'eco.b.stone_stilt_houses_s1': 'Дома на сваях: стадия 1', 'eco.b.stone_stilt_houses_s2': 'Дома на сваях: стадия 2', 'eco.b.stone_stilt_houses_s3': 'Дома на сваях: стадия 3', 'eco.b.stone_stilt_houses_s4': 'Дома на сваях: стадия 4', 'eco.b.stone_stilt_houses_s5': 'Дома на сваях: стадия 5',
    'eco.b.stilt_barn_s1': 'Амбар на сваях', 'eco.b.stone_stilt_barn_s1': 'Амбар на сваях', 'eco.b.stilt_trappers_cabin_s1': 'Хижина трапперов на сваях', 'eco.b.stone_stilt_trappers_cabin_s1': 'Хижина трапперов на сваях',
    'eco.b.stilt_hunter_shelter_s1': 'Хижина охотника на сваях', 'eco.b.stone_stilt_hunter_shelter_s1': 'Хижина охотника на сваях', 'eco.b.stilt_school_s1': 'Школа на сваях', 'eco.b.stone_stilt_school_s1': 'Школа на сваях',
    'eco.b.stilts_s1': 'Сваи деревянные', 'eco.b.stone_stilts_s1': 'Сваи каменные', 'eco.b.stilt_hut_s1': 'Хижина на сваях', 'eco.b.stone_stilt_hut_s1': 'Хижина на сваях',
    'eco.b.stilt_workshop_s1': 'Мастерская на сваях', 'eco.b.stone_stilt_workshop_s1': 'Мастерская на сваях' },
};
for (const [lang, s] of Object.entries(STILTS_STRINGS)) Object.assign(DICT[lang], s);
