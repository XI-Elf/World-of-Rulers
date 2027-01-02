// Сваи (автор, 02.01.2027): из плотного дерева или из камня, там, где хижине и мастерской не устоять; на них — хижина и мастерская
// «на сваях». Миграция stilts, docs/stilts.md. Своих значков и статей у свай нет; у построек на сваях — значок и статья хижины и мастерской.
import './stiltsstrings.js';

/** Вид постройки (код без номера) → код статьи справочника для значка. */
export const STILT_ICONS = { stilt_hut_s: 'r757', stone_stilt_hut_s: 'r757', stilt_workshop_s: 'r485', stone_stilt_workshop_s: 'r485' };
/** Вид постройки → адрес статьи в разделе «Здания». */
export const STILT_ARTICLES = { stilt_hut_s: 'farms/residential-area-2', stone_stilt_hut_s: 'farms/residential-area-2', stilt_workshop_s: 'workshops/workshop', stone_stilt_workshop_s: 'workshops/workshop' };
export const isStilts = (code) => /^(stone_)?stilts_s1$/.test(code ?? '');
