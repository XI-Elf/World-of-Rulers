// Жетоны и ускорение процессов за них (миграция tokens, docs/tokens.md): кошелёк игрока, блок кнопок «Ускорить» и нажатие на них.
// Цену и сам расчёт ведёт сервер (public.tokens_rush): 1 жетон — 1 минута, «до конца» — оставшиеся минуты, округлённые вверх.
import { t, plural } from './i18n.js';
import { fmt } from './common.js';
import { duration } from './march.js';
import './tokensstrings.js';

export const MINUTE = 1; // жетонов за минуту — как на сервере (tokens_me().minute)
const STEPS = [10, 60]; // быстрые кнопки, минут

/** Сколько жетонов стоит ускорить на min минут процесс, которому осталось left секунд; min null — до конца. */
export function rushCost(left, min = null) {
  const all = Math.max(1, Math.ceil(left / 60 - 1e-9));
  return Math.min(min ?? all, all) * MINUTE;
}

/** Кошелёк вошедшего игрока: balance — число или null (не знаем: не вошёл, нет связи или сервер ещё без жетонов). */
export const wallet = {
  balance: null, at: 0, asking: null,
  /** Спросить сервер, если давно не спрашивали; changed() — когда число изменилось. */
  load(api, changed = () => {}, force = false) {
    if (!api?.me || this.asking || (!force && Date.now() - this.at < 60_000)) return this.asking;
    this.asking = api.me().then((w) => { const was = this.balance; this.balance = Number(w?.balance ?? 0); this.at = Date.now(); if (was !== this.balance) changed(); },
      () => { this.at = Date.now(); }).finally(() => { this.asking = null; });
    return this.asking;
  },
};

/**
 * Блок «Ускорить за жетоны» под таймером: kind — 'site' | 'march' | 'cart', ref — номер стройки, персонажа или повозки,
 * left — секунд до конца. '' — ускорять нечего или кошелёк неизвестен.
 */
export function rushBlock(kind, ref, left, { off = '', balance = wallet.balance } = {}) {
  if (balance == null || !(left > 0) || ref == null) return '';
  const all = rushCost(left), tokens = (n) => `${fmt(n)} ${plural(n, 'pl.token')}`;
  const button = (min) => {
    const cost = rushCost(left, min), label = min ? t('tokens.by', { time: duration(min * 60), cost: tokens(cost) }) : t('tokens.all', { cost: tokens(cost) });
    return `<button type="button" class="btn pawn-go rush-go" data-rush="${kind}" data-ref="${ref}"${min ? ` data-min="${min}"` : ''}${balance < cost ? ' disabled' : off}>${label}</button>`;
  };
  return `<div class="rush"><p class="small">${t('tokens.rush', { n: balance ? tokens(balance) : t('tokens.none') })}</p>
    <p class="bld-acts">${STEPS.filter((m) => m * MINUTE < all).map(button).join(' ')} ${button(null)}</p></div>`;
}

const ERRORS = { tokens_few: 'tokens.err.few', tokens_stands: 'tokens.err.stands', tokens_gone: 'tokens.err.gone', tokens_old: 'tokens.err.old', tokens_bad_request: 'tokens.err.bad' };
/** Подпись ошибки ускорения или '' — не наша ошибка. */
export const tokensError = (code) => (ERRORS[code] ? t(ERRORS[code]) : '');

/**
 * Нажатие на кнопку ускорения внутри события e. api — account.tokens; done({ kind, ref, res }) — после ответа сервера,
 * failed(text, code) — при отказе. true — нажатие наше (страница дальше его не разбирает).
 */
export function rushClick(e, { api, done = () => {}, failed = () => {}, busy = () => {} }) {
  const b = e.target.closest?.('[data-rush]');
  if (!b) return false;
  if (b.disabled) return true;
  const kind = b.dataset.rush, ref = Number(b.dataset.ref), min = b.dataset.min ? Number(b.dataset.min) : null, key = crypto.randomUUID();
  busy(true);
  const ask = () => api.rush(kind, ref, min, key);
  ask().catch((err) => (err.code === 'offline' ? ask() : Promise.reject(err))).then((res) => { // повтор с тем же номером не списывает второй раз
    if (res?.balance != null) { wallet.balance = Number(res.balance); wallet.at = Date.now(); }
    busy(false); done({ kind, ref, res });
  }, (err) => {
    if (err.code === 'tokens_few') wallet.at = 0; // число на странице устарело
    busy(false); failed(tokensError(err.code), err.code);
  });
  return true;
}
