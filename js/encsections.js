// Энциклопедия: список разделов и их подписи на трёх языках интерфейса.
// Разделы пока пустые: статьи появятся, когда их напишет автор игры.
// Модуль без DOM: подписи добавляются в общий словарь i18n при импорте (тесты в node).
import { DICT } from './i18n.js';

/** Отдельная кнопка над списком разделов. */
export const ALMANAC = 'almanac';
/** Разделы по порядку (хронологии нет — убрана по просьбе автора). */
export const SECTIONS = ['organizations', 'units', 'buildings', 'items', 'resources', 'geology', 'cults', 'skills', 'actions'];
export const ALL = [ALMANAC, ...SECTIONS];

const STRINGS = {
  en: {
    'enc.title': 'Encyclopedia', 'enc.pageTitle': 'World of Rulers — Encyclopedia', 'enc.sections': 'Sections',
    'enc.back': '← Sections', 'enc.toMap': 'Map', 'enc.empty': 'Nothing here yet.', 'enc.more': 'More in the encyclopedia', 'enc.close': 'Close',
    'enc.almanac': 'Almanac', 'enc.organizations': 'Organizations', 'enc.units': 'Units', 'enc.buildings': 'Buildings', 'enc.items': 'Items',
    'enc.resources': 'Resources', 'enc.geology': 'Geology', 'enc.cults': 'Cults', 'enc.skills': 'Skills', 'enc.actions': 'Actions',
  },
  uk: {
    'enc.title': 'Енциклопедія', 'enc.pageTitle': 'World of Rulers — Енциклопедія', 'enc.sections': 'Розділи',
    'enc.back': '← Розділи', 'enc.toMap': 'Мапа', 'enc.empty': 'Поки що порожньо.', 'enc.more': 'Детальніше в енциклопедії', 'enc.close': 'Закрити',
    'enc.almanac': 'Альманах', 'enc.organizations': 'Організації', 'enc.units': 'Одиниці', 'enc.buildings': 'Будинки', 'enc.items': 'Предмети',
    'enc.resources': 'Ресурси', 'enc.geology': 'Геологія', 'enc.cults': 'Культи', 'enc.skills': 'Навички', 'enc.actions': 'Дії',
  },
  ru: {
    'enc.title': 'Энциклопедия', 'enc.pageTitle': 'World of Rulers — Энциклопедия', 'enc.sections': 'Разделы',
    'enc.back': '← Разделы', 'enc.toMap': 'Карта', 'enc.empty': 'Пока пусто.', 'enc.more': 'Подробнее в энциклопедии', 'enc.close': 'Закрыть',
    'enc.almanac': 'Альманах', 'enc.organizations': 'Организации', 'enc.units': 'Единицы', 'enc.buildings': 'Здания', 'enc.items': 'Предметы',
    'enc.resources': 'Ресурсы', 'enc.geology': 'Геология', 'enc.cults': 'Культы', 'enc.skills': 'Навыки', 'enc.actions': 'Действия',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);

/** Раздел из адреса: /encyclopedia/<раздел>; неизвестный или пустой — null (список разделов). */
export function sectionFromPath(pathname) {
  const m = /^\/encyclopedia\/([a-z]+)\/?$/.exec(pathname);
  return m && ALL.includes(m[1]) ? m[1] : null;
}
