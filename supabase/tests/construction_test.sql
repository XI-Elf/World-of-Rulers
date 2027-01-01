-- Checks for the migrations `construction` and `construction_system`: the rules of the game itself, no test types (test database
-- with the auth stub: tools/sqltest.sh construction). The acceptance tests of the specification: construction_system_test.sql.
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000061', 'c1@test'), ('00000000-0000-0000-0000-000000000062', 'c2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000061', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000062', 'Bor', 'Oak', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Home', 100), ('Bor', 'Away', 200), ('Ada', 'Second', 300)) v(lord, name, x) join public.characters c on c.name = v.lord;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
create function pg_temp.lord() returns bigint language sql as $$ select id from public.characters where user_id = auth.uid() $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000006' || p, true) $$;
create function pg_temp.hours(h numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (h * 3600)::float8);
begin
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; update economy.sites set starts_at = starts_at - d, ends_at = ends_at - d;
  update economy.projects set last_at = last_at - d, created_at = created_at - d; update economy.assignments set at = at - d, released_at = released_at - d;
  update economy.units set free_at = free_at - d; update public.cell_events set at = at - d;
end $$;
create function pg_temp.rest() returns void language sql as $$ update economy.units set energy = 600000, resting = false, free_at = null; update economy.tool_items set wear = 600000 $$; -- rested, tools as new
create function pg_temp.done() returns bigint language sql as $$ select sum(j.done) / 60000000 from economy.project_jobs j join economy.projects p on p.id = j.project_id where p.status in ('running', 'paused') $$;
create function pg_temp.stand(p_x int, p_y int) returns void language sql as $$
  insert into public.pawns(character_id, x, y) values (pg_temp.lord(), p_x, p_y) on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null $$;
create function pg_temp.walk(p_x int, p_y int) returns text language plpgsql as $$ begin perform pg_temp.stand(p_x, p_y); return 'went'; exception when others then return sqlerrm; end $$;
create function pg_temp.act(p text, p_action text, p_args jsonb) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.id(p), p_action, p_args, gen_random_uuid()); end $$;
create function pg_temp.err(p text, p_action text, p_args jsonb) returns text language plpgsql as $$
begin perform pg_temp.act(p, p_action, p_args); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.at(p_type text, p_x int, p_y int) returns jsonb language sql as $$ select jsonb_build_object('type', p_type, 'x', p_x, 'y', p_y) $$;
create function pg_temp.qty(p text) returns numeric[] language sql as $$ select array_agg(s.qty / 1000.0 order by r.id) from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = pg_temp.id('Home') and r.code = any (string_to_array(p, ',')) $$;
create function pg_temp.fits(p_x int, p_y int) returns text language sql as $$ select coalesce(string_agg(v, ',' order by o), '') from jsonb_array_elements_text(public.economy_hex(p_x, p_y)->'fits') with ordinality f(v, o) $$;
create function pg_temp.sound() returns void language plpgsql as $$
begin
  assert not exists (select 1 from (select q.settlement_id, q.type, count(*) n from economy.places q where q.built group by 1, 2) q
    full join (select * from economy.works where count > 0) w using (settlement_id, type) where coalesce(q.n, 0) <> coalesce(w.count, 0)), 'places and works differ';
  assert not exists (select 1 from economy.goods_gaps()), 'goods add up';
  assert (select value from economy.report() where what = 'gap') = 0, 'money';
end $$;

