-- «Дома на сваях» of the almanac stand on stilts (the author, 02.01.2027: «Є палі але неможливо построїти … будинок на палях»; «Ну не
-- логично»: what is «on stilts» stands on stilts; docs/stilts.md). In the almanac they stand on a free plot of water or shore and drive their
-- own piles: the first carpentry takes 23 m³ of alder, teak or acacia for them and 8 m³ of timber for the house. Now they stand on wooden or
-- stone stilts, which are the piles, so that carpentry takes only the 8 m³; all else is the almanac's (stages, storage, housing, works).
-- On stone stilts the same five stages have their own codes (stone_stilt_houses_s1…s5), as the hut and the workshop on stilts.
-- Stilts stand where the stilt houses stood too: river, pond, sea (pile dwellings).

update economy.building_types set terrain = terrain || '{river,pond,sea}' where code in ('stilts_s1', 'stone_stilts_s1');
update economy.building_types b set base = 'stilts_s1', terrain = s.terrain,
    jobs = (select jsonb_agg(case when o = 1 then jsonb_set(j, '{need,timber}', '8000') else j end order by o) from jsonb_array_elements(b.jobs) with ordinality e(j, o))
  from economy.building_types s where b.code = 'stilt_houses_s1' and s.code = 'stilts_s1';
update economy.building_types set labour = economy.minutes(jobs), timber = coalesce((select d.qty from economy.needs(jobs) d where d.resource = 6), 0)
  where code = 'stilt_houses_s1';

insert into economy.building_types(code, sort, base, store, housing, kind, wears, terrain, road, needs_road, apart, labour, upkeep, jobs, timber, stone)
  select 'stone_' || b.code, (select max(sort) from economy.building_types) + n.n, case when n.n = 1 then 'stone_stilts_s1' else 'stone_' || b.base end,
    b.store, b.housing, b.kind, b.wears, b.terrain, b.road, b.needs_road, b.apart, b.labour, b.upkeep, b.jobs, b.timber, b.stone
  from generate_series(1, 5) n(n) join economy.building_types b on b.code = 'stilt_houses_s' || n.n;
update economy.building_types set bases = bases || array(select 'stone_stilt_houses_s' || n from generate_series(1, 5) n)
  where bases is not null and 'stilt_houses_s1' = any(bases);

do $$ declare v text; begin
  if (select (jobs->0->'need'->>'timber')::int from economy.building_types where code = 'stone_stilt_houses_s1') <> 8000
    or (select base from economy.building_types where code = 'stone_stilt_houses_s5') <> 'stone_stilt_houses_s4' then raise exception 'stilt_homes: wrong stages'; end if;
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'stilt_homes: %', v; end if;
end $$;
