-- Checks for the migrations `almanac_a_v` … `almanac_t_ya`: the buildings of the almanac from А to Я, all their stages, the goods of
-- the merchant and the new works; the conditions on the hexes (docs/almanac-buildings.md; test database with the auth stub, see README «Аккаунты»).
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
declare j jsonb; v_err text; v_cells jsonb;
begin
  -- the catalogue
  assert (select count(*) from economy.building_types where code ~ '_s\d+$' or code ~ '^(square|market)\d') = 295 and not exists (select 1 from economy.catalog_faults()), '132 buildings and 276 stages, 14 of the stilts and 5 stages of the stilt houses on stone stilts';
  assert not exists (select 1 from economy.building_types b where b.base is not null and not exists (select 1 from economy.building_types p where p.code = b.base)), 'every base is a building of the game';
  assert (select bool_and(road) from economy.building_types where code in ('square2', 'market2', 'market3', 'great_square_s1', 'crossing_s1', 'bridge_s1')), 'squares, crossings and bridges are a road';
  assert (select array_agg(sort::int order by sort) from economy.building_types) = (select array_agg(g) from generate_series(1, (select count(*)::int from economy.building_types)) g), 'sorts without gaps';
  assert (select count(*) from economy.resources) = 100 and (select max(id) from economy.resources) = 100, 'the new goods, ids without gaps (and five stones, migration stones)';
  assert (select jobs->0 = '{"n":25,"job":"surveying","need":{}}' and jobs->6->'need' = '{"ropes":1000,"arrows":100000,"buckets":10000,"pavises":10000}' and labour = 10110 from economy.building_types where code = 'gate_s1'),
    'the gate of the almanac: 25 surveying, then the furnishing of 1 rope, 100 arrows, 10 buckets, 10 pavises';
  assert (select base from economy.building_types where code = 'tower_s4') = 'tower_s1' and (select base from economy.building_types where code = 'tower_s3') = 'tower_s2', 'a stage on the stage that the almanac names';
  assert (select base = 'hut1' and kind = 'pantry' and housing = 55 from economy.building_types where code = 'east_arcades_s1'), 'the arcades stand on a hut';
  assert (select terrain = '{diamonds}' and apart = 8 from economy.building_types where code = 'diamond_mine_s1'), 'a diamond mine only on diamonds, eight yin from another';
  assert (select 'river' = any(terrain) and not 'plain' = any(terrain) from economy.building_types where code = 'boom_s1'), 'a boom on water';
  assert (select bool_and(road) from economy.building_types where code ~ '^(gate|east_gate|east_fork|east_west_avenue|east_west_palace_entrance)_s') and not (select road from economy.building_types where code = 'arena_s1'), 'forks, gates and the avenue are a road';
  assert (select bool_and(needs_road) from economy.building_types where code in ('gate_s1', 'east_gate_s1', 'east_arcades_s1', 'mine_s1', 'cathedral_s1')) and (select count(*) from economy.building_types where needs_road and code ~ '_s([2-9]|\d\d)$') = 0
    and not (select needs_road from economy.building_types where code = 'arena_s1'), 'a road beside, as the almanac says, for the first stage only';
  assert (select jobs->0->'need' = '{"fat":1,"nails":1000,"chains":2000,"mechanisms":1000}' from economy.building_types where code = 'boom_s1'), 'screws are nails';
  assert (select skills->>'architecture' = '50' and skills->>'engineering' = '50' from economy.units limit 1) is not false, 'every lord can the new works';
  -- more than 80 of a work asks for a specialist, as the rule of 01.01.2027 says (docs/building-works.md); the arena does not
  assert (select bool_and((v->>'min')::int <= 50) from economy.building_types b, jsonb_array_elements(economy.recipe(b.jobs)) v where b.code = 'arena_s1')
    and (select bool_or((v->>'min')::int > 50) from economy.building_types b, jsonb_array_elements(economy.recipe(b.jobs)) v where b.code = 'abbey_church_s1'), 'a church needs a mason';

  -- the first settlers; where
  perform public.economy_open(pg_temp.id(), '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}');
  perform public.economy_ground(pg_temp.id(), (select jsonb_agg(jsonb_build_array(y, 80, repeat('1', 41))) from generate_series(80, 120) y));
  -- row 90: diamonds at 80, the rest a plain
  select jsonb_agg(jsonb_build_array(y, 80, case when y = 90 then '02' || repeat('01', 40) else repeat('01', 41) end)) into v_cells from generate_series(80, 120) y;
  for i in 1..2 loop perform public.economy_terrain(pg_temp.id(), '[[],["plain"],["diamonds"]]', v_cells); end loop;
  assert pg_temp.fits(80, 90, 'diamond_mine_s1') and pg_temp.why(81, 90, 'diamond_mine_s1') = 'terrain', 'a mine on diamonds only';
  assert pg_temp.fits(105, 105, 'arena_s1') and pg_temp.why(105, 105, 'diamond_mine_s1') = 'terrain' and pg_temp.why(105, 105, 'gate_s1') = 'road', 'the terrain and the road';
  assert pg_temp.why(101, 100, 'gate_s1') is null and pg_temp.why(101, 100, 'tower_s2') = 'base', 'beside the centre; a stage only on the one before';

  -- an arena with the goods of the settlers; a gate is a road for the next one
  perform pg_temp.hire(); assert pg_temp.build('arena_s1', 105, 105) = 'ok', 'an arena';
  perform pg_temp.hours(48);
  assert (select site_id is null from economy.places where x = 105 and y = 105), 'built';
  j := public.economy_settlement(pg_temp.id()); assert j->'works'->'arena_s1'->>0 = '1', 'the arena stands: ' || (j->>'works');

  -- hexes: a road is one of the six hexes around; a fork beside the centre is a road for a gate beside it, not two hexes away
  update economy.building_types set jobs = '[{"job":"surveying","n":1,"need":{}}]' where code in ('east_fork_s1', 'gate_s1');
  assert pg_temp.why(102, 100, 'gate_s1') = 'road' and pg_temp.build('east_fork_s1', 101, 100) = 'ok', 'a fork beside the centre'; perform pg_temp.hours(2);
  assert pg_temp.why(102, 100, 'gate_s1') is null and pg_temp.why(103, 100, 'gate_s1') = 'road', 'the fork is a road for its neighbours';
  assert (select count(*) from (values (102, 100), (101, 101), (100, 101)) v(x, y) where pg_temp.why(v.x, v.y, 'gate_s1') is null) >= 2, 'more than one of the six';
  -- the market keeps its merchant when it grows: a paved market is a market
  insert into economy.works(settlement_id, type, count) values (pg_temp.id(), 'market2', 1);
  assert economy.has_market(pg_temp.id()), 'a market of the second stage is a market'; delete from economy.works where type = 'market2';

  -- a specialization: the hut stays a hut (its housing), takes the craft, and goes with it
  assert (select count(*) from economy.building_types where bases is not null) = 36 and (select 'hut1' = any(bases) and 'workshop_s2' = any(bases) from economy.building_types where code = 'pottery_sp'), 'crafts on the buildings the almanac names';
  update economy.building_types set jobs = '[{"job":"surveying","n":1,"need":{}}]' where code in ('hut1', 'pottery_sp');
  assert pg_temp.why(106, 106, 'pottery_sp') = 'base' and pg_temp.build('hut1', 106, 106) = 'ok'; perform pg_temp.hours(2);
  j := public.economy_settlement(pg_temp.id()); v_err := j->>'housing';
  assert pg_temp.why(106, 106, 'pottery_sp') is null and pg_temp.why(106, 106, 'hut2') is null and pg_temp.build('pottery_sp', 106, 106) = 'ok', 'a pottery in the hut'; perform pg_temp.hours(2);
  assert (select type = 'hut1' and spec = 'pottery_sp' and site_id is null from economy.places where x = 106 and y = 106), 'the hut with its craft';
  j := public.economy_settlement(pg_temp.id()); assert j->>'housing' = v_err and j->'works'->'pottery_sp'->>0 = '1' and j->'works'->'hut1'->>0 = '1', 'the hut houses as before: ' || (j->>'works');
  assert j->'places' @> '[[106, 106, "hut1", null, "pottery_sp"]]' and pg_temp.why(106, 106, 'pottery_sp') = 'base', 'one craft a building';
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);
  assert pg_temp.raze(106, 106) = 'ok' and not (public.economy_settlement(pg_temp.id())->'works' ? 'pottery_sp'), 'razed with its hut';
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);

  -- the warehouse (02.01.2027): small, medium, large, each on the one before; its four crafts stand on it
  assert (select array_agg(base order by sort) = '{NULL,warehouse_s1,warehouse_s2}' and array_agg(store order by sort) = '{500,1500,2500}' and bool_and(kind = 'general')
    from economy.building_types where code ~ '^warehouse_s\d$'), 'the stages of the warehouse';
  assert (select count(*) from economy.building_types where bases = '{warehouse_s1,warehouse_s2,warehouse_s3}') = 4, 'the depots on the warehouse';
  -- the wheat field: sowing takes the seed grain, though wheat spoils; spoiling is still a fault in other works
  assert (select jobs = '[{"job":"sowing","n":5,"need":{"wheat":50000}}]' and base = 'field_s1' from economy.building_types where code = 'wheat_field_s1'), 'a wheat field of the almanac';
  update economy.building_types set jobs = '[{"job":"surveying","n":1,"need":{}}]' where code = 'field_s1';
  assert pg_temp.build('field_s1', 107, 107) = 'ok'; perform pg_temp.hours(2);
  update economy.stocks set qty = qty + 200000 where settlement_id = pg_temp.id() and resource = 1; -- 200 kg of wheat in the barns
  v_err := pg_temp.qty('wheat')::text;
  assert pg_temp.qty('wheat') >= 50 and pg_temp.build('wheat_field_s1', 107, 107) = 'ok', 'sown: ' || v_err; perform pg_temp.hours(24);
  assert (select type = 'wheat_field_s1' and site_id is null from economy.places where x = 107 and y = 107), 'the wheat field grows';
  assert pg_temp.qty('wheat') <= v_err::numeric - 50, 'the seed went into the field: ' || v_err || ' -> ' || pg_temp.qty('wheat');
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);
  -- the six fields without a recipe in the almanac: the encyclopedia's work, the real seed; hemp seeds spoil too
  assert (select count(*) from economy.building_types where code in ('oat_field_s1', 'barley_field_s1', 'clover_field_s1', 'hemp_field_s1', 'rice_field_s1', 'cassava_field_s1') and base = 'field_s1') = 6, 'six fields on a ploughed field';
  assert (select jobs = '[{"job":"planting","n":20,"need":{"rice":45000,"water":200000}}]' from economy.building_types where code = 'rice_field_s1'), 'rice is planted, with water';
  update economy.building_types set jobs = '[{"job":"surveying","n":1,"need":{}}]' where code = 'field_s1';
  assert pg_temp.build('field_s1', 108, 108) = 'ok'; perform pg_temp.hours(2);
  update economy.stocks set qty = qty + 60000 where settlement_id = pg_temp.id() and resource = (select id from economy.resources where code = 'hemp_seeds');
  assert pg_temp.build('hemp_field_s1', 108, 108) = 'ok', 'hemp sown'; perform pg_temp.hours(24);
  assert (select type = 'hemp_field_s1' and site_id is null from economy.places where x = 108 and y = 108), 'the hemp field grows';
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);
  update economy.building_types set jobs = '[{"job":"masonry","n":1,"need":{"wheat":1000}}]' where code = 'field_s1';
  assert exists (select 1 from economy.catalog_faults() f where f like 'field_s1: a material that spoils%'), 'masonry with wheat is still a fault';
  raise notice 'almanac_a_v: ok';
end $$;
rollback;
