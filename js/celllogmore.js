// Журнал гекса: отмена, остановка и возобновление работ, рубка деревьев (автор, 02.01.2027: «Відсутній запис про відміну будівництва»;
// миграция cell_log_more, docs/cell-log-more.md). Тексты EN, UK, RU; у рубки нет постройки — свой текст.
import { DICT } from './i18n.js';

/** Новые виды событий журнала. */
export const MORE_KINDS = ['cancel', 'pause', 'resume', 'fell', 'felled'];
/** Ключ текста события: отмена, остановка и возобновление рубки (без постройки) — свои тексты. */
export const logKey = (e) => (['cancel', 'pause', 'resume'].includes(e.kind) && !e.building ? `log.${e.kind}.fell` : `log.${e.kind}`);

const STRINGS = {
  en: { 'log.cancel': 'Work cancelled: {building}. Lord: {name}.', 'log.cancel.fell': 'Felling cancelled. Lord: {name}.',
    'log.pause': 'Work paused: {building}. Lord: {name}.', 'log.pause.fell': 'Felling paused. Lord: {name}.',
    'log.resume': 'Work resumed: {building}. Lord: {name}.', 'log.resume.fell': 'Felling resumed. Lord: {name}.',
    'log.fell': 'Felling begun. Lord: {name}.', 'log.felled': 'Trees felled. Lord: {name}.' },
  uk: { 'log.cancel': 'Роботи скасовано: {building}. Лорд: {name}.', 'log.cancel.fell': 'Рубку скасовано. Лорд: {name}.',
    'log.pause': 'Роботи зупинено: {building}. Лорд: {name}.', 'log.pause.fell': 'Рубку зупинено. Лорд: {name}.',
    'log.resume': 'Роботи відновлено: {building}. Лорд: {name}.', 'log.resume.fell': 'Рубку відновлено. Лорд: {name}.',
    'log.fell': 'Почато рубку дерев. Лорд: {name}.', 'log.felled': 'Дерева зрубано. Лорд: {name}.' },
  ru: { 'log.cancel': 'Работы отменены: {building}. Лорд: {name}.', 'log.cancel.fell': 'Рубка отменена. Лорд: {name}.',
    'log.pause': 'Работы остановлены: {building}. Лорд: {name}.', 'log.pause.fell': 'Рубка остановлена. Лорд: {name}.',
    'log.resume': 'Работы возобновлены: {building}. Лорд: {name}.', 'log.resume.fell': 'Рубка возобновлена. Лорд: {name}.',
    'log.fell': 'Начата рубка деревьев. Лорд: {name}.', 'log.felled': 'Деревья срублены. Лорд: {name}.' },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
