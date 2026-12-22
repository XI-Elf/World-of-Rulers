// Скрытые ресурсы: руды и каменный уголь.
// Пока на клетке нет домена, игрок не видит, что под ней лежит: на странице клетки только
// её поверхность (равнина, гранитные горы…), на карте нет значков и подписей этих месторождений,
// в легенде их нет. Найти руду можно только глазами — по неприметной текстуре на карте,
// сверившись с энциклопедией. Когда клетка входит в домен, руда на ней открывается с подписью.
//
// Ограничение: данные карты (data/surface.geojson) отдаются браузеру целиком, поэтому это
// скрытие в интерфейсе, а не тайна. Настоящая тайна — когда месторождения будет отдавать сервер
// только владельцу домена.

/** Ключи скрытых ресурсов. lead_silver — прежняя общая руда; lead и silver — раздельные. */
export const HIDDEN_RESOURCES = new Set(['iron', 'copper', 'tin', 'lead', 'silver', 'lead_silver', 'gold', 'coal']);

export const isHidden = (r) => HIDDEN_RESOURCES.has(r);

/** Месторождения без скрытых ресурсов; месторождение, где остались только скрытые, пропадает целиком. */
export function visibleDeposits(deposits, revealed = false) {
  if (revealed) return deposits;
  const out = [];
  for (const d of deposits || []) {
    const resources = d.resources.filter((r) => !isHidden(r));
    if (resources.length) out.push(resources.length === d.resources.length ? d : { ...d, resources });
  }
  return out;
}

/** Ресурсы для легенды карты: без скрытых. */
export const visibleResourceKeys = (keys) => keys.filter((r) => !isHidden(r));

/** Руды со своим рисунком на карте (textures/ore/, рисунки автора 22.12.2026). У угля рисунка пока нет. */
export const ORE_PICTURES = ['iron', 'copper', 'tin', 'lead', 'silver', 'gold'];

/**
 * Какой рисунок руды лежит на месторождении: первая руда с рисунком. Прежняя общая
 * свинцово-серебряная руда — свинцом или серебром, устойчиво по месту (center), пока в данных
 * её не разделили. null — на месторождении нет руды с рисунком.
 */
export function oreOf(d) {
  for (const r of d.resources || []) {
    if (r === 'lead_silver') {
      const [x = 0, y = 0] = d.center || [];
      let h = Math.imul(Math.round(x), 0x27d4eb2d) ^ Math.imul(Math.round(y), 0x165667b1);
      h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
      return (h >>> 16) & 1 ? 'silver' : 'lead';
    }
    if (ORE_PICTURES.includes(r)) return r;
  }
  return null;
}
