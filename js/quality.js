// Качество — шкала со звёздами, проценты — в подсказке при наведении и при нажатии на телефоне (автор, 01.01.2027: «качество
// должно быть встроено в шкалу… правило качества касается всего, у чего есть качество»). Подписи — goods.quality и
// works.quality.expect. Без DOM: подсказку показывает CSS (.qb[data-q] в style.css), нажатие даёт ей фокус.
import { t } from './i18n.js';
import { esc } from './common.js';
import { coins } from './economy.js';
import './goodsstrings.js';
import './worksstrings.js';

/** Подпись качества q (1/100 %): «Качество 50 %»; expect — ожидаемое качество работы. */
export const qualityTip = (q, expect = false) => {
  const n = coins(q * 1e4, 0);
  return expect ? t('works.quality.expect', { n }) : `${t('goods.quality')} ${n} %`;
};
/** Шкала качества: заполнена на q из 10000; size — 'big' в окне материала, иначе строчная. */
export function qualityBar(q, { size = '', expect = false } = {}) {
  const tip = qualityTip(q, expect), w = Math.round(Math.min(10000, Math.max(0, q)) / 100);
  return `<span class="qb${size ? ` ${size}` : ''}" tabindex="0" role="img" aria-label="${esc(tip)}" data-q="${esc(tip)}"><u style="width:${w}%"></u><span aria-hidden="true">★★★★★</span></span>`;
}
