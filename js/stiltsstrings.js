// Названия свай и построек на сваях (EN, UK, RU): docs/stilts.md.
import { DICT } from './i18n.js';

export const STILTS_STRINGS = {
  en: { 'eco.b.stilts_s1': 'Stilts, wooden', 'eco.b.stone_stilts_s1': 'Stilts, stone', 'eco.b.stilt_hut_s1': 'Hut on stilts', 'eco.b.stone_stilt_hut_s1': 'Hut on stilts',
    'eco.b.stilt_workshop_s1': 'Workshop on stilts', 'eco.b.stone_stilt_workshop_s1': 'Workshop on stilts' },
  uk: { 'eco.b.stilts_s1': 'Палі дерев’яні', 'eco.b.stone_stilts_s1': 'Палі кам’яні', 'eco.b.stilt_hut_s1': 'Хатина на палях', 'eco.b.stone_stilt_hut_s1': 'Хатина на палях',
    'eco.b.stilt_workshop_s1': 'Майстерня на палях', 'eco.b.stone_stilt_workshop_s1': 'Майстерня на палях' },
  ru: { 'eco.b.stilts_s1': 'Сваи деревянные', 'eco.b.stone_stilts_s1': 'Сваи каменные', 'eco.b.stilt_hut_s1': 'Хижина на сваях', 'eco.b.stone_stilt_hut_s1': 'Хижина на сваях',
    'eco.b.stilt_workshop_s1': 'Мастерская на сваях', 'eco.b.stone_stilt_workshop_s1': 'Мастерская на сваях' },
};
for (const [lang, s] of Object.entries(STILTS_STRINGS)) Object.assign(DICT[lang], s);
