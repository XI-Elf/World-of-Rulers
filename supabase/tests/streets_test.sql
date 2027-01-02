-- Checks for the migration `streets`: nine streets of the almanac, stages «Street» and «House», without glass and furniture; sand, lime and
-- clay; the first settlers bring enough for one street (docs/streets.md; test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
\ir fixture_goods.inc.sql
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000091', 's1@test');
insert into public.characters(user_id, name, house, sex, look) values ('00000000-0000-0000-0000-000000000091', 'Ada', 'Reed', 'f', '2aa');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs) select id, id, 'Home', 100, 100, 1681, '[]' from public.characters where name = 'Ada';
insert into public.domain_cells(x, y, settlement_id) select gx, gy, (select id from public.settlements where name = 'Home') from generate_series(80, 120) gx, generate_series(80, 120) gy;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000091', true);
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
create function pg_temp.hours(h int) returns void language plpgsql as $$
declare d interval := make_interval(hours => h);
begin update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; perform pg_temp.past(d); perform public.economy_settlement(pg_temp.id()); end $$;

do $$
declare j jsonb; v_jobs jsonb; v_err text;
begin
  -- the catalogue
  assert (select count(*) from economy.building_types where code like 'street\_%') = 43 and not exists (select 1 from economy.catalog_faults()), 'nine streets of four or five stages';
  assert (select array_agg(sort::int order by sort) from economy.building_types) = (select array_agg(g) from generate_series(1, (select count(*)::int from economy.building_types)) g), 'sorts without gaps';
  assert not exists (select 1 from economy.building_types b, jsonb_array_elements(b.jobs) v where b.code ~ '^street_[a-z]+[12]$' and v->>'job' in ('glazing', 'furnishing')), 'no glass and no furniture in the first two stages';
  assert (select jobs->7->'need' = '{"glass":40000,"timber":17,"lime":4,"linseed":1000}' and jobs->8->'need' = '{"beds":4000,"tables":1000,"chairs":4000}' from economy.building_types where code = 'street_ew3'), 'two houses: glass and furniture, as the almanac says';
  assert (select base from economy.building_types where code = 'street_ew5') = 'street_ew4' and not exists (select 1 from economy.building_types where code = 'street_esw5'), 'as many stages as the article has';
  assert (select jobs->4->'need' = '{"tiles":75000,"nails":15000}' and jobs->4->'alt' = '{"tiles":["slate"]}' from economy.building_types where code = 'street_wne5'), 'a roof of tiles or slate where the almanac names no wood';
  assert (select bool_and(road and kind = 'general' and 'plain' = any(terrain)) from economy.building_types where code like 'street\_%'), 'a street is a road';
  assert (select string_agg(code, ',' order by code) from economy.building_types where code like 'street%' and needs_road) = 'street_esw1,street_nesw1', 'two of the almanac need a road beside';
  select jobs into v_jobs from economy.building_types where code = 'street_ew1';
  assert v_jobs->1->'need' = '{"granite":8000,"sand":750,"lime":250}' and v_jobs->1->'alt' = '{"lime":["clay"],"granite":["bricks","limestone","sandstone","basalt","marble"]}' and (select base from economy.building_types where code = 'street_ew2') = 'street_ew1', 'the recipe of the almanac';
  assert (select labour from economy.building_types where code = 'street_ew1') = 1150, '115 works of ten minutes';
  assert (select count(*) from economy.resources where id <= 22) = 22 and (select count(*) from economy.resources) = (select max(id) from economy.resources), 'the new goods, ids without gaps';

  -- the first settlers
  perform public.economy_open(pg_temp.id(), '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}');
  perform public.economy_ground(pg_temp.id(), (select jsonb_agg(jsonb_build_array(y, 80, repeat('1', 41))) from generate_series(80, 120) y));
  assert pg_temp.qty('sand') = 0.75 and pg_temp.qty('lime') = 0.25 and pg_temp.qty('clay') = 0, 'enough for one street';

  -- where
  assert pg_temp.fits(101, 100, 'street_ew1') and pg_temp.fits(105, 105, 'street_ew1') and pg_temp.why(105, 105, 'street_esw1') = 'road', 'a road beside only for two';
  assert pg_temp.why(101, 100, 'street_esw1') is null and pg_temp.why(101, 100, 'street_ew2') = 'base', 'beside the centre; a house only on a street';

  -- one street with the goods of the settlers, the second one not
  assert pg_temp.build('street_ew1', 101, 100) = 'ok', 'a street'; assert pg_temp.qty('sand') = 0 and pg_temp.qty('lime') = 0, 'set aside for it';
  perform pg_temp.hire(); v_err := pg_temp.build('street_wne1', 110, 110); assert v_err = 'no_goods', 'the sand is for one street: ' || v_err;
  assert (select skills->>'roofing' = '50' and skills->>'parquet' = '50' and skills->>'glazing' = '50' and skills->>'furnishing' = '50' from economy.units where character_id is not null), 'a lord can roof and lay parquet';
  perform pg_temp.hours(48);
  assert (select site_id is null from economy.places where x = 101 and y = 100), 'built';
  assert pg_temp.qty('sand') = 0 and pg_temp.qty('lime') = 0 and pg_temp.qty('granite') = 92, 'used';
  j := public.economy_settlement(pg_temp.id()); assert (j->>'housing')::int = 20 and j->'works'->'street_ew1'->>0 = '1', 'twenty people live there: ' || (j->>'works');
  assert pg_temp.why(102, 100, 'street_esw1') is null, 'a street is a road for the next one';

  -- clay instead of lime; the house on the street
  update economy.stocks set qty = qty + 5000 where settlement_id = pg_temp.id() and resource = (select id from economy.resources where code = 'sand');
  update economy.stocks set qty = qty + 2000 where settlement_id = pg_temp.id() and resource = (select id from economy.resources where code = 'clay');
  assert pg_temp.fits(101, 100, 'street_ew2') and not pg_temp.fits(101, 100, 'street_nwse2'), 'the house of this very street';
  v_err := pg_temp.build('street_ew2', 101, 100, '{"masonry":{"lime":"clay"}}'); assert v_err = 'ok', 'a house: ' || v_err; assert pg_temp.qty('clay') = 0.5, 'clay instead of lime';
  perform pg_temp.hours(72);
  j := public.economy_settlement(pg_temp.id()); assert (j->>'housing')::int = 45 and j->'works'->'street_ew2'->>0 = '1' and not j->'works' ? 'street_ew1', 'a house: ' || (j->>'works');
  assert pg_temp.qty('clay') = 0.5 and pg_temp.qty('sand') = 0.5, 'used: 1.5 t of clay, 4.5 t of sand';
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);
  raise notice 'streets: ok';
end $$;
rollback;
