// Подписи подразделов энциклопедии со статьями справочника автора (js/encdata.js) — EN, UK, RU.
// Названия подразделов — названия разделов справочника.
import { DICT } from './i18n.js';

const STRINGS = {
  en: {
    'enc.sub.materials': 'Elements and resources', 'enc.sub.terrain': 'Other terrain',
    'enc.sub.goods': 'Items', 'enc.sub.relics': 'Relics', 'enc.sub.structures': 'Structures',
    'enc.sub.people': 'Units and characters', 'enc.sub.positions': 'Positions in organizations', 'enc.sub.orgs': 'Organizations and factions',
    'enc.sub.attributes': 'Attributes', 'enc.sub.skills': 'Skills', 'enc.sub.mechanics': 'Actions and mechanics',
    'enc.sub.holidays': 'Holidays', 'enc.sub.notation': 'Notation', 'enc.ref': 'From the reference book', 'enc.loading': 'Loading…',
  },
  uk: {
    'enc.sub.materials': 'Елементи й ресурси', 'enc.sub.terrain': 'Інша місцевість',
    'enc.sub.goods': 'Предмети', 'enc.sub.relics': 'Реліквії', 'enc.sub.structures': 'Споруди',
    'enc.sub.people': 'Юніти й персонажі', 'enc.sub.positions': 'Посади в організаціях', 'enc.sub.orgs': 'Організації та фракції',
    'enc.sub.attributes': 'Характеристики', 'enc.sub.skills': 'Навички', 'enc.sub.mechanics': 'Дії та механіки',
    'enc.sub.holidays': 'Свята', 'enc.sub.notation': 'Умовні позначення', 'enc.ref': 'З довідника', 'enc.loading': 'Завантаження…',
  },
  ru: {
    'enc.sub.materials': 'Элементы и ресурсы', 'enc.sub.terrain': 'Другая местность',
    'enc.sub.goods': 'Предметы', 'enc.sub.relics': 'Реликвии', 'enc.sub.structures': 'Сооружения',
    'enc.sub.people': 'Юниты и персонажи', 'enc.sub.positions': 'Должности в организациях', 'enc.sub.orgs': 'Организации и фракции',
    'enc.sub.attributes': 'Характеристики', 'enc.sub.skills': 'Навыки', 'enc.sub.mechanics': 'Действия и механики',
    'enc.sub.holidays': 'Праздники', 'enc.sub.notation': 'Условные обозначения', 'enc.ref': 'Из справочника', 'enc.loading': 'Загрузка…',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
