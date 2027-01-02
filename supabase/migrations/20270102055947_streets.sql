-- Streets of the almanac (docs/streets.md): the nine street articles of the hex map with all their stages (street, a house, two, three
-- and four houses; the author, 02.01.2027: «у улиц там больше чем 2 стадии»), taken from the almanac by tools/enc50/catalog.py.
-- The author, 01.01.2027: the first two stages need no glass and no furniture («Убери из альманаха требования для первых, для улиц и
-- для одного дома… необходимость в мебели и стеклах»), so there glazing and furnishing are left out, as in the encyclopedia
-- (tools/enc50/streets.py). From two houses on, as the almanac says: glass, linseed oil, beds, tables and chairs, which the game
-- cannot make yet; the travelling merchant sells them at a market square, as every material. The four fifth stages that the almanac
-- roofs need roof tiles or roofing slate, sold the same way.
-- New goods: sand, lime, clay in tonnes (a thousandth is a kilogram); linseed oil in litres; glass, tables, chairs, beds in pieces; roof
-- tiles and roofing slate in square yins. The first settlers bring enough for one street (the author,
-- 01.01.2027: «Стартовый запас поселенцев»); the settlements of today get the same once. Apply after `trees_under_buildings`.

-- ---------- goods ----------
-- price: micros a tonne (assumed: sand and clay 0.3 of a coin, lime 2.5, burnt from 10 t of limestone with 2.25 t of wood for 6 t);
-- vol: millionths of m³ a tonne, by the masses of the almanac (sand 1700, clay 1800, lime 900 kg a cubic yin).
insert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores) values
  (13, 'sand', 300000, 1, 0, false, 588235, 1, '{yard,general}'),
  (14, 'lime', 2500000, 1, 0, false, 1111111, 1, '{yard,general}'),
  (15, 'clay', 300000, 1, 0, false, 555556, 1, '{yard,general}'),
-- assumed: a pane of glass 0.2 of a coin (0.75 kg), linseed oil 0.3 a litre, a table 3, a chair 1, a bed 4; roof tiles 0.3 and roofing
-- slate 0.5 a square yin (vol: 2 and 1 cm thick)
  (16, 'glass', 200000, 1, 0, false, 300, 1000, '{general}'),
  (17, 'linseed', 300000, 1, 0, false, 1000, 1, '{general}'),
  (18, 'tables', 3000000, 2, 0, false, 500000, 1000, '{general}'),
  (19, 'chairs', 1000000, 1, 0, false, 150000, 1000, '{general}'),
  (20, 'beds', 4000000, 2, 0, false, 1000000, 1000, '{general}'),
  (21, 'tiles', 300000, 1, 0, false, 20000, 1, '{yard,general}'),
  (22, 'slate', 500000, 1, 0, false, 10000, 1, '{yard,general}');

-- ---------- who works ----------
-- Four works are new: roofing, parquet, glazing and furnishing. Every lord can them as well as the others (50).
alter table economy.units alter column skills set default '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50,"felling":50,"roofing":50,"parquet":50,"glazing":50,"furnishing":50}';
update economy.units set skills = skills || '{"roofing":50,"parquet":50,"glazing":50,"furnishing":50}' where not skills ? 'glazing';

