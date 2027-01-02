-- Stilts (the author, 02.01.2027: «надо создать здание Сваи которое будет позволять строить не сильно масштабные здания. Их можно строить из
-- дерева плотного. И из камня. И поверх свай уже можно будет строить домики или мастерские. Не сложные простые здания. И у таких будет
-- приписка дом на сваях, или мастерская на сваях»; docs/stilts.md). The almanac has no stilts: the numbers are real data, scaled as below.
-- Stilts stand where a hut or a workshop cannot: marsh, salt marsh, silt, bank, coast, dunes. On them stand a hut and a small workshop,
-- the same as those of the game (storage, housing, work), without the workshop's stone foundation: the stilts are the foundation.
-- Also on stilts (the author, 02.01.2027, of the list of simple buildings: «Ульи не подходят. Остальные ок»): a barn, a trapper's cabin, a hunter's
-- shelter and a school (its first stage) — all of wood, no stone, no bigger than a workshop.
-- Wooden stilts: 20 oak piles 30 cm thick (timber piles are 12–16 in, theconstructor.org), 4 m long (2.5 m driven), 2 m apart under a
-- 6 × 8 m house: 5.7 m³, with the frame on them 8 m³ of dense wood (oak, `timber`; birch and pine rot in wet ground, so no replacement).
-- Stone stilts: 20 pillars 0.4 × 0.4 × 2.5 m: 8 m³ of stone, with lime mortar as the almanac's masonry (8 stone : 0.75 sand : 0.25 lime),
-- and the frame of 2.3 m³ of wood. Work as the almanac counts it for the same amounts: carpentry ×30 for 8 m³ of wood (a fork, a rectory),
-- masonry ×5 for 8 m³ of stone (a rectory); driving or setting the piles — earthworks ×20 (our number).

with r(k, jobs) as (values
  (1, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":20,"need":{}},{"job":"carpentry","n":30,"need":{"timber":8000}}]'),
  (2, '[{"job":"surveying","n":5,"need":{}},{"job":"earthworks","n":20,"need":{}},{"job":"masonry","n":5,"need":{"stone":8000,"sand":750,"lime":250},"alt":{"lime":["clay"]}},{"job":"carpentry","n":10,"need":{"timber":2300},"alt":{"timber":["birch_timber","pine_timber"]}}]'),
  (3, (select jsonb_agg(j order by o)::text from economy.building_types b, jsonb_array_elements(b.jobs) with ordinality j(j, o) where b.code = 'hut1')),
  (4, (select jsonb_agg(j order by o)::text from economy.building_types b, jsonb_array_elements(b.jobs) with ordinality j(j, o) where b.code = 'workshop_s1' and j->>'job' <> 'masonry')),
  (5, (select jobs::text from economy.building_types where code = 'barn1')),
  (6, (select jobs::text from economy.building_types where code = 'trappers_cabin_s1')),
  (7, (select jobs::text from economy.building_types where code = 'hunter_shelter_s1')),
  (8, (select jobs::text from economy.building_types where code = 'school_s1'))
),
-- as: the building of the game whose storage and housing it has
v(code, n, base, k, was) as (values
  ('stilts_s1', 0, null, 1, null), ('stone_stilts_s1', 1, null, 2, null),
  ('stilt_hut_s1', 2, 'stilts_s1', 3, 'hut1'), ('stone_stilt_hut_s1', 3, 'stone_stilts_s1', 3, 'hut1'),
  ('stilt_workshop_s1', 4, 'stilts_s1', 4, 'workshop_s1'), ('stone_stilt_workshop_s1', 5, 'stone_stilts_s1', 4, 'workshop_s1'),
  ('stilt_barn_s1', 6, 'stilts_s1', 5, 'barn1'), ('stone_stilt_barn_s1', 7, 'stone_stilts_s1', 5, 'barn1'),
  ('stilt_trappers_cabin_s1', 8, 'stilts_s1', 6, 'trappers_cabin_s1'), ('stone_stilt_trappers_cabin_s1', 9, 'stone_stilts_s1', 6, 'trappers_cabin_s1'),
  ('stilt_hunter_shelter_s1', 10, 'stilts_s1', 7, 'hunter_shelter_s1'), ('stone_stilt_hunter_shelter_s1', 11, 'stone_stilts_s1', 7, 'hunter_shelter_s1'),
  ('stilt_school_s1', 12, 'stilts_s1', 8, 'school_s1'), ('stone_stilt_school_s1', 13, 'stone_stilts_s1', 8, 'school_s1')
)
insert into economy.building_types(code, sort, base, store, housing, kind, wears, terrain, road, needs_road, apart, labour, upkeep, jobs)
  select v.code, (select max(sort) from economy.building_types) + 1 + v.n, v.base, coalesce(w.store, 0), coalesce(w.housing, 0), w.kind, true,
    '{marsh,saltmarsh,silt,bank,coast,dunes}', false, false, 0, economy.minutes(r.jobs::jsonb), 0, r.jobs::jsonb
    from v join r using (k) left join economy.building_types w on w.code = v.was;
update economy.building_types b set -- for the pages opened before this change, as in `construction`
  timber = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 6), 0), stone = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 7), 0)
  where b.code ~ '^(stone_)?(stilts|stilt_(hut|workshop|barn|trappers_cabin|hunter_shelter|school))_s1$';
-- the crafts of a hut and of a workshop go on their stilt versions too
update economy.building_types set bases = bases || '{stilt_hut_s1,stone_stilt_hut_s1}' where bases is not null and 'hut1' = any(bases);
update economy.building_types set bases = bases || '{stilt_workshop_s1,stone_stilt_workshop_s1}' where bases is not null and 'workshop_s1' = any(bases);

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'stilts: %', v; end if;
end $$;
