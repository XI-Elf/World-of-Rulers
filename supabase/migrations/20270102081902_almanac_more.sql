-- Buildings of the almanac in the game after the parts by the alphabet (the author, 02.01.2027: «Все, склад и две башни, и поля тоже выкладывай»;
-- docs/almanac-buildings.md): 2 buildings with all their stages, 0 goods the merchant sells, 0 works, and the specializations that stand on them.
-- Made by `python3 -I tools/enc50/buildings.py --write` from the encyclopedia (tools/enc50/source.md.gz), as the parts before it.
-- The warehouse: its stages are named in the almanac (small, medium, large), not «Вариант N». The wheat field: wheat spoils, and the seed
-- grain of the sowing goes into the work all the same (what spoils is only what lies free in the stores, not what a work holds).

-- ---------- seed that spoils ----------
create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := replace(pg_get_functiondef(f), E'\r\n', E'\n');
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'almanac_more: % differs at «%»', f, left(a, 60); end if;
  execute replace(d, a, b);
end $$;
select pg_temp.patch('economy.catalog_faults()', $a$join economy.resources r on r.code = q.key where r.spoil > 0$a$,
  $b$join economy.resources r on r.code = q.key where r.spoil > 0 and j->>'job' not in ('sowing', 'planting')$b$);

-- ---------- buildings ----------
with r(k, jobs) as (values
  (1, '[{"job":"sowing","n":5,"need":{"wheat":50000}}]'),
  (2, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":5,"need":{}},{"job":"masonry","n":60,"need":{"stone":90000,"sand":9000,"lime":3000},"alt":{"lime":["clay"]}},{"job":"carpentry","n":50,"need":{"timber":13000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":40,"need":{"tiles":200000,"nails":40000},"alt":{"tiles":["slate"]}},{"job":"parquet","n":30,"need":{"timber":3360},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"cladding","n":5,"need":{"timber":1400,"nails":5000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"joinery","n":30,"need":{"timber":3000,"nails":8000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":10,"need":{"glass":40000,"timber":17,"lime":4,"linseed":1000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"cabinetry","n":10,"need":{"timber":3000},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (3, '[{"job":"architecture","n":5,"need":{}},{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":10,"need":{}},{"job":"masonry","n":120,"need":{"stone":180000,"sand":18000,"lime":6000},"alt":{"lime":["clay"]}},{"job":"carpentry","n":100,"need":{"timber":25000},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"roofing","n":80,"need":{"tiles":400000,"nails":80000},"alt":{"tiles":["slate"]}},{"job":"parquet","n":60,"need":{"timber":6720},"alt":{"timber":["birch_timber","pine_timber"]},"extra":["wax"]},{"job":"joinery","n":60,"need":{"timber":6000,"nails":15000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"glazing","n":20,"need":{"glass":80000,"timber":33,"lime":8,"linseed":2000},"alt":{"timber":["birch_timber","pine_timber"]}},{"job":"cabinetry","n":10,"need":{"timber":3000},"alt":{"timber":["birch_timber","pine_timber"]}}]')
),
t(tk, terrain) as (values
  (1, $${bushland,chalk,clay,coal,copper,emeralds,gold,meadow,plain,sapphires,silt,silver,tundra,bank}$$::text[]),
  (2, $${bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,tin,tundra,bank,coast}$$::text[])
),
v(code, n, base, store, housing, needs_road, apart, kind, tk, k, carries) as (values
  ('wheat_field_s1', 0, 'field_s1', 0, 0, false, 0, null, 1, 1, false), ('warehouse_s1', 1, null, 500, 0, false, 0, 'general', 2, 2, false),
  ('warehouse_s2', 2, 'warehouse_s1', 1500, 0, false, 0, 'general', 2, 3, false), ('warehouse_s3', 3, 'warehouse_s2', 2500, 0, false, 0, 'general', 2, 3, false)
)
insert into economy.building_types(code, sort, base, store, housing, kind, wears, terrain, road, needs_road, apart, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.base, v.store, v.housing, v.kind, true,
    t.terrain, v.carries, v.needs_road, v.apart, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb from v join r using (k) join t using (tk);
update economy.building_types b set -- for the pages opened before this change, as in `construction`
  timber = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 6), 0), stone = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 7), 0)
  where b.code in ('wheat_field_s1', 'warehouse_s1', 'warehouse_s2', 'warehouse_s3');

-- ---------- specializations of the warehouse ----------
with r(k, jobs) as (values
  (1, '[{"job":"cabinetry","n":5,"need":{"timber":2000},"alt":{"timber":["birch_timber","pine_timber"]}}]')
),
t(tk, terrain) as (values
  (1, null::text[])
),
v(code, n, bases, tk, k) as (values
  ('provision_store_sp', 0, '{warehouse_s1,warehouse_s2,warehouse_s3}', 1, 1),
  ('materials_depot_sp', 1, '{warehouse_s1,warehouse_s2,warehouse_s3}', 1, 1),
  ('equipment_depot_sp', 2, '{warehouse_s1,warehouse_s2,warehouse_s3}', 1, 1),
  ('goods_warehouse_sp', 3, '{warehouse_s1,warehouse_s2,warehouse_s3}', 1, 1)
)
insert into economy.building_types(code, sort, bases, store, housing, wears, terrain, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.bases::text[], 0, 0, false, t.terrain, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb
    from v join r using (k) join t using (tk);

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'almanac_more: %', v; end if;
end $$;