-- ---------- buildings ----------
-- The numbers ×N of the almanac, as in `construction`. A cubic yin is a m³; the square yins of cladding, roofing and parquet wood are
-- timber at 7 m³ for 125 (the assumption of `construction` for the cladding of a barn). Every kind of wood and stone of the almanac is
-- our timber and stone; birch and pine wood may be taken instead of timber. Lime or clay, as the almanac says; of two goods with
-- other numbers the one the game makes is taken: joinery wood for glazing (10 kg: 0.017 m³ at 600 kg), not lead; cladding wood for roofs,
-- not tiles (tiles only where the almanac names no wood). Optional goods are left out; wax, which is not in the game, is named (extra). The fifth
-- stage of the almanac names four or five works; it stands on the fourth. The distance from the centre (up to 8 or 5 yins) stays without effect (30.12.2026).
-- sort: right after the buildings of today, without gaps (economy.sync counts the types by it)
with -- python3 -I tools/enc50/catalog.py --sql street_ew=r735 street_enw=r736 street_esw=r737 street_wne=r738 street_wse=r739 street_nese=r740 street_nesw=r742 street_nwse=r743 street_nwsw=r745
r(k, jobs) as (values
  (1, '[{"job":"surveying","n":10,"need":{}},{"job":"masonry","n":5,"need":{"stone":8000,"sand":750,"lime":250},"alt":{"lime":["clay"]}},{"job":"carpentry","n":30,"need":{"timber":8000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":50,"need":{"timber":14000,"nails":50000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"joinery","n":20,"need":{"timber":2000,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (2, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}},{"job":"roofing","n":15,"need":{"timber":4200,"nails":15000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"parquet","n":20,"need":{"timber":2240},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":10,"need":{"timber":1000,"nails":3000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (3, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}},{"job":"roofing","n":15,"need":{"timber":4200,"nails":15000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"parquet","n":20,"need":{"timber":2240},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":10,"need":{"timber":1000,"nails":3000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":10,"need":{"glass":40000,"timber":17,"lime":4,"linseed":1000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":2,"need":{"beds":4000,"tables":1000,"chairs":4000}}]'),
  (4, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}},{"job":"roofing","n":15,"need":{"timber":4200,"nails":15000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"parquet","n":20,"need":{"timber":2240},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":10,"need":{"timber":1000,"nails":3000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":10,"need":{"glass":40000,"timber":17,"lime":4,"linseed":1000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"furnishing","n":3,"need":{"beds":6000,"tables":2000,"chairs":6000}}]'),
  (5, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}}]'),
  (6, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"carpentry","n":20,"need":{"timber":5000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"masonry","n":30,"need":{"stone":45000,"sand":4500,"lime":1500},"alt":{"lime":["clay"]}},{"job":"roofing","n":15,"need":{"tiles":75000,"nails":15000},"alt":{"tiles":["slate"]}}]')
),
v(code, n, base, store, housing, needs_road, k) as (values
  ('street_ew1', 0, null, 10, 20, false, 1), ('street_ew2', 1, 'street_ew1', 20, 45, false, 2), ('street_ew3', 2, 'street_ew2', 30, 65, false, 3),
  ('street_ew4', 3, 'street_ew3', 35, 85, false, 4), ('street_ew5', 4, 'street_ew4', 40, 105, false, 5), ('street_enw1', 5, null, 10, 20, false, 1),
  ('street_enw2', 6, 'street_enw1', 20, 45, false, 2), ('street_enw3', 7, 'street_enw2', 30, 65, false, 3), ('street_enw4', 8, 'street_enw3', 35, 85, false, 4),
  ('street_enw5', 9, 'street_enw4', 40, 105, false, 5), ('street_esw1', 10, null, 10, 20, true, 1), ('street_esw2', 11, 'street_esw1', 20, 45, false, 2),
  ('street_esw3', 12, 'street_esw2', 30, 65, false, 3), ('street_esw4', 13, 'street_esw3', 35, 85, false, 4), ('street_wne1', 14, null, 10, 20, false, 1),
  ('street_wne2', 15, 'street_wne1', 20, 45, false, 2), ('street_wne3', 16, 'street_wne2', 30, 65, false, 3), ('street_wne4', 17, 'street_wne3', 35, 85, false, 4),
  ('street_wne5', 18, 'street_wne4', 40, 105, false, 6), ('street_wse1', 19, null, 10, 20, false, 1), ('street_wse2', 20, 'street_wse1', 20, 45, false, 2),
  ('street_wse3', 21, 'street_wse2', 30, 65, false, 3), ('street_wse4', 22, 'street_wse3', 35, 85, false, 4), ('street_wse5', 23, 'street_wse4', 40, 105, false, 6),
  ('street_nese1', 24, null, 10, 20, false, 1), ('street_nese2', 25, 'street_nese1', 20, 45, false, 2), ('street_nese3', 26, 'street_nese2', 30, 65, false, 3),
  ('street_nese4', 27, 'street_nese3', 35, 85, false, 4), ('street_nese5', 28, 'street_nese4', 40, 105, false, 6), ('street_nesw1', 29, null, 10, 20, true, 1),
  ('street_nesw2', 30, 'street_nesw1', 20, 45, false, 2), ('street_nesw3', 31, 'street_nesw2', 30, 65, false, 3), ('street_nesw4', 32, 'street_nesw3', 35, 85, false, 4),
  ('street_nwse1', 33, null, 10, 20, false, 1), ('street_nwse2', 34, 'street_nwse1', 20, 45, false, 2), ('street_nwse3', 35, 'street_nwse2', 30, 65, false, 3),
  ('street_nwse4', 36, 'street_nwse3', 35, 85, false, 4), ('street_nwse5', 37, 'street_nwse4', 40, 105, false, 5), ('street_nwsw1', 38, null, 10, 20, false, 1),
  ('street_nwsw2', 39, 'street_nwsw1', 20, 45, false, 2), ('street_nwsw3', 40, 'street_nwsw2', 30, 65, false, 3), ('street_nwsw4', 41, 'street_nwsw3', 35, 85, false, 4),
  ('street_nwsw5', 42, 'street_nwsw4', 40, 105, false, 6)
)
insert into economy.building_types(code, sort, base, store, housing, kind, wears, terrain, road, needs_road, apart, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.base, v.store, v.housing, 'general', true,
    '{bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra,basalt,granite,guano,limestone,marble,sandstone,bank,coast}',
    true, v.needs_road, 0, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb from v join r using (k);
update economy.building_types b set -- for the pages opened before this change, as in `construction`
  timber = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 6), 0), stone = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 7), 0)
  where b.code like 'street%';

