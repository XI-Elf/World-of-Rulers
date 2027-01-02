-- Checks for the migration `stilts`: wooden and stone stilts where a hut or a workshop cannot stand, a hut and a workshop on them, the crafts
-- of a workshop on a workshop on stilts (docs/stilts.md; test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
\ir fixture_goods.inc.sql
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000092', 'a1@test');
insert into public.characters(user_id, name, house, sex, look) values ('00000000-0000-0000-0000-000000000092', 'Ada', 'Reed', 'f', '2aa');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs) select id, id, 'Home', 100, 100, 1681, '[]' from public.characters where name = 'Ada';
insert into public.domain_cells(x, y, settlement_id) select gx, gy, (select id from public.settlements where name = 'Home') from generate_series(80, 120) gx, generate_series(80, 120) gy;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000092', true);
create function pg_temp.id() returns bigint language sql as $$ select id from public.settlements where name = 'Home' $$;
create function pg_temp.why(p_x int, p_y int, p text) returns text language sql as $$ select public.economy_hex(p_x, p_y)->'why'->>p $$;
create function pg_temp.fits(p_x int, p_y int, p text) returns boolean language sql as $$ select public.economy_hex(p_x, p_y)->'fits' ? p $$;
create function pg_temp.qty(p text) returns numeric language sql as $$ select coalesce((select s.qty from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = pg_temp.id() and r.code = p), 0) / 1000.0 $$;
create function pg_temp.build(p text, p_x int, p_y int, p_swap jsonb default null) returns text language plpgsql as $$
begin
  delete from private.rate_limits; update economy.units set energy = 120000, tools = '{300000}';
  insert into public.pawns(character_id, x, y) select id, p_x, p_y from public.characters where name = 'Ada' on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null;
  perform public.economy_do(pg_temp.id(), 'build', jsonb_strip_nulls(jsonb_build_object('type', p, 'x', p_x, 'y', p_y, 'swap', p_swap)), gen_random_uuid()); return 'ok';
exception when others then return replace(sqlerrm, 'economy: ', '');
end $$;
create function pg_temp.raze(p_x int, p_y int) returns text language plpgsql as $$
begin
  delete from private.rate_limits;
  insert into public.pawns(character_id, x, y) select id, p_x, p_y from public.characters where name = 'Ada' on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null;
  perform public.economy_do(pg_temp.id(), 'raze', jsonb_build_object('x', p_x, 'y', p_y), gen_random_uuid()); return 'ok';
exception when others then return replace(sqlerrm, 'economy: ', '');
end $$;
create function pg_temp.hours(h int) returns void language plpgsql as $$
declare d interval := make_interval(hours => h);
begin update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; perform pg_temp.past(d); perform public.economy_settlement(pg_temp.id()); end $$;

