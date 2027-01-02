// Названия видов камня (EN, UK, RU) — как статьи энциклопедии: docs/stones.md.
import { DICT } from './i18n.js';

export const STONES_STRINGS = {
  en: { 'eco.r.bricks': 'Bricks', 'eco.r.limestone': 'Limestone', 'eco.r.granite': 'Granite', 'eco.r.sandstone': 'Sandstone', 'eco.r.basalt': 'Basalt', 'eco.r.marble': 'Marble' },
  uk: { 'eco.r.bricks': 'Цегла', 'eco.r.limestone': 'Вапняк', 'eco.r.granite': 'Граніт', 'eco.r.sandstone': 'Пісковик', 'eco.r.basalt': 'Базальт', 'eco.r.marble': 'Мармур' },
  ru: { 'eco.r.bricks': 'Кирпичи', 'eco.r.limestone': 'Известняк', 'eco.r.granite': 'Гранит', 'eco.r.sandstone': 'Песчаник', 'eco.r.basalt': 'Базальт', 'eco.r.marble': 'Мрамор' },
};
for (const [lang, s] of Object.entries(STONES_STRINGS)) Object.assign(DICT[lang], s);
