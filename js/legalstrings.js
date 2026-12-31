// Строки документов игры: страницы /terms, /rules, /privacy, галочка при регистрации, уведомление перед форумом (EN, UK, RU).
import { DICT } from './i18n.js';

const A = (href) => `<a href="${href}" target="_blank" rel="noopener">`;

export const LEGAL_STRINGS = {
  en: {
    'legal.terms': 'User Agreement', 'legal.rules': 'Game and Forum Rules', 'legal.privacy': 'Privacy Policy',
    'legal.docs': 'Game documents', 'legal.loading': 'Loading…',
    'legal.error': 'The document did not load. Check your connection and try again.', 'legal.retry': 'Try again',
    'legal.note': 'This is a translation for convenience. The Ukrainian text is the main one.', 'legal.original': 'Read in Ukrainian',
    'legal.reg.accept': `I am 18 or older and I accept the ${A('/terms')}User Agreement</a>, the ${A('/rules')}Game and Forum Rules</a> and the ${A('/privacy')}Privacy Policy</a>.`,
    'legal.forum.h': 'Before you open the forum',
    'legal.forum.p': 'The forum follows the Game and Forum Rules. Please read them: by continuing, you agree to follow them.',
    'legal.forum.read': 'Read the rules', 'legal.forum.ok': 'I accept',
  },
  uk: {
    'legal.terms': 'Угода користувача', 'legal.rules': 'Правила гри та форуму', 'legal.privacy': 'Політика конфіденційності',
    'legal.docs': 'Документи гри', 'legal.loading': 'Завантаження…',
    'legal.error': 'Документ не завантажився. Перевірте з’єднання і спробуйте ще раз.', 'legal.retry': 'Спробувати ще раз',
    'legal.note': '', 'legal.original': '',
    'legal.reg.accept': `Мені виповнилося 18 років, і я приймаю ${A('/terms')}Угоду користувача</a>, ${A('/rules')}Правила гри та форуму</a> та ${A('/privacy')}Політику конфіденційності</a>.`,
    'legal.forum.h': 'Перш ніж відкрити форум',
    'legal.forum.p': 'На форумі діють Правила гри та форуму. Ознайомтеся з ними: продовжуючи, ви погоджуєтеся їх дотримуватися.',
    'legal.forum.read': 'Прочитати правила', 'legal.forum.ok': 'Приймаю',
  },
  ru: {
    'legal.terms': 'Пользовательское соглашение', 'legal.rules': 'Правила игры и форума', 'legal.privacy': 'Политика конфиденциальности',
    'legal.docs': 'Документы игры', 'legal.loading': 'Загрузка…',
    'legal.error': 'Документ не загрузился. Проверьте соединение и попробуйте ещё раз.', 'legal.retry': 'Попробовать ещё раз',
    'legal.note': 'Это перевод для удобства. Основной текст — на украинском языке.', 'legal.original': 'Читать на украинском',
    'legal.reg.accept': `Мне исполнилось 18 лет, и я принимаю ${A('/terms')}Пользовательское соглашение</a>, ${A('/rules')}Правила игры и форума</a> и ${A('/privacy')}Политику конфиденциальности</a>.`,
    'legal.forum.h': 'Прежде чем открыть форум',
    'legal.forum.p': 'На форуме действуют Правила игры и форума. Ознакомьтесь с ними: продолжая, вы соглашаетесь их соблюдать.',
    'legal.forum.read': 'Прочитать правила', 'legal.forum.ok': 'Принимаю',
  },
};
for (const [lang, s] of Object.entries(LEGAL_STRINGS)) Object.assign(DICT[lang], s);
