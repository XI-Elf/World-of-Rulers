-- Stone by its kind (the author, 02.01.2027: «Какой камень. У нас нет такого ресурса. У нас гранит, базальт, известняк, песчаник, кирпичи,
-- мрамор»; docs/stones.md). The almanac names the stone of every masonry: «Кирпичи / Известняк / Гранит / Песчаник / Базальт / Мрамор 8 куб.
-- иней»; the parts before this one made it one good, stone. Now each is a good: the first of the almanac's line is what the work needs, the
-- others replace it in the same amount (alt), as lime and clay; where the line allows granite, granite is the first (the old stone is granite,
-- every building took it so far). Made by `python3 -I tools/enc50/stones.py --write`.
-- The old stone becomes granite (its id, price, stocks, the merchant's offers and the settlers' 100 m³): granite is taken by the most works
-- of the almanac, so nothing of a stock is lost. The new goods have the old stone's price, bulk and storage (an assumption, as before).

create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := replace(pg_get_functiondef(f), E'\r\n', E'\n');
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'stones: % differs at «%»', f, left(a, 60); end if;
  execute replace(d, a, b);
end $$;

update economy.resources set code = 'granite' where id = 7 and code = 'stone';
insert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores)
  select n.id, n.code, r.price, r.bulk, r.spoil, r.food, r.vol, r.step, r.stores from (values (96, 'bricks'), (97, 'limestone'), (98, 'sandstone'), (99, 'basalt'), (100, 'marble')) n(id, code), economy.resources r where r.id = 7;

-- the lists of replacements
create temp table a(k text, alts jsonb);
insert into a values
  ('a', '["bricks","limestone","sandstone","basalt","marble"]'::jsonb),
  ('b', '[]'::jsonb),
  ('c', '["limestone","sandstone","basalt","marble"]'::jsonb),
  ('d', '["marble","limestone","basalt","sandstone"]'::jsonb),
  ('e', '["marble"]'::jsonb),
  ('f', '["limestone","sandstone","basalt"]'::jsonb),
  ('g', '["granite","sandstone","basalt","marble"]'::jsonb);