do $$
declare j jsonb; v_cells jsonb;
begin
  assert not exists (select 1 from economy.catalog_faults()) and not exists (select 1 from economy.audit()), 'the catalogue';
  assert (select count(*) from economy.building_types where code ~ '^(stone_)?(stilts|stilt_(hut|workshop|barn|trappers_cabin|hunter_shelter|school))_s1$') = 14, 'two stilts; a hut, a workshop, a barn, a trapper''s cabin, a hunter''s shelter and a school on each';
  assert (select store = 150 and kind = 'barn' and base = 'stone_stilts_s1' from economy.building_types where code = 'stone_stilt_barn_s1') and (select housing = 5 from economy.building_types where code = 'stilt_trappers_cabin_s1'), 'as the buildings without stilts';
  assert (select base from economy.building_types where code = 'stone_stilt_workshop_s1') = 'stone_stilts_s1' and (select base from economy.building_types where code = 'stilt_hut_s1') = 'stilts_s1', 'on the stilts';
  assert (select jobs->2 = '{"n":30,"job":"carpentry","need":{"timber":8000}}' from economy.building_types where code = 'stilts_s1'), 'oak only: no replacement by birch or pine';
  assert not exists (select 1 from economy.building_types b, jsonb_array_elements(b.jobs) w where b.code = 'stilt_workshop_s1' and w->>'job' = 'masonry'), 'the stilts are the foundation';
  assert (select 'stilt_workshop_s1' = any(bases) from economy.building_types where code = 'pottery_sp') and (select 'stone_stilt_hut_s1' = any(bases) from economy.building_types where code = 'pottery_sp'), 'the crafts of a hut and a workshop';
  perform public.economy_open(pg_temp.id(), '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}');
  perform public.economy_ground(pg_temp.id(), (select jsonb_agg(jsonb_build_array(y, 80, repeat('1', 41))) from generate_series(80, 120) y));
  -- row 105: marsh from x 80 on; the rest a plain
  select jsonb_agg(jsonb_build_array(y, 80, case when y = 105 then repeat('02', 41) else repeat('01', 41) end)) into v_cells from generate_series(80, 120) y;
  for i in 1..2 loop perform public.economy_terrain(pg_temp.id(), '[[],["plain"],["marsh"]]', v_cells); end loop;
  assert pg_temp.fits(105, 105, 'stilts_s1') and pg_temp.why(105, 104, 'stilts_s1') = 'terrain', 'stilts on the marsh, not on the plain';
  assert pg_temp.why(105, 105, 'stilt_hut_s1') = 'base', 'a hut on stilts only on stilts';
  -- the almanac's stilt houses: on stilts only, wooden or stone, the piles are the stilts (migration stilt_homes)
  assert pg_temp.why(105, 105, 'stilt_houses_s1') = 'base' and pg_temp.why(105, 105, 'stone_stilt_houses_s1') = 'base', 'stilt houses only on stilts';
  assert (select base = 'stilts_s1' and (jobs->0->'need'->>'timber')::int = 8000 from economy.building_types where code = 'stilt_houses_s1')
    and (select base = 'stone_stilts_s1' and housing = 20 from economy.building_types where code = 'stone_stilt_houses_s1')
    and (select base = 'stone_stilt_houses_s4' and housing = 105 from economy.building_types where code = 'stone_stilt_houses_s5'), 'five stages on either stilts';
  update economy.building_types set jobs = '[{"job":"surveying","n":1,"need":{}}]' where code in ('stilts_s1', 'stilt_workshop_s1', 'pottery_sp');
  perform pg_temp.hire(); assert pg_temp.build('stilts_s1', 105, 105) = 'ok', 'stilts'; perform pg_temp.hours(2);
  assert pg_temp.why(105, 105, 'stilt_workshop_s1') is null and pg_temp.why(105, 105, 'stone_stilt_hut_s1') = 'base', 'on wooden stilts a workshop on wooden stilts';
  assert pg_temp.why(105, 105, 'stilt_houses_s1') is null and pg_temp.why(105, 105, 'stone_stilt_houses_s1') = 'base', 'and the stilt houses';
  assert pg_temp.build('stilt_workshop_s1', 105, 105) = 'ok', 'a workshop on stilts'; perform pg_temp.hours(2);
  assert (select type = 'stilt_workshop_s1' and site_id is null from economy.places where x = 105 and y = 105), 'it stands';
  j := public.economy_settlement(pg_temp.id()); assert j->'works'->'stilt_workshop_s1'->>0 = '1' and coalesce(j->'works'->'stilts_s1'->>0, '0') = '0', 'the workshop instead of the stilts: ' || (j->>'works');
  assert pg_temp.build('pottery_sp', 105, 105) = 'ok', 'a pottery in the workshop on stilts'; perform pg_temp.hours(2);
  assert (select spec = 'pottery_sp' from economy.places where x = 105 and y = 105), 'the craft';
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);
  raise notice 'stilts: ok';
end $$;
rollback;
