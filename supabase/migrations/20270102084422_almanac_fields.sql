-- The fields that the almanac gives no stages (the author, 02.01.2027: «Найди там альтернативный способ и время выращивания культур», «время
-- сколько это займёт есть в … энциклопедии»; docs/almanac-buildings.md): 6 fields, 6 goods (their seed) the merchant sells, 0 works.
-- The work and its ×N are the encyclopedia's (sowing ×5, planting ×20 with 200 l of water, as the wheat, flax and potato fields); the seed
-- is the real seed rate, scaled to a field of the game as the wheat is (FIELDS in tools/enc50/buildings.py). Terrain and base: as the wheat field.

-- ---------- goods ----------
insert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores) values
  (90, 'clover', 50000, 1, 10000, false, 10000, 1, '{general}'), -- Клевер: 0.05 за кг
  (91, 'hemp_seeds', 50000, 1, 10000, false, 1333, 1, '{general}'), -- Конопляные семена: 0.05 за кг
  (92, 'cassava', 5000000, 2, 70000, false, 1666667, 1, '{general}'), -- Маниок: 5 за т
  (93, 'oats', 150000, 1, 0, false, 2326, 1, '{general}'), -- Овёс: 0.15 за кг
  (94, 'rice', 300000, 1, 0, false, 1724, 1, '{general}'), -- Рис: 0.3 за кг
  (95, 'barley', 200000, 1, 0, false, 1613, 1, '{general}'); -- Ячмень: 0.2 за кг

-- ---------- buildings ----------
with r(k, jobs) as (values
  (1, '[{"job":"sowing","n":5,"need":{"clover":7000}}]'),
  (2, '[{"job":"sowing","n":5,"need":{"hemp_seeds":30000}}]'),
  (3, '[{"job":"planting","n":20,"need":{"cassava":40,"water":200000}}]'),
  (4, '[{"job":"sowing","n":5,"need":{"oats":60000}}]'),
  (5, '[{"job":"planting","n":20,"need":{"rice":45000,"water":200000}}]'),
  (6, '[{"job":"sowing","n":5,"need":{"barley":60000}}]')
),
t(tk, terrain) as (values
  (1, $${bushland,chalk,clay,coal,copper,emeralds,gold,meadow,plain,sapphires,silt,silver,tundra,bank}$$::text[])
),
v(code, n, base, store, housing, needs_road, apart, kind, tk, k, carries) as (values
  ('clover_field_s1', 0, 'field_s1', 0, 0, false, 0, null, 1, 1, false), ('hemp_field_s1', 1, 'field_s1', 0, 0, false, 0, null, 1, 2, false),
  ('cassava_field_s1', 2, 'field_s1', 0, 0, false, 0, null, 1, 3, false), ('oat_field_s1', 3, 'field_s1', 0, 0, false, 0, null, 1, 4, false),
  ('rice_field_s1', 4, 'field_s1', 0, 0, false, 0, null, 1, 5, false), ('barley_field_s1', 5, 'field_s1', 0, 0, false, 0, null, 1, 6, false)
)
insert into economy.building_types(code, sort, base, store, housing, kind, wears, terrain, road, needs_road, apart, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.base, v.store, v.housing, v.kind, true,
    t.terrain, v.carries, v.needs_road, v.apart, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb from v join r using (k) join t using (tk);
update economy.building_types b set -- for the pages opened before this change, as in `construction`
  timber = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 6), 0), stone = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 7), 0)
  where b.code in ('clover_field_s1', 'hemp_field_s1', 'cassava_field_s1', 'oat_field_s1', 'rice_field_s1', 'barley_field_s1');

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'almanac_fields: %', v; end if;
end $$;