-- code, the number of the work, a stone it needs (two in a few works: granite and marble), how much, its replacements
create temp table r(code text, i int, good text, qty bigint, k text);
insert into r values
('abbey_church_apse_s1', 3, 'granite', 600000, 'a'), ('abbey_church_apse_s2', 2, 'granite', 600000, 'a'), ('abbey_church_apse_s3', 2, 'granite', 150000, 'a'),
('abbey_church_s1', 3, 'granite', 600000, 'a'), ('abbey_church_s2', 2, 'granite', 600000, 'a'), ('abbey_church_s3', 2, 'granite', 300000, 'a'),
('archery_shop_sp', 0, 'bricks', 8000, 'b'), ('back_gardens_s1', 1, 'granite', 15000, 'a'), ('bakehouse_s1', 2, 'granite', 90000, 'a'),
('bakehouse_s2', 2, 'granite', 180000, 'a'), ('bakery_sp', 0, 'bricks', 8000, 'b'), ('ballroom_sp', 1, 'marble', 15000, 'b'),
('barracks_s1', 3, 'granite', 105000, 'a'), ('barracks_s2', 3, 'granite', 105000, 'a'), ('barracks_s3', 3, 'granite', 105000, 'a'),
('barracks_s4', 3, 'granite', 105000, 'a'), ('belfry_s1', 4, 'granite', 600000, 'a'), ('belfry_s2', 2, 'granite', 150000, 'a'),
('blast_furnace_building_s1', 1, 'granite', 8000, 'a'), ('blast_furnace_building_s2', 0, 'granite', 90000, 'a'), ('blast_furnace_building_s3', 2, 'granite', 180000, 'a'),
('blast_furnace_building_s4', 2, 'granite', 750000, 'a'), ('boiler_factory_sp', 0, 'bricks', 8000, 'b'), ('brewery_s1', 2, 'granite', 60000, 'a'),
('brewery_s2', 2, 'granite', 60000, 'a'), ('brickyard_s1', 1, 'granite', 20000, 'a'), ('brickyard_s2', 2, 'granite', 180000, 'a'),
('brickyard_s3', 0, 'granite', 90000, 'a'), ('brickyard_s4', 0, 'bricks', 225000, 'b'), ('bridge_s4', 2, 'granite', 600000, 'c'),
('cathedral_apse_s1', 3, 'granite', 850000, 'c'), ('cathedral_apse_s2', 2, 'granite', 700000, 'c'), ('cathedral_apse_s2', 3, 'granite', 35000, 'd'),
('cathedral_apse_s3', 2, 'granite', 350000, 'c'), ('cathedral_apse_s3', 5, 'granite', 25000, 'd'), ('cathedral_s1', 3, 'granite', 900000, 'c'),
('cathedral_s2', 2, 'granite', 750000, 'c'), ('cathedral_s2', 3, 'granite', 35000, 'd'), ('cathedral_s3', 2, 'granite', 600000, 'c'),
('cathedral_s3', 5, 'granite', 30000, 'd'), ('cathedral_s4', 2, 'granite', 300000, 'c'), ('cathedral_s4', 4, 'granite', 15000, 'd'),
('cathedral_transept_s1', 3, 'granite', 900000, 'c'), ('cathedral_transept_s2', 2, 'granite', 750000, 'c'), ('cathedral_transept_s2', 3, 'granite', 30000, 'd'),
('cathedral_transept_s3', 2, 'granite', 600000, 'c'), ('cathedral_transept_s3', 5, 'granite', 30000, 'd'), ('cathedral_transept_s5', 2, 'granite', 500000, 'c'),
('cathedral_transept_s5', 5, 'granite', 20000, 'd'), ('cemetery_s1', 1, 'granite', 30000, 'e'), ('cemetery_s2', 1, 'granite', 15000, 'e'),
('cemetery_s3', 1, 'granite', 15000, 'e'), ('chapel_s1', 2, 'granite', 300000, 'a'), ('chapel_s2', 2, 'granite', 450000, 'a'),
('chapel_s2', 4, 'granite', 10000, 'd'), ('chapel_s3', 2, 'granite', 450000, 'a'), ('chapel_s3', 4, 'granite', 15000, 'd'),
('cloister_s1', 3, 'granite', 525000, 'a'), ('commercial_headquarters_s1', 3, 'granite', 525000, 'a'), ('commercial_headquarters_s2', 2, 'granite', 450000, 'a'),
('confectionery_sp', 0, 'bricks', 8000, 'b'), ('cooper_factory_sp', 0, 'bricks', 8000, 'b'), ('crossing_s1', 1, 'granite', 8000, 'a'),
('crossing_s2', 3, 'granite', 45000, 'a'), ('crossing_s3', 3, 'granite', 45000, 'a'), ('crossing_s4', 3, 'granite', 45000, 'a'),
('cutlery_shop_sp', 0, 'bricks', 8000, 'b'), ('distillery_s1', 2, 'granite', 75000, 'a'), ('dock_s3', 1, 'granite', 300000, 'c'),
('east_arcades_s1', 3, 'granite', 68000, 'a'), ('east_arcades_s2', 3, 'granite', 68000, 'a'), ('east_arcades_s3', 3, 'granite', 68000, 'a'),
('east_arcades_s4', 3, 'granite', 68000, 'a'), ('east_fork_s1', 1, 'granite', 8000, 'a'), ('east_fork_s2', 3, 'granite', 45000, 'a'),
('east_fork_s3', 3, 'granite', 45000, 'a'), ('east_fork_s4', 3, 'granite', 45000, 'a'), ('east_fork_s5', 3, 'granite', 45000, 'a'),
('east_gate_s2', 3, 'granite', 1350000, 'a'), ('east_gate_s3', 3, 'granite', 1125000, 'a'), ('east_west_avenue_s1', 1, 'granite', 140000, 'c'),
('east_west_palace_entrance_s1', 4, 'granite', 600000, 'a'), ('east_west_palace_entrance_s2', 2, 'granite', 525000, 'a'), ('east_west_palace_entrance_s3', 2, 'granite', 225000, 'a'),
('east_west_palace_entrance_s3', 6, 'granite', 60000, 'd'), ('east_west_palace_entrance_s4', 2, 'granite', 525000, 'a'), ('east_west_palace_entrance_s4', 6, 'granite', 60000, 'd'),
('eight_sided_font_s1', 3, 'granite', 900000, 'f'), ('eight_sided_font_s2', 2, 'marble', 750000, 'b'), ('eight_sided_font_s2', 2, 'granite', 1200000, 'c'),
('engineering_workshop_sp', 0, 'bricks', 8000, 'b'), ('forge_s1', 2, 'granite', 113000, 'a'), ('forge_s2', 2, 'granite', 165000, 'a'),
('forge_s3', 2, 'granite', 165000, 'a'), ('fork_s1', 1, 'granite', 8000, 'a'), ('fork_s2', 3, 'granite', 45000, 'a'),
('fork_s3', 3, 'granite', 45000, 'a'), ('fork_s4', 3, 'granite', 45000, 'a'), ('fort_s1', 3, 'granite', 1800000, 'f'),
('fort_s2', 1, 'granite', 2400000, 'a'), ('fountain_s1', 0, 'granite', 30000, 'a'), ('fountain_s1', 2, 'granite', 10000, 'd'),
('garden_s3', 0, 'granite', 30000, 'a'), ('garden_s3', 2, 'granite', 10000, 'd'), ('gate_s2', 3, 'granite', 1350000, 'a'),
('gate_s3', 3, 'granite', 1125000, 'a'), ('glass_factory_s1', 2, 'granite', 75000, 'a'), ('goldsmith_shop_sp', 0, 'bricks', 8000, 'b'),
('great_hall_s1', 3, 'granite', 1050000, 'a'), ('great_hall_s2', 1, 'marble', 150000, 'b'), ('great_hall_s2', 1, 'granite', 600000, 'a'),
('great_hall_s2', 6, 'granite', 30000, 'd'), ('great_hall_s3', 1, 'marble', 150000, 'b'), ('great_hall_s3', 1, 'granite', 525000, 'a'),
('great_hall_s3', 7, 'granite', 35000, 'd'), ('great_lighthouse_s1', 3, 'granite', 3300000, 'c'), ('great_lighthouse_s2', 2, 'granite', 600000, 'c'),
('great_pyramid_s1', 2, 'granite', 32000000, 'c'), ('great_pyramid_s2', 1, 'limestone', 28000000, 'g'), ('great_pyramid_s2', 1, 'granite', 2250000, 'b'),
('great_pyramid_s3', 1, 'granite', 10000000, 'c'), ('great_square_s1', 1, 'marble', 38000, 'b'), ('guild_house_s1', 4, 'granite', 600000, 'a'),
('guild_house_s2', 3, 'granite', 525000, 'a'), ('guild_house_s2', 6, 'granite', 15000, 'd'), ('guild_house_s3', 1, 'granite', 150000, 'a'),
('guild_house_s3', 7, 'granite', 10000, 'd'), ('hall_of_prayer_for_good_harvests_s1', 3, 'marble', 300000, 'b'), ('hall_of_prayer_for_good_harvests_s1', 3, 'granite', 450000, 'f'),
('hall_of_prayer_for_good_harvests_s2', 2, 'marble', 90000, 'b'), ('inn_s1', 3, 'granite', 45000, 'a'), ('keep_s1', 2, 'granite', 525000, 'f'),
('keep_s2', 1, 'granite', 1125000, 'a'), ('keep_s3', 2, 'granite', 900000, 'a'), ('keep_s4', 2, 'granite', 900000, 'a'),
('lighthouse_s1', 1, 'granite', 450000, 'a'), ('lighthouse_s2', 2, 'granite', 750000, 'a'), ('lime_kiln_s1', 1, 'granite', 20000, 'a'),
('lime_kiln_s2', 0, 'granite', 75000, 'a'), ('lime_kiln_s3', 2, 'granite', 188000, 'a'), ('lime_kiln_s4', 2, 'granite', 750000, 'a'),
('magnanery_s1', 4, 'granite', 90000, 'a'), ('market2', 1, 'granite', 150000, 'c'), ('market3', 1, 'granite', 15000, 'a'),
('northeast_arcades_with_passage_s1', 3, 'granite', 68000, 'a'), ('northeast_arcades_with_passage_s2', 3, 'granite', 68000, 'a'), ('northeast_arcades_with_passage_s3', 3, 'granite', 68000, 'a'),
('northeast_arcades_with_passage_s4', 3, 'granite', 68000, 'a'), ('northeast_gate_s2', 3, 'granite', 1350000, 'a'), ('northeast_gate_s3', 3, 'granite', 1125000, 'a'),
('northwest_gate_s2', 3, 'granite', 1350000, 'a'), ('northwest_gate_s3', 3, 'granite', 1125000, 'a'), ('piggery_s1', 1, 'granite', 113000, 'a'),
('piggery_s2', 1, 'granite', 113000, 'a'), ('pillory_s1', 0, 'granite', 30000, 'a'), ('pond_2_s1', 2, 'granite', 225000, 'c'),
('pond_2_s2', 1, 'granite', 30000, 'a'), ('pond_2_s2', 3, 'granite', 10000, 'd'), ('pottery_sp', 0, 'bricks', 8000, 'b'),
('powder_house_s1', 2, 'granite', 450000, 'a'), ('rectory_s1', 3, 'granite', 525000, 'a'), ('rectory_s2', 2, 'granite', 600000, 'a'),
('rectory_s3', 1, 'granite', 113000, 'a'), ('red_keep_s1', 4, 'granite', 3600000, 'a'), ('red_keep_s2', 2, 'granite', 900000, 'a'),
('red_keep_s3', 2, 'granite', 1350000, 'a'), ('school_s2', 2, 'granite', 120000, 'a'), ('school_s3', 0, 'granite', 68000, 'a'),
('school_s4', 0, 'granite', 60000, 'a'), ('scriptorium_s1', 3, 'granite', 600000, 'a'), ('scriptorium_s2', 1, 'granite', 450000, 'a'),
('slaughterhouse_s1', 2, 'granite', 135000, 'a'), ('southeast_fork_s1', 1, 'granite', 8000, 'a'), ('southeast_fork_s2', 3, 'granite', 45000, 'a'),
('southeast_fork_s3', 3, 'granite', 45000, 'a'), ('southeast_fork_s4', 3, 'granite', 45000, 'a'), ('southeast_fork_s5', 3, 'granite', 45000, 'a'),
('southeast_gate_s2', 3, 'granite', 1350000, 'a'), ('southeast_gate_s3', 3, 'granite', 1125000, 'a'), ('southwest_arcades_with_passage_s1', 3, 'granite', 68000, 'a'),
('southwest_arcades_with_passage_s2', 3, 'granite', 68000, 'a'), ('southwest_arcades_with_passage_s3', 3, 'granite', 68000, 'a'), ('southwest_arcades_with_passage_s4', 3, 'granite', 68000, 'a'),
('southwest_fork_s1', 1, 'granite', 8000, 'a'), ('southwest_fork_s2', 3, 'granite', 45000, 'a'), ('southwest_fork_s3', 3, 'granite', 45000, 'a'),
('southwest_fork_s4', 3, 'granite', 45000, 'a'), ('southwest_gate_s2', 3, 'granite', 1350000, 'a'), ('southwest_gate_s3', 3, 'granite', 1125000, 'a'),
('square2', 2, 'granite', 150000, 'c'), ('stable_s1', 2, 'granite', 113000, 'a'), ('stable_s2', 2, 'granite', 113000, 'a'),
('statue_s1', 0, 'granite', 30000, 'a'), ('stilt_houses_s2', 1, 'granite', 45000, 'a'), ('stilt_houses_s3', 1, 'granite', 45000, 'a'),
('stilt_houses_s4', 1, 'granite', 45000, 'a'), ('stone_stilts_s1', 2, 'granite', 8000, 'c'), ('street_enw1', 1, 'granite', 8000, 'a'),
('street_enw2', 3, 'granite', 45000, 'a'), ('street_enw3', 3, 'granite', 45000, 'a'), ('street_enw4', 3, 'granite', 45000, 'a'),
('street_enw5', 3, 'granite', 45000, 'a'), ('street_esw1', 1, 'granite', 8000, 'a'), ('street_esw2', 3, 'granite', 45000, 'a'),
('street_esw3', 3, 'granite', 45000, 'a'), ('street_esw4', 3, 'granite', 45000, 'a'), ('street_ew1', 1, 'granite', 8000, 'a'),
('street_ew2', 3, 'granite', 45000, 'a'), ('street_ew3', 3, 'granite', 45000, 'a'), ('street_ew4', 3, 'granite', 45000, 'a'),
('street_ew5', 3, 'granite', 45000, 'a'), ('street_nese1', 1, 'granite', 8000, 'a'), ('street_nese2', 3, 'granite', 45000, 'a'),
('street_nese3', 3, 'granite', 45000, 'a'), ('street_nese4', 3, 'granite', 45000, 'a'), ('street_nese5', 3, 'granite', 45000, 'a'),
('street_nesw1', 1, 'granite', 8000, 'a'), ('street_nesw2', 3, 'granite', 45000, 'a'), ('street_nesw3', 3, 'granite', 45000, 'a'),
('street_nesw4', 3, 'granite', 45000, 'a'), ('street_nwse1', 1, 'granite', 8000, 'a'), ('street_nwse2', 3, 'granite', 45000, 'a'),
('street_nwse3', 3, 'granite', 45000, 'a'), ('street_nwse4', 3, 'granite', 45000, 'a'), ('street_nwse5', 3, 'granite', 45000, 'a'),
('street_nwsw1', 1, 'granite', 8000, 'a'), ('street_nwsw2', 3, 'granite', 45000, 'a'), ('street_nwsw3', 3, 'granite', 45000, 'a'),
('street_nwsw4', 3, 'granite', 45000, 'a'), ('street_nwsw5', 3, 'granite', 45000, 'a'), ('street_wne1', 1, 'granite', 8000, 'a'),
('street_wne2', 3, 'granite', 45000, 'a'), ('street_wne3', 3, 'granite', 45000, 'a'), ('street_wne4', 3, 'granite', 45000, 'a'),
('street_wne5', 3, 'granite', 45000, 'a'), ('street_wse1', 1, 'granite', 8000, 'a'), ('street_wse2', 3, 'granite', 45000, 'a'),
('street_wse3', 3, 'granite', 45000, 'a'), ('street_wse4', 3, 'granite', 45000, 'a'), ('street_wse5', 3, 'granite', 45000, 'a'),
('tar_kiln_s1', 1, 'granite', 20000, 'a'), ('tar_kiln_s2', 0, 'granite', 75000, 'a'), ('temple_s1', 2, 'granite', 180000, 'a'),
('temple_s2', 3, 'granite', 525000, 'c'), ('temple_s3', 3, 'granite', 1200000, 'c'), ('theatre_s2', 3, 'granite', 113000, 'a'),
('tidewarden_tower_s1', 4, 'granite', 1200000, 'c'), ('tidewarden_tower_s2', 2, 'granite', 900000, 'c'), ('tidewarden_tower_s2', 6, 'marble', 50000, 'b'),
('tower_s2', 3, 'granite', 900000, 'a'), ('tower_s4', 2, 'granite', 750000, 'a'), ('union_headquarters_s1', 3, 'granite', 525000, 'a'),
('union_headquarters_s2', 2, 'granite', 300000, 'a'), ('villa_la_rotonda_s1', 3, 'granite', 900000, 'f'), ('villa_la_rotonda_s2', 2, 'granite', 1260000, 'a'),
('villa_la_rotonda_s2', 6, 'marble', 40000, 'b'), ('warehouse_s1', 2, 'granite', 90000, 'a'), ('warehouse_s2', 3, 'granite', 180000, 'a'),
('warehouse_s3', 3, 'granite', 180000, 'a'), ('watermill_s1', 3, 'granite', 90000, 'a'), ('west_arcades_with_passage_s1', 3, 'granite', 68000, 'a'),
('west_arcades_with_passage_s2', 3, 'granite', 68000, 'a'), ('west_arcades_with_passage_s3', 3, 'granite', 68000, 'a'), ('west_arcades_with_passage_s4', 3, 'granite', 68000, 'a'),
('west_gate_s2', 3, 'granite', 1350000, 'a'), ('west_gate_s3', 3, 'granite', 1125000, 'a'), ('wheelwright_shop_sp', 0, 'bricks', 8000, 'b'),
('windmill_s1', 2, 'granite', 180000, 'a'), ('winery_s1', 2, 'granite', 60000, 'a'), ('winery_s2', 2, 'granite', 210000, 'a'),
('wing_s1', 4, 'granite', 525000, 'a'), ('wing_s2', 2, 'granite', 450000, 'a'), ('wing_s3', 2, 'granite', 375000, 'a'),
('wing_s3', 9, 'granite', 30000, 'd'), ('wing_s4', 2, 'granite', 375000, 'a'), ('wing_s4', 9, 'granite', 30000, 'd'),
('workshop_s1', 2, 'granite', 15000, 'a'), ('workshop_s2', 2, 'granite', 113000, 'a'), ('workshop_s3', 2, 'granite', 113000, 'a');
create temp table s as select r.code, r.i, jsonb_object_agg(r.good, r.qty) need, jsonb_object_agg(r.good, a.alts) filter (where a.alts <> '[]') alts
  from r join a using (k) group by r.code, r.i;
