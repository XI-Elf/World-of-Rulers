// Подписи вырубки как отдельного действия и возврата материалов при сносе (EN, UK, RU); правила — docs/felling.md. Разметка — js/felling.js.
import { DICT } from './i18n.js';

const STRINGS = {
  en: {
    'fell.title': 'Tree felling', 'fell.gives': 'The trees of this hex are cut down; their wood goes to the settlement’s storages, and the hex is left clear.',
    'fell.start': 'Fell the trees', 'fell.here': 'Felling the trees', 'works.op.fell': 'Trees felled', 'fell.site': 'Tree felling',
    'eco.err.no_trees': 'There are no trees to fell on this hex.', 'fell.raze.back': 'Up to 20 % of the building’s materials come back, less the more it is worn.',
  },
  uk: {
    'fell.title': 'Вирубка дерев', 'fell.gives': 'Дерева цього гекса зрубують; їхня деревина йде на склади поселення, а гекс стає вільним.',
    'fell.start': 'Зрубати дерева', 'fell.here': 'Вирубка дерев', 'works.op.fell': 'Дерева зрубано', 'fell.site': 'Вирубка дерев',
    'eco.err.no_trees': 'На цьому гексі немає дерев для вирубки.', 'fell.raze.back': 'Повертається до 20 % матеріалів будівлі, тим менше, чим більше вона зношена.',
  },
  ru: {
    'fell.title': 'Вырубка деревьев', 'fell.gives': 'Деревья этого гекса срубают; их древесина идёт на склады поселения, а гекс становится свободным.',
    'fell.start': 'Срубить деревья', 'fell.here': 'Вырубка деревьев', 'works.op.fell': 'Деревья срублены', 'fell.site': 'Вырубка деревьев',
    'eco.err.no_trees': 'На этом гексе нет деревьев для вырубки.', 'fell.raze.back': 'Вернётся до 20 % материалов постройки, тем меньше, чем сильнее она изношена.',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export const FELLING_STRINGS = STRINGS;
