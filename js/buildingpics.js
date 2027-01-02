// Картинка постройки в списках поселения — ссылка на её гекс (автор, 01.01.2027: «я должен попадать на этот гекс при нажатии
// на саму пиктограму» и «замени на то, что в альманахе»). Картинки — значки автора из энциклопедии (js/goods.js). Без DOM.
import { t } from './i18n.js';
import { esc } from './common.js';
import { fieldPath, formatCode } from './coords.js';
import { buildingFace } from './goods.js';
import { careLine } from './works.js';

/**
 * at — гексы построек этого типа [[x, y], …]: у каждой своя картинка, иначе к остальным было бы не попасть.
 * Без гексов — просто картинка (например, «Новое строительство»). Подсказка: постройка, гекс, состояние и качество.
 */
export function buildingLinks(code, at = [], eco = null) {
  const face = buildingFace(code);
  if (!at.length) return `<span class="stl-thumb stl-pic" aria-hidden="true">${face}</span>`;
  const pics = at.map(([x, y]) => {
    const c = (eco?.care ?? []).find((v) => v[0] === x && v[1] === y);
    const label = esc([t(`eco.b.${code}`), formatCode(x, y), c && careLine({ quality: c[3], condition: c[4] })].filter(Boolean).join(', '));
    return `<a class="stl-thumb stl-pic" href="${fieldPath(x, y)}" title="${label}" aria-label="${label}">${face}</a>`;
  });
  return pics.length === 1 ? pics[0] : `<span class="stl-pics">${pics.join('')}</span>`;
}