do $$ declare v text; begin -- the almanac's stones add up to the stone of the work, and every work with stone is here
  select string_agg(b.code || ' ' || (o - 1), ', ') into v from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) with ordinality e(j, o)
    left join s on s.code = b.code and s.i = o - 1
    where j->'need' ? 'stone' and (s.code is null or (select sum(value::bigint) from jsonb_each_text(s.need)) <> (j->'need'->>'stone')::bigint);
  if v is not null then raise exception 'stones: the stone differs: %', v; end if;
end $$;
with w as (
  select b.code, jsonb_agg(case when s.code is null then j else
      jsonb_set(j, '{need}', (j->'need') - 'stone' || s.need)
      || case when s.alts is not null then jsonb_build_object('alt', coalesce(j->'alt', '{}') || s.alts) else '{}' end
    end order by o) jobs
  from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) with ordinality e(j, o) left join s on s.code = b.code and s.i = o - 1
  where b.code in (select code from s) group by b.code
)
update economy.building_types b set jobs = w.jobs from w where w.code = b.code;
update economy.building_types b set -- for the pages opened before this change: stone of any kind
  stone = coalesce((select sum(d.qty) from economy.needs(b.jobs) d where d.resource in (7, 96, 97, 98, 99, 100)), 0)
  where b.code in (select code from s);

-- the settlers' 100 m³ of stone are granite
select pg_temp.patch('economy_open(bigint,jsonb)', $a$when 'stone' then 100000$a$, $b$when 'granite' then 100000$b$);

do $$ declare v text; begin
  if exists (select 1 from economy.building_types b, jsonb_array_elements(b.jobs) j where j->'need' ? 'stone') then raise exception 'stones: stone is left'; end if;
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'stones: %', v; end if;
end $$;
-- the temporary tables s, r, a go with the session
