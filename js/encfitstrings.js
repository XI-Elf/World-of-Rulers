// Тексты блока «Условия стройки» в статьях энциклопедии о постройках (js/encfit.js).
import { DICT } from './i18n.js';

const STRINGS = {
  en: {
    'fit.h': 'Building conditions', 'fit.here': 'Where your pawn stands:', 'fit.nopawn': 'Bring a pawn to a hex on the map to see each condition checked there.', 'fit.walking': '(your pawn is on its way here)', 'fit.domain': 'Domain {name}', 'fit.wild': 'Outside the domains',
    'fit.yes': 'yes', 'fit.no': 'no',
    'fit.land': 'One of these terrains: {list}', 'fit.land.here': 'Here: {list}.', 'fit.land.no': 'Here: {list}. This terrain is not on the list.', 'fit.land.unknown': 'The terrain of this hex is not known yet.',
    'fit.base': 'Built on: {what}', 'fit.base.on': 'This hex has: {what}.', 'fit.base.none': 'There is nothing to build on here.',
    'fit.free': 'A free hex', 'fit.free.centre': 'This is the centre of the settlement.',
    'fit.road': 'A road on one of the six neighbouring hexes', 'fit.road.far': 'Hexes to the nearest road: {n}.', 'fit.road.none': 'There are no roads in this domain yet.',
    'fit.apart': 'No building of the same kind closer than {n} yin', 'fit.apart.no': 'A building of the same kind is closer.',
    'fit.mine': 'In your own domain', 'fit.mine.other': 'You can build only in your own domain.', 'fit.mine.none': 'You can build only in your own domain, and this hex belongs to none.',
    'fit.game': 'In the game', 'fit.game.lacks': 'Not in the game yet: {list}.',
  },
  uk: {
    'fit.h': 'Умови будівництва', 'fit.here': 'Там, де стоїть ваша пішка:', 'fit.nopawn': 'Приведіть пішку на гекс карти, і кожну умову буде перевірено там.', 'fit.walking': '(ваша пішка йде сюди)', 'fit.domain': 'Домен {name}', 'fit.wild': 'Поза доменами',
    'fit.yes': 'так', 'fit.no': 'ні',
    'fit.land': 'Одна з місцевостей: {list}', 'fit.land.here': 'Тут: {list}.', 'fit.land.no': 'Тут: {list}. Цієї місцевості немає у списку.', 'fit.land.unknown': 'Місцевість цього гекса ще невідома.',
    'fit.base': 'Будується на: {what}', 'fit.base.on': 'На цьому гексі: {what}.', 'fit.base.none': 'Тут немає, на чому будувати.',
    'fit.free': 'Вільний гекс', 'fit.free.centre': 'Це центр поселення.',
    'fit.road': 'Дорога на одному з шести сусідніх гексів', 'fit.road.far': 'До найближчої дороги гексів: {n}.', 'fit.road.none': 'У цьому домені ще немає доріг.',
    'fit.apart': 'Іншої такої споруди ближче ніж за {n} інів немає', 'fit.apart.no': 'Інша така споруда стоїть ближче.',
    'fit.mine': 'У своєму домені', 'fit.mine.other': 'Будувати можна лише у своєму домені.', 'fit.mine.none': 'Будувати можна лише у своєму домені, а цей гекс нічий.',
    'fit.game': 'Є в грі', 'fit.game.lacks': 'У грі ще немає: {list}.',
  },
  ru: {
    'fit.h': 'Условия стройки', 'fit.here': 'Там, где стоит ваша пешка:', 'fit.nopawn': 'Приведите пешку на гекс карты, и каждое условие будет проверено там.', 'fit.walking': '(ваша пешка идёт сюда)', 'fit.domain': 'Домен {name}', 'fit.wild': 'Вне доменов',
    'fit.yes': 'да', 'fit.no': 'нет',
    'fit.land': 'Одна из местностей: {list}', 'fit.land.here': 'Здесь: {list}.', 'fit.land.no': 'Здесь: {list}. Этой местности нет в списке.', 'fit.land.unknown': 'Местность этого гекса пока неизвестна.',
    'fit.base': 'Строится на: {what}', 'fit.base.on': 'На этом гексе: {what}.', 'fit.base.none': 'Здесь не на чем строить.',
    'fit.free': 'Свободный гекс', 'fit.free.centre': 'Это центр поселения.',
    'fit.road': 'Дорога на одном из шести соседних гексов', 'fit.road.far': 'До ближайшей дороги гексов: {n}.', 'fit.road.none': 'В этом домене пока нет дорог.',
    'fit.apart': 'Другой такой постройки ближе {n} иней нет', 'fit.apart.no': 'Другая такая постройка стоит ближе.',
    'fit.mine': 'В своём домене', 'fit.mine.other': 'Строить можно только в своём домене.', 'fit.mine.none': 'Строить можно только в своём домене, а этот гекс ничей.',
    'fit.game': 'Есть в игре', 'fit.game.lacks': 'В игре ещё нет: {list}.',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export const ENCFIT_STRINGS = STRINGS;