-- ---------- the first settlers ----------
-- As in `construction_works`; new: sand and lime for one street.
create or replace function public.economy_open(p_settlement bigint, p_land jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_people bigint;
begin
  if not exists (select 1 from public.settlements s where s.id = p_settlement) then perform economy.fail('gone'); end if;
  v_people := least(100, greatest(20, (coalesce((p_land->>'water')::bigint / 20 * 9000, 0) + coalesce((p_land->>'forest')::bigint / 40 * 8000, 0)
    + coalesce((p_land->>'rough')::bigint / 60 * 5000, 0) + coalesce((p_land->>'arable')::bigint / 40 * 12000, 0))::numeric * 7 / 10000));
  insert into economy.towns(settlement_id, day, land, cash, wealth, persons, purse, builders)
    values (p_settlement, economy.day_at(now()), p_land, 1500000000, 500000000, v_people * 1000, 60000000, 4) on conflict (settlement_id) do nothing;
  if not found then return; end if;
  insert into economy.ledger(settlement_id, reason, delta) values (p_settlement, 'grant', 1500000000);
  insert into economy.batches(settlement_id, storage_id, resource, qty, source) -- outside: there is no storage yet
    select p_settlement, economy.reserve_of(p_settlement), g.id, g.qty, 'grant' from (select r.id, case r.code when 'bread' then v_people * 15000
      when 'timber' then 400000 when 'stone' then 100000 when 'tools' then 10000 when 'nails' then 112000 when 'sand' then 750 when 'lime' then 250 else 0 end as qty from economy.resources r) g where g.qty > 0;
end $$;

-- The settlements of today: the same, once; they take up no space, as every gift of the first settlers.
insert into economy.batches(settlement_id, storage_id, resource, qty, source)
  select t.settlement_id, economy.reserve_of(t.settlement_id), r.id, case r.code when 'sand' then 750 else 250 end, 'grant'
    from economy.towns t cross join economy.resources r where r.code in ('sand', 'lime');

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'streets: %', v; end if;
end $$;
