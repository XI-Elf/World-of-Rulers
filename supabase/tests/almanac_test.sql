-- Checks for the migration `almanac_places`: where the almanac allows a building (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
\ir fixture_goods.inc.sql
-- a building that asks for a road: there is none in the game yet
insert into economy.building_types(code, sort, labour, upkeep, needs_road, road, terrain, jobs) select 'street', max(sort) + 1, 50, 0, true, true, '{plain}', '[{"job":"surveying","n":5}]' from economy.building_types;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000071', 'a1@test');
insert into public.characters(user_id, name, house, sex, look) values ('00000000-0000-0000-0000-000000000071', 'Ada', 'Reed', 'f', '2aa');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs) select id, id, 'Home', 100, 100, 1681, '[]' from public.characters where name = 'Ada';
insert into public.domain_cells(x, y, settlement_id) select gx, gy, (select id from public.settlements where name = 'Home') from generate_series(80, 120) gx, generate_series(80, 120) gy;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
create function pg_temp.id() returns bigint language sql as $$ select id from public.settlements where name = 'Home' $$;
create function pg_temp.fits(p_x int, p_y int) returns text language sql as $$ select coalesce(string_agg(v, ',' order by o), '') from jsonb_array_elements_text(public.economy_hex(p_x, p_y)->'fits') with ordinality f(v, o) where v not like 'street\_%' and v !~ '_s\d+$' and v !~ '^(square|market)\d' and v !~ '_sp$' $$; -- streets: streets_test.sql; the almanac: almanac_a_v_test.sql
create function pg_temp.why(p_x int, p_y int, p text) returns text language sql as $$ select public.economy_hex(p_x, p_y)->'why'->>p $$;
create function pg_temp.build(p text, p_x int, p_y int) returns text language plpgsql as $$
begin
  delete from private.rate_limits; update economy.units set energy = 120000, tools = '{300000}';
  insert into public.pawns(character_id, x, y) select id, p_x, p_y from public.characters where name = 'Ada' on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null;
  perform public.economy_do(pg_temp.id(), 'build', jsonb_build_object('type', p, 'x', p_x, 'y', p_y), gen_random_uuid()); return 'ok';
exception when others then return replace(sqlerrm, 'economy: ', '');
end $$;
create function pg_temp.hours(h int) returns void language plpgsql as $$
declare d interval := make_interval(hours => h);
begin update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; perform pg_temp.past(d); perform public.economy_settlement(pg_temp.id()); end $$;

do $$
declare j jsonb; v_cells jsonb;
begin
  perform public.economy_open(pg_temp.id(), '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}');
  perform public.economy_ground(pg_temp.id(), (select jsonb_agg(jsonb_build_array(y, 80, repeat(case when y = 120 then '7' else '1' end, 41))) from generate_series(80, 120) y));
  assert public.economy_hex(101, 100)->'terrain' = 'null' and pg_temp.fits(90, 90) = 'hut1,yard,barn1,square', 'the terrain is not known: as before';
  -- row 90: plain, marsh, basalt, basalt with iron, bank, dunes, clay
  select jsonb_agg(jsonb_build_array(y, 80, case when y = 90 then '01020304050607' || repeat('01', 34) else repeat(case when y = 120 then '00' else '01' end, 41) end)) into v_cells from generate_series(80, 120) y;
  for i in 1..2 loop perform public.economy_terrain(pg_temp.id(), '[[],["plain"],["marsh"],["basalt"],["basalt","iron"],["bank"],["dunes"],["clay"]]', v_cells); end loop;
  assert public.economy_hex(101, 100)->'terrain' = '["plain"]' and (select array_agg(array_to_string(terrain, '+') order by x) from economy.plots where y = 90 and x < 87) = '{plain,marsh,basalt,basalt+iron,bank,dunes,clay}', 'terrain';

  -- the terrain
  assert pg_temp.fits(80, 90) = 'hut1,yard,barn1,square' and pg_temp.fits(86, 90) = 'hut1,yard,barn1,square', 'plain and clay';
  assert pg_temp.fits(81, 90) = 'hut1,yard,square' and pg_temp.why(81, 90, 'barn1') = 'terrain', 'a barn does not stand in a marsh';
  assert pg_temp.fits(82, 90) = 'hut1,square' and pg_temp.fits(84, 90) = 'hut1,square', 'rocks and the bank: only a square; the almanac says nothing of huts';
  assert pg_temp.fits(83, 90) = 'hut1,yard,barn1,square', 'a deposit of iron is allowed';
  assert pg_temp.fits(85, 90) = 'hut1' and pg_temp.fits(90, 120) = '' and pg_temp.why(90, 120, 'hut1') = 'terrain', 'dunes, water';
  assert pg_temp.build('barn1', 81, 90) = 'bad_hex' and pg_temp.build('yard', 82, 90) = 'bad_hex', 'the server refuses it too';

  -- a market square: on the square of the centre or on another square, sixteen yin from the next market
  assert pg_temp.fits(100, 100) = 'market' and pg_temp.why(101, 100, 'market') = 'base' and pg_temp.why(101, 100, 'square') = 'near' and pg_temp.build('market', 104, 100) = 'bad_hex', 'a market needs a square';
  assert pg_temp.build('square', 110, 100) = 'ok' and pg_temp.why(110, 100, 'market') = 'base', 'not finished yet'; perform pg_temp.hours(8);
  assert pg_temp.why(111, 100, 'square') = 'near' and pg_temp.why(112, 100, 'square') is null and pg_temp.fits(110, 100) = 'market', 'two yin between squares';
  assert pg_temp.build('market', 100, 100) = 'ok'; perform pg_temp.hours(2);
  assert pg_temp.why(110, 100, 'market') = 'near' and pg_temp.build('market', 110, 100) = 'bad_hex', 'sixteen yin between markets';
  assert pg_temp.build('square', 116, 100) = 'ok'; perform pg_temp.hours(8);
  assert public.economy_settlement(pg_temp.id())->'spots'->'market' = '[116, 100]' and pg_temp.build('market', 116, 100) = 'ok'; perform pg_temp.hours(2);
  j := public.economy_settlement(pg_temp.id()); assert j->'works'->'market'->0 = '2' and j->'works'->'square'->0 = '1', 'a market in place of a square: ' || (j->>'works');

  -- a road beside it: a square, another street, on any of the six sides; not one that is still being built
  assert pg_temp.why(105, 105, 'street') = 'road' and pg_temp.why(101, 100, 'street') is null and pg_temp.why(99, 101, 'street') is null and pg_temp.why(101, 101, 'street') = 'road', 'beside the centre';
  assert pg_temp.build('street', 101, 100) = 'ok' and pg_temp.why(102, 100, 'street') = 'road'; perform pg_temp.hours(2);
  assert pg_temp.why(102, 100, 'street') is null and pg_temp.build('street', 105, 105) = 'bad_hex', 'beside a street';
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);
  raise notice 'almanac: ok';
end $$;
rollback;
