// Подписи уведомления об обновлении игры (js/update.js) на трёх языках.
import { DICT } from './i18n.js';

const STRINGS = {
  en: {
    'upd.text': 'A new version of the game is out.', 'upd.hint': 'Finish what you are typing before you update.',
    'upd.go': 'Update', 'upd.going': 'Updating…', 'upd.later': 'Later',
    'upd.other': 'This is a separate build of the game and may be out of date.', 'upd.otherGo': 'Open the current version', 'upd.close': 'Close',
  },
  uk: {
    'upd.text': 'Вийшла нова версія гри.', 'upd.hint': 'Якщо ви щось пишете, спершу завершіть.',
    'upd.go': 'Оновити', 'upd.going': 'Оновлення…', 'upd.later': 'Пізніше',
    'upd.other': 'Це окрема збірка гри, вона може бути застарілою.', 'upd.otherGo': 'Відкрити актуальну версію', 'upd.close': 'Закрити',
  },
  ru: {
    'upd.text': 'Вышла новая версия игры.', 'upd.hint': 'Если вы что-то пишете, сначала закончите.',
    'upd.go': 'Обновить', 'upd.going': 'Обновляется…', 'upd.later': 'Позже',
    'upd.other': 'Это отдельная сборка игры, она может быть устаревшей.', 'upd.otherGo': 'Открыть актуальную версию', 'upd.close': 'Закрыть',
  },
};
for (const [code, s] of Object.entries(STRINGS)) Object.assign(DICT[code], s);
