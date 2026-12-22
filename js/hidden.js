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
