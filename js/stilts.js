// Сваи (автор, 02.01.2027): из плотного дерева или из камня, там, где хижине и мастерской не устоять; на них — хижина, мастерская,
// амбар, хижина траппера, охотничий приют и школа «на сваях». Миграция stilts, docs/stilts.md. Картинки свай — фото автора (02.01.2027, building-photos, как есть); статей у свай нет. У построек на сваях — значок и статья той же постройки без свай.
import './stiltsstrings.js';

// Постройки на сваях: код без «stilt_» и без номера → вид постройки игры, чьи значок и статья у неё
const LIKE = { hut: ['r757', 'farms/residential-area-2'], workshop: ['r485', 'workshops/workshop'], barn: ['r243', 'storage/barn'],
  trappers_cabin: ['r756', 'farms/trappers-cabin'], hunter_shelter: ['r755', 'farms/hunter-shelter'], school: ['r780', 'public/school'],
  houses: ['r347', 'residences/stilt-houses'] }; // «Дома на сваях» альманаха на каменных сваях (миграция stilt_homes)
const KINDS = Object.entries(LIKE).flatMap(([k, v]) => [[`stilt_${k}_s`, v], [`stone_stilt_${k}_s`, v]]);
/** Вид постройки (код без номера) → код статьи справочника для значка. */
export const STILT_ICONS = Object.fromEntries(KINDS.map(([k, [c]]) => [k, c]));
/** Вид постройки → адрес статьи в разделе «Здания». */
export const STILT_ARTICLES = Object.fromEntries(KINDS.map(([k, [, u]]) => [k, u]));
/** Сваи: вид постройки → картинка автора (файл как прислан, без пережатия). */
export const STILT_FACES = { stilts_s: '/building-photos/stilts-wood.jpg', stone_stilts_s: '/building-photos/stilts-stone.jpg' };
export const isStilts = (code) => /^(stone_)?stilts_s1$/.test(code ?? '');
