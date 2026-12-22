// Скрытые ресурсы: руды и каменный уголь.
// Пока на клетке нет домена, игрок не видит, что под ней лежит: на странице клетки только
// её поверхность (равнина, гранитные горы…), на карте нет значков и подписей этих месторождений,
// в легенде их нет. Найти руду можно только глазами — по неприметной текстуре на карте,
// сверившись с энциклопедией. Когда клетка входит в домен, руда на ней открывается с подписью.
//
// Ограничение: данные карты (data/surface.geojson) отдаются браузеру целиком, поэтому это
// скрытие в интерфейсе, а не тайна. Настоящая тайна — когда месторождения будет отдавать сервер
// только владельцу домена.

/** Ключи скрытых ресурсов. Свинец и серебро — отдельные руды (общей свинцово-серебряной нет с 2026-12-22). */
export const HIDDEN_RESOURCES = new Set(['iron', 'copper', 'tin', 'lead', 'silver', 'gold', 'coal']);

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

/** Какой рисунок руды лежит на месторождении: первая руда с рисунком; null — такой руды нет. */
export const oreOf = (d) => (d.resources || []).find((r) => ORE_PICTURES.includes(r)) || null;