do $$
declare v_spots_of bigint; j jsonb; v_land jsonb := '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}'; v_home bigint := pg_temp.id('Home'); a numeric[]; m numeric; s text;
begin
  perform pg_temp.login(1);
  insert into public.domain_cells(x, y, settlement_id) select gx, gy, v_home from generate_series(84, 116) gx, generate_series(84, 116) gy;
  for s in select unnest(array['Home', 'Away', 'Second']) loop
    perform public.economy_open(pg_temp.id(s), v_land);
    perform public.economy_ground(pg_temp.id(s), (select jsonb_agg(jsonb_build_array(q.y - 16 + i, q.x - 16, repeat(case i when 32 then '7' when 0 then '2' else '1' end, 33))) from generate_series(0, 32) i, public.settlements q where q.name = s));
  end loop;
  assert pg_temp.qty('timber,stone,nails,screws') = '{400,100,100,12}', 'opening';

  -- where: any suitable hex, near the centre or far from it (`build_anywhere`)
  assert pg_temp.fits(100, 100) = 'market' and pg_temp.fits(110, 116) = '', 'places';
  assert (select bool_and(pg_temp.fits(v.x, v.y) = 'hut1,yard,barn1') from (values (101, 100), (102, 100), (104, 100), (116, 100), (86, 113)) v(x, y)), 'the distance from the centre does not matter';
  perform pg_temp.stand(104, 100); assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 116, 100)) = 'not_here' and pg_temp.err('Home', 'build', pg_temp.at('barn2', 104, 100)) = 'wrong_base' and pg_temp.err('Home', 'build', pg_temp.at('hut1', 101, 100)) = 'not_here';
  assert pg_temp.err('Home', 'builders', '{"n":3}') = 'bad_request' and pg_temp.err('Home', 'supply', '{"type":"hut1"}') = 'no_market';

  -- the market square: fifty minutes of surveying, no materials
  perform pg_temp.stand(100, 100); j := pg_temp.act('Home', 'build', pg_temp.at('market', 100, 100));
  assert (j->'projects'->0->'jobs'->0->>'work')::numeric = 3000 and pg_temp.qty('timber,stone') = '{400,100}', 'market';
  perform pg_temp.hours(0.8); assert public.economy_settlement(v_home)->'works'->'market' is null; perform pg_temp.sound();
  perform pg_temp.hours(0.1); assert public.economy_settlement(v_home)->'works'->'market' = '[1, 0]'; perform pg_temp.sound();

  -- a hut: ten hours, its materials; the lord stays and does nothing else
  perform pg_temp.stand(101, 100); j := pg_temp.act('Home', 'build', pg_temp.at('hut1', 101, 100));
  assert pg_temp.qty('timber,nails,screws') = '{388,75,9}' and (select sum((x->>'work')::int) from jsonb_array_elements(j->'projects'->0->'jobs') x) = 36000
    and (j->'projects'->0->'units'->0->>'lord')::bigint = pg_temp.lord() and (j->>'housing')::int = 0, 'hut';
  assert pg_temp.walk(100, 101) = 'pawn: busy' and pg_temp.err('Home', 'build', pg_temp.at('yard', 101, 100)) = 'active', 'at work';
  update public.pawns set slot = 3 where character_id = pg_temp.lord();
  perform pg_temp.sound(); perform pg_temp.hours(5);
  j := public.economy_settlement(v_home); assert pg_temp.done() = 300, 'half';
  perform pg_temp.hours(5); j := public.economy_settlement(v_home);
  assert j->'projects' = '[]' and (j->>'housing')::int = 10 and j->'places' @> '[[101, 100, "hut1", null]]', 'ready: ' || j::text; perform pg_temp.sound();
  -- the next stage on the same hex: the hut serves meanwhile; the number of buildings is the same
  assert pg_temp.fits(101, 100) = 'hut2' and pg_temp.err('Home', 'build', pg_temp.at('hut1', 101, 100)) = 'taken' and pg_temp.err('Home', 'build', pg_temp.at('hut3', 101, 100)) = 'wrong_base';
  j := pg_temp.act('Home', 'build', pg_temp.at('hut2', 101, 100));
  assert (j->>'housing')::int = 10 and j->'projects'->0->>'was' = 'hut1' and pg_temp.fits(101, 100) = '' and pg_temp.err('Home', 'raze', '{"x":101,"y":100}') = 'busy'; perform pg_temp.sound();
  perform pg_temp.hours(2.5); j := pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', j->'projects'->0->'id'));
  assert pg_temp.qty('timber,nails,screws') = '{385.6,75,9}' and j->'places' @> '[[101, 100, "hut1", null]]' and pg_temp.walk(101, 101) = 'went',
    'the frame made so far (60 %) is used, the rest comes back, the hut stays: ' || pg_temp.qty('timber,nails,screws')::text; perform pg_temp.sound();
  perform pg_temp.stand(101, 100); perform pg_temp.act('Home', 'build', pg_temp.at('hut2', 101, 100)); perform pg_temp.hours(10); j := public.economy_settlement(v_home);
  assert (j->>'housing')::int = 20 and j->'works'->'hut2' = '[1, 0]' and not j->'works' ? 'hut1' and jsonb_array_length(j->'places') = 2, 'replaced: ' || (j->'works')::text; perform pg_temp.sound();

  -- a storage; cancelling frees the hex
  perform pg_temp.stand(99, 100); j := pg_temp.act('Home', 'build', pg_temp.at('yard', 99, 100)); assert (j->'projects'->0->'jobs'->0->>'work')::numeric = 6600;
  j := pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', j->'projects'->0->'id')); assert pg_temp.fits(99, 100) = 'hut1,yard,barn1'; perform pg_temp.sound();

  -- barns: four yin apart, four stages, the merchant sells what is missing
  perform pg_temp.rest(); perform pg_temp.stand(106, 100); perform pg_temp.act('Home', 'build', pg_temp.at('barn1', 106, 100));
  assert pg_temp.fits(109, 100) = 'hut1,yard,barn1' and (select o->>'why' from jsonb_array_elements(public.economy_hex(109, 100)->'options') o where o->>'type' = 'barn1') = 'too_close'
    and (select o->>'why' from jsonb_array_elements(public.economy_hex(110, 100)->'options') o where o->>'type' = 'barn1') = 'not_here', 'four yin'; perform pg_temp.hours(10.01);
  assert pg_temp.fits(106, 100) = 'barn2' and pg_temp.err('Home', 'build', pg_temp.at('barn2', 106, 100)) = 'no_goods', 'nails';
  a := pg_temp.qty('nails,screws'); m := (select cash from economy.towns where settlement_id = v_home);
  j := pg_temp.act('Home', 'supply', '{"type":"barn2"}');
  assert m - (j->>'cash')::numeric = (ceil(80 - a[1]) + ceil(8 - a[2])) * 62500 and pg_temp.qty('nails,screws') = array[a[1] + ceil(80 - a[1]), a[2] + ceil(8 - a[2])], 'bought: ' || (m - (j->>'cash')::numeric);
  m := (j->>'cash')::numeric; j := pg_temp.act('Home', 'supply', '{"type":"barn2"}'); assert m = (j->>'cash')::numeric, 'nothing is missing';
  perform pg_temp.sound();
  for i in 2..4 loop
    perform pg_temp.rest(); perform pg_temp.act('Home', 'supply', jsonb_build_object('type', 'barn' || i)); perform pg_temp.act('Home', 'build', pg_temp.at('barn' || i, 106, 100));
    perform pg_temp.hours(34); -- up to 1700 minutes of work and a rest of 5 hours j := public.economy_settlement(v_home); assert j->'works'->('barn' || i) = '[1, 0]' and not j->'works' ? ('barn' || i - 1), 'barn' || i;
  end loop;
  assert pg_temp.fits(106, 100) = '' and jsonb_array_length(j->'places') = 3; perform pg_temp.sound();
  update economy.towns set cash = 0 where settlement_id = v_home; perform economy.stock_set(v_home, k.resource, 0) from economy.stocks k where k.settlement_id = v_home;
  assert pg_temp.err('Home', 'supply', '{"type":"hut1"}') = 'no_money' and pg_temp.qty('timber') = '{0}', 'all or nothing';

  -- 250 places make a village; a stranger and another settlement of the lord
  perform pg_temp.stand(306, 100); perform pg_temp.act('Second', 'build', pg_temp.at('barn1', 306, 100)); perform pg_temp.stand(306, 100);
  assert pg_temp.walk(100, 101) = 'pawn: busy';
  perform pg_temp.login(2); j := public.economy_settlement(v_home); assert not j ? 'sites' and not j ? 'cash' and pg_temp.err('Home', 'supply', '{"type":"hut1"}') = 'not_yours';
  assert not has_function_privilege('authenticated', 'private.pawn_works(bigint)', 'execute') and not has_table_privilege('authenticated', 'economy.sites', 'select') and has_function_privilege('authenticated', 'public.economy_do(bigint,text,jsonb,uuid)', 'execute');
  insert into economy.works(settlement_id, type, count) values (pg_temp.id('Away'), 'hut6', 5); perform pg_temp.hours(24); perform public.economy_settlement(pg_temp.id('Away'));
  assert (select level from public.settlements where name = 'Away') = 2, 'a village';
  -- the quick `spots` of the page are those of economy.spot
  for v_spots_of in select t.settlement_id from economy.towns t loop
    assert economy.spots(v_spots_of) = (select coalesce(jsonb_object_agg(b.code, jsonb_build_array((v.g).x, (v.g).y)), '{}') from economy.building_types b
      cross join lateral (select economy.spot(v_spots_of, b) g offset 0) v where (v.g).x is not null), 'spots';
  end loop;
  delete from public.settlements where id = v_home;
end $$;
rollback;
\echo construction: ok
