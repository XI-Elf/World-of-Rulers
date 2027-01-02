// Подписи жетонов и ускорения (EN, UK, RU); правила — docs/tokens.md, разметка — js/tokens.js.
import { DICT } from './i18n.js';

const STRINGS = {
  en: {
    'tokens.rush': 'Speed it up with tokens: a minute costs 1 token. You have {n}.', 'tokens.none': 'no tokens yet',
    'tokens.by': 'Faster by {time}: {cost}', 'tokens.all': 'Finish now: {cost}', 'tokens.done': 'Sped up, spent: {cost}.',
    'pl.token': { one: 'token', other: 'tokens' },
    'tokens.err.few': 'Not enough tokens.', 'tokens.err.stands': 'The work is standing still, there is nothing to speed up. Go on with it first.',
    'tokens.err.gone': 'It is already over.', 'tokens.err.old': 'This construction was begun by the old rules and can not be sped up.', 'tokens.err.bad': 'Not done. Please try again.',
  },
  uk: {
    'tokens.rush': 'Прискорити за жетони: хвилина коштує 1 жетон. У вас {n}.', 'tokens.none': 'поки немає жетонів',
    'tokens.by': 'На {time} швидше: {cost}', 'tokens.all': 'Завершити зараз: {cost}', 'tokens.done': 'Прискорено, витрачено: {cost}.',
    'pl.token': { one: 'жетон', few: 'жетони', many: 'жетонів', other: 'жетона' },
    'tokens.err.few': 'Недостатньо жетонів.', 'tokens.err.stands': 'Робота стоїть, прискорювати нічого. Спершу продовжте її.',
    'tokens.err.gone': 'Це вже закінчилося.', 'tokens.err.old': 'Це будівництво почато за старими правилами, його не прискорити.', 'tokens.err.bad': 'Не виконано. Спробуйте ще раз.',
  },
  ru: {
    'tokens.rush': 'Ускорить за жетоны: минута стоит 1 жетон. У вас {n}.', 'tokens.none': 'пока нет жетонов',
    'tokens.by': 'На {time} быстрее: {cost}', 'tokens.all': 'Закончить сейчас: {cost}', 'tokens.done': 'Ускорено, потрачено: {cost}.',
    'pl.token': { one: 'жетон', few: 'жетона', many: 'жетонов', other: 'жетона' },
    'tokens.err.few': 'Недостаточно жетонов.', 'tokens.err.stands': 'Работа стоит, ускорять нечего. Сначала продолжите её.',
    'tokens.err.gone': 'Это уже закончилось.', 'tokens.err.old': 'Эта стройка начата по старым правилам, её не ускорить.', 'tokens.err.bad': 'Не выполнено. Попробуйте ещё раз.',
  },
};
for (const [lang, s] of Object.entries(STRINGS)) Object.assign(DICT[lang], s);
export const TOKENS_STRINGS = STRINGS;
