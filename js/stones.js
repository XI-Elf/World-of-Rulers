// Камень по видам (автор, 02.01.2027: «Какой камень. У нас нет такого ресурса. У нас гранит, базальт, известняк, песчаник, кирпичи, мрамор»).
// Прежний общий камень стал гранитом (миграция stones, docs/stones.md); значки — статьи энциклопедии о каждом камне.
import './stonesstrings.js';

/** Виды камня в порядке строки альманаха «Кирпичи / Известняк / Гранит / Песчаник / Базальт / Мрамор». */
export const STONES = ['bricks', 'limestone', 'granite', 'sandstone', 'basalt', 'marble'];
/** Товар → код статьи энциклопедии для значка (enc-img/icon). */
export const STONE_ICONS = { bricks: 'r89', limestone: 'r77', granite: 'r28', sandstone: 'r155', basalt: 'r7', marble: 'r137' };
