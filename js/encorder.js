// Порядок организаций в энциклопедии: от самой простой до самой высокой (просьба автора 30.12.2026).
// Основа — справочник автора: из чего организация повышается, затем влияние, стоимость и кто чей вассал.
// Организация, которой здесь нет, встаёт в конец списка по алфавиту.
export const ORDER = {
  power: ['hamlet', 'village', 'town', 'city', 'lordship', 'barony', 'viscounty', 'vidamy', 'burgraviate',
    'county', 'county-palatine', 'marquisate', 'margraviate', 'principality', 'landgraviate', 'province', 'duchy', 'city-state',
    'grand-duchy', 'grand-principality', 'archduchy', 'viceroyalty', 'confederation', 'kingdom', 'federation', 'tsardom', 'empire'],
  secular: ['religious-settlement', 'parish', 'deanery', 'archdeaconry', 'diocese', 'grand-temple', 'archdiocese', 'primacy', 'patriarchate', 'holy-see'],
  regular: ['priory', 'commandery', 'abbey', 'monastic-order', 'monastic-state'],
  societies: ['union', 'trade-society', 'brotherhood', 'academy', 'guild', 'order-of-honour'],
};

/** Место организации в своём подразделе; для остальных статей — Infinity. */
export function rankOf(sub, key) {
  const i = ORDER[sub]?.indexOf(key) ?? -1;
  return i < 0 ? Infinity : i;
}
