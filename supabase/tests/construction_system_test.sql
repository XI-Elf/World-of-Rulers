-- Checks for the migration `construction_system`: the acceptance tests of the author's specification (section 7.3, ids in
-- the messages) on the real catalogue. Test database with the auth stub: tools/sqltest.sh construction_system.
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000071', 'd1@test'), ('00000000-0000-0000-0000-000000000072', 'd2@test'), ('00000000-0000-0000-0000-000000000073', 'd3@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000071', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000072', 'Bor', 'Oak', 'm', '2cc'),
  ('00000000-0000-0000-0000-000000000073', 'Cyd', 'Elm', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Home', 100), ('Bor', 'Away', 200), ('Ada', 'Second', 300)) v(lord, name, x) join public.characters c on c.name = v.lord;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
create function pg_temp.ch(p text) returns bigint language sql as $$ select id from public.characters where name = p $$;
create function pg_temp.lord() returns bigint language sql as $$ select id from public.characters where user_id = auth.uid() $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000007' || p, true) $$;
-- everything that keeps a time goes back by h hours: as if h hours passed
create function pg_temp.hours(h numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (h * 3600)::float8);
begin
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; update economy.sites set starts_at = starts_at - d, ends_at = ends_at - d;
  update economy.projects set last_at = last_at - d, created_at = created_at - d, completed_at = completed_at - d, cancelled_at = cancelled_at - d;
  update economy.assignments set at = at - d, released_at = released_at - d; update economy.units set free_at = free_at - d;
  update public.cell_events set at = at - d; update economy.batches set created_at = created_at - d;
end $$;
create function pg_temp.stand(p_x int, p_y int, p_who bigint default null) returns void language sql as $$
  insert into public.pawns(character_id, x, y) values (coalesce(p_who, pg_temp.lord()), p_x, p_y) on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null $$;
create function pg_temp.walk(p_x int, p_y int) returns text language plpgsql as $$ begin perform pg_temp.stand(p_x, p_y); return 'went'; exception when others then return sqlerrm; end $$;
create function pg_temp.act(p text, p_action text, p_args jsonb, p_cmd uuid default null) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.id(p), p_action, p_args, coalesce(p_cmd, gen_random_uuid())); end $$;
create function pg_temp.err(p text, p_action text, p_args jsonb, p_cmd uuid default null) returns text language plpgsql as $$
begin perform pg_temp.act(p, p_action, p_args, p_cmd); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.at(p_type text, p_x int, p_y int) returns jsonb language sql as $$ select jsonb_build_object('type', p_type, 'x', p_x, 'y', p_y) $$;
-- available, reserved and physically there (units), of settlement p
create function pg_temp.av(p text, g text) returns numeric language sql as $$ select coalesce(sum(b.qty - b.reserved), 0) / 1000.0 from economy.batches b join economy.resources r on r.id = b.resource where b.settlement_id = pg_temp.id(p) and r.code = g $$;
create function pg_temp.res(p text, g text) returns numeric language sql as $$ select coalesce(sum(b.reserved), 0) / 1000.0 from economy.batches b join economy.resources r on r.id = b.resource where b.settlement_id = pg_temp.id(p) and r.code = g $$;
create function pg_temp.phys(p text, g text) returns numeric language sql as $$ select coalesce(sum(b.qty), 0) / 1000.0 from economy.batches b join economy.resources r on r.id = b.resource where b.settlement_id = pg_temp.id(p) and r.code = g $$;
create function pg_temp.rid(g text) returns smallint language sql as $$ select id from economy.resources where code = g $$;
create function pg_temp.proj(p_x int, p_y int) returns economy.projects language sql as $$ select * from economy.projects where x = p_x and y = p_y order by id desc limit 1 $$;
create function pg_temp.place(p_x int, p_y int) returns economy.places language sql as $$ select * from economy.places where x = p_x and y = p_y $$;
create function pg_temp.opt(p_x int, p_y int, p_type text, p_kind text default null) returns jsonb language sql as $$
  select o from jsonb_array_elements(public.economy_hex(p_x, p_y)->'options') o where o->>'type' = p_type and (p_kind is null or o->>'kind' = p_kind) $$;
-- set the treasury, with the difference booked as a grant (so that economy.report still adds up)
create function pg_temp.cash(p_id bigint, p_cash bigint) returns void language sql as $$
  insert into economy.ledger(settlement_id, reason, delta) select p_id, 'grant', p_cash - t.cash from economy.towns t where t.settlement_id = p_id;
  update economy.towns set cash = p_cash where settlement_id = p_id $$;
create function pg_temp.try(p_sql text) returns text language plpgsql as $$ begin execute p_sql; return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.sound() returns void language plpgsql as $$
begin
  assert not exists (select 1 from economy.goods_gaps()), 'goods add up: ' || (select string_agg(g::text, ';') from economy.goods_gaps() g);
  assert not exists (select 1 from (select q.settlement_id, q.type, count(*) n from economy.places q where q.built group by 1, 2) q
    full join (select * from economy.works where count > 0) w using (settlement_id, type) where coalesce(q.n, 0) <> coalesce(w.count, 0)), 'places and works differ';
  assert not exists (select 1 from economy.projects p where p.status in ('running', 'paused') and not exists (select 1 from economy.places q where q.project_id = p.id)), 'a project without its hex';
  assert not exists (select 1 from economy.allocations a join economy.projects p on p.id = a.project_id where p.status in ('completed', 'cancelled') and a.consumed + a.released <> a.reserved), 'a closed project holds goods';
  assert (select value from economy.report() where what = 'gap') = 0, 'money';
end $$;

do $$
declare j jsonb; v_land jsonb := '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}'; v_home bigint := pg_temp.id('Home'); s text; p economy.projects; q economy.places;
  v_cmd uuid := gen_random_uuid(); v_cash bigint; v_yard bigint; v_n int; a jsonb; b jsonb; u bigint; v_i int;
begin
  perform pg_temp.login(1);
  insert into public.domain_cells(x, y, settlement_id) select gx, gy, v_home from generate_series(84, 116) gx, generate_series(84, 116) gy;
  for s in select unnest(array['Home', 'Away', 'Second']) loop
    perform public.economy_open(pg_temp.id(s), v_land);
    perform public.economy_ground(pg_temp.id(s), (select jsonb_agg(jsonb_build_array(z.y - 16 + i, z.x - 16, repeat(case i when 32 then '7' when 0 then '2' else '1' end, 33))) from generate_series(0, 32) i, public.settlements z where z.name = s));
  end loop;
  assert array[pg_temp.av('Home', 'timber'), pg_temp.av('Home', 'stone'), pg_temp.av('Home', 'nails'), pg_temp.av('Home', 'screws'), pg_temp.av('Home', 'tools')] = '{400,100,100,12,10}', 'opening';
  assert (select count(*) from economy.storages where settlement_id = v_home) = 1 and (select class from economy.storages where settlement_id = v_home) = 'legacy', 'S08: only the service reserve';

  -- B02: the water, a stranger's hex, a wrong stage
  perform pg_temp.stand(110, 116); assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 110, 116)) = 'bad_hex', 'B02 water';
  perform pg_temp.stand(205, 100); assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 205, 100)) = 'not_domain', 'B02 not the domain';
  perform pg_temp.stand(104, 100); assert pg_temp.err('Home', 'build', pg_temp.at('hut2', 104, 100)) = 'wrong_base' and pg_temp.opt(104, 100, 'hut2') is null, 'B02 predecessor';
  assert pg_temp.av('Home', 'timber') = 400 and pg_temp.res('Home', 'timber') = 0, 'B02 nothing reserved';

  -- B03, B01: far from the centre; the project exists, no building yet; the materials are reserved, the tool is taken
  perform pg_temp.stand(116, 100);
  assert pg_temp.opt(116, 100, 'hut1')->>'why' is null and pg_temp.opt(116, 100, 'hut1')->'need'->'timber' = '[12000, 400000]', 'quote: ' || pg_temp.opt(116, 100, 'hut1')::text;
  j := pg_temp.act('Home', 'build', pg_temp.at('hut1', 116, 100) || '{"version":1}', v_cmd); p := pg_temp.proj(116, 100);
  assert p.status = 'running' and p.kind = 'new' and jsonb_array_length(j->'projects') = 1 and not j->'works' ? 'hut1' and (j->>'housing')::int = 0, 'B01';
  assert pg_temp.av('Home', 'timber') = 388 and pg_temp.res('Home', 'timber') = 12 and pg_temp.phys('Home', 'timber') = 400 and pg_temp.res('Home', 'nails') = 25 and pg_temp.res('Home', 'screws') = 3
    and pg_temp.av('Home', 'tools') = 9, 'B01 reserve';
  -- B05, B06: the same command again; the same id with other data
  perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 116, 100) || '{"version":1}', v_cmd);
  assert (select count(*) from economy.projects) = 1 and pg_temp.res('Home', 'timber') = 12, 'B05';
  assert pg_temp.err('Home', 'build', pg_temp.at('yard', 116, 100), v_cmd) = 'bad_command', 'B06';
  -- B07: the hex is taken; B08: the lord is busy, also for another domain
  assert pg_temp.err('Home', 'build', pg_temp.at('yard', 116, 100)) = 'active', 'B07';
  assert pg_temp.walk(300, 100) = 'pawn: busy', 'B08 stays';
  begin
    insert into economy.assignments(project_id, unit_id) select p.id, a.unit_id from economy.assignments a where a.project_id = p.id;
    assert false, 'B08 a second assignment';
  exception when unique_violation then null;
  end;
  perform pg_temp.sound();

  -- B09: the frame (carpentry, 25 × 10 minutes) is done, the rest not: only its 4 timber are used
  perform pg_temp.hours(2.5); perform public.economy_settlement(v_home);
  assert pg_temp.phys('Home', 'timber') = 397.6 and pg_temp.res('Home', 'timber') = 9.6, 'B09 by the share of the work: ' || pg_temp.phys('Home', 'timber');
  perform pg_temp.hours(25.0 * 600 / 3600 - 2.5); perform public.economy_settlement(v_home);
  assert pg_temp.phys('Home', 'timber') = 396 and pg_temp.res('Home', 'timber') = 8 and pg_temp.res('Home', 'nails') = 25 and pg_temp.phys('Home', 'nails') = 100, 'B09';
  assert (select done from economy.project_jobs where project_id = p.id and seq = 1) = 15000000000 and (select done from economy.project_jobs where project_id = p.id and seq = 2) = 0, 'B09 jobs';
  -- B10: cancelled: the frame is not given back, the rest is available, the hex free, the lord may go
  j := pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', p.id));
  assert pg_temp.phys('Home', 'timber') = 396 and pg_temp.av('Home', 'timber') = 396 and pg_temp.av('Home', 'nails') = 100 and pg_temp.res('Home', 'timber') = 0
    and pg_temp.place(116, 100) is null and (pg_temp.proj(116, 100)).status = 'cancelled' and j->'projects' = '[]', 'B10';
  assert pg_temp.walk(101, 100) = 'went', 'B10 free';
  perform pg_temp.sound();

  -- B04, REC01: one screw short: nothing is reserved, no project
  perform economy.stock_set(v_home, pg_temp.rid('screws'), 2000);
  assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 101, 100)) = 'no_goods' and pg_temp.opt(101, 100, 'hut1')->>'why' = 'no_goods', 'B04';
  assert pg_temp.res('Home', 'timber') = 0 and pg_temp.res('Home', 'nails') = 0 and (select count(*) from economy.projects) = 1, 'B04 nothing reserved';
  perform economy.stock_set(v_home, pg_temp.rid('screws'), 12000);

  -- a hut, all of it: ten hours; housing and the pantry come with the end, not before
  j := pg_temp.act('Home', 'build', pg_temp.at('hut1', 101, 100)); p := pg_temp.proj(101, 100);
  perform pg_temp.hours(9.99); j := public.economy_settlement(v_home); assert (j->>'housing')::int = 0 and not j->'works' ? 'hut1', 'not yet';
  perform pg_temp.hours(0.02); j := public.economy_settlement(v_home);
  q := pg_temp.place(101, 100);
  assert (j->>'housing')::int = 10 and j->'works'->'hut1' = '[1, 0]' and q.built and q.quality = 5000 and not q.baseline and q.condition = 10000 and q.work_total = 36000, 'hut: ' || row_to_json(q)::text;
  assert (select capacity from economy.storages where x = 101 and y = 100) = 5000000000 and (select class from economy.storages where x = 101 and y = 100) = 'pantry', 'its pantry';
  assert (pg_temp.proj(101, 100)).status = 'completed' and pg_temp.walk(101, 101) = 'went', 'the lord is free';
  assert (select energy from economy.units where character_id = pg_temp.lord()) = 600000 - 5 * (15000 + 36000) and (select wear from economy.tool_items) = 600000 - 2 * (15000 + 36000),
    'stamina and tool: −5 and −2 bp a minute of work, the frame of the cancelled hut too';
  perform pg_temp.sound();
  -- M02: the end again changes nothing
  assert economy.finish(p.id) is null and (public.economy_settlement(v_home)->'works'->'hut1') = '[1, 0]', 'M02';
  -- R04: full condition, or the square: nothing to repair
  perform pg_temp.stand(101, 100); assert pg_temp.err('Home', 'repair', '{"x":101,"y":100}') = 'no_repair', 'R04 full';

  -- B13: an upgrade cancelled: the same building, housing 10, the pantry of 5
  q := pg_temp.place(101, 100);
  j := pg_temp.act('Home', 'build', pg_temp.at('hut2', 101, 100)); p := pg_temp.proj(101, 100);
  assert p.kind = 'upgrade' and (j->>'housing')::int = 10 and pg_temp.err('Home', 'raze', '{"x":101,"y":100}') = 'busy', 'upgrading';
  perform pg_temp.hours(3); j := pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', p.id));
  assert (pg_temp.place(101, 100)).type = 'hut1' and (pg_temp.place(101, 100)).id = q.id and (j->>'housing')::int = 10
    and (select capacity from economy.storages where x = 101 and y = 100) = 5000000000, 'B13';
  perform pg_temp.sound();
  -- B12, Q02: the upgrade done: the same id and hex, one building, housing 20, pantry 10; quality by the work of both stages
  update economy.places set quality = 6000 where x = 101 and y = 100;
  update economy.batches set quality = 10000, baseline = false where settlement_id = v_home and resource in (pg_temp.rid('timber'), pg_temp.rid('nails'), pg_temp.rid('screws'));
  j := pg_temp.act('Home', 'build', pg_temp.at('hut2', 101, 100)); p := pg_temp.proj(101, 100);
  -- U04: about 4860 bp of stamina left: work until 2000, then a rest up to 8000 (5 hours) without work, then the rest of the job
  v_n := ((select energy from economy.units where character_id = pg_temp.lord()) - 120000) / 5; -- seconds of work until the rest
  assert v_n between 34000 and 35000, 'stamina before: ' || v_n;
  perform pg_temp.hours(v_n / 3600.0); perform public.economy_settlement(v_home);
  assert (select resting from economy.units where character_id = pg_temp.lord()) and (pg_temp.proj(101, 100)).why = 'rest'
    and (select sum(done) from economy.project_jobs where project_id = p.id) = v_n * 1000000::bigint, 'U04 rests: ' || row_to_json(pg_temp.proj(101, 100))::text;
  perform pg_temp.hours(4.99); perform public.economy_settlement(v_home);
  assert (select sum(done) from economy.project_jobs where project_id = p.id) = v_n * 1000000::bigint, 'U04 no work while resting';
  perform pg_temp.hours(0.02 + (36000 - v_n) / 3600.0); j := public.economy_settlement(v_home);
  q := pg_temp.place(101, 100);
  assert q.type = 'hut2' and q.id = (select id from economy.places where x = 101 and y = 100) and j->'works' = '{"hut2": [1, 0]}' and (j->>'housing')::int = 20
    and (select capacity from economy.storages where x = 101 and y = 100) = 10000000000, 'B12: ' || (j->'works')::text;
  assert (pg_temp.proj(101, 100)).quality = 8000 and q.quality = 7000 and q.work_total = 72000 and jsonb_array_length(q.history) = 2, 'Q02: ' || q.quality;
  perform pg_temp.sound();

  -- R01: two huts at 80 %: 4.8 timber, 10 nails, 2 screws, 240 base minutes
  update economy.places set condition = 8000 where x = 101 and y = 100;
  j := pg_temp.opt(101, 100, 'hut2', 'repair');
  assert j->>'why' is null and j->'need'->'timber'->>0 = '4800' and j->'need'->'nails'->>0 = '10000' and j->'need'->'screws'->>0 = '2000'
    and (select sum((x->>'work')::bigint) from jsonb_array_elements(j->'jobs') x) = 14400 and (j->>'deficit')::int = 2000, 'R01: ' || j::text;
  -- R02a: paused over a day: the building wears 10 bp, the repair brings back only its frozen deficit
  j := pg_temp.act('Home', 'repair', '{"x":101,"y":100}'); p := pg_temp.proj(101, 100);
  perform pg_temp.hours(1); perform pg_temp.act('Home', 'pause', jsonb_build_object('project', p.id));
  assert (pg_temp.proj(101, 100)).why = 'manual' and pg_temp.walk(101, 101) = 'went', 'paused by hand: the lord is free';
  perform pg_temp.hours(24); perform public.economy_settlement(v_home);
  assert (pg_temp.place(101, 100)).condition = 7990, 'wears while paused: ' || (pg_temp.place(101, 100)).condition;
  assert pg_temp.err('Home', 'resume', jsonb_build_object('project', p.id)) = 'not_here';
  perform pg_temp.stand(101, 100); perform pg_temp.act('Home', 'resume', jsonb_build_object('project', p.id));
  perform pg_temp.hours(3.1); j := public.economy_settlement(v_home);
  assert (pg_temp.place(101, 100)).condition = 9990 and (pg_temp.place(101, 100)).quality = 7000 and j->'works' = '{"hut2": [1, 0]}', 'R02a, Q03: ' || (pg_temp.place(101, 100)).condition;
  perform pg_temp.sound();
  -- R02: a repair without pauses: 100 %
  perform pg_temp.stand(101, 100); perform pg_temp.act('Home', 'repair', '{"x":101,"y":100}'); perform pg_temp.hours(0.2); perform public.economy_settlement(v_home);
  assert (pg_temp.place(101, 100)).condition = 10000 and (pg_temp.place(101, 100)).quality = 7000, 'R02';
  -- R03: a repair cancelled halfway: the condition stays, what was not used comes back
  update economy.places set condition = 5000 where x = 101 and y = 100;
  perform pg_temp.stand(101, 100); perform pg_temp.act('Home', 'repair', '{"x":101,"y":100}'); p := pg_temp.proj(101, 100);
  perform pg_temp.hours(0.5); perform pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', p.id));
  assert (pg_temp.place(101, 100)).condition = 5000 and pg_temp.res('Home', 'timber') = 0 and (select sum(consumed) from economy.allocations where project_id = p.id) > 0, 'R03';
  perform pg_temp.sound();

  update economy.units set energy = 600000, resting = false; -- rested, so that nothing here waits for a rest
  -- S01–S03: an open storage of 1200 Іннь³ with 400 timber and 100 stone; a reserve inside it; used and cancelled
  perform pg_temp.stand(99, 100); perform pg_temp.act('Home', 'build', pg_temp.at('yard', 99, 100)); perform pg_temp.hours(1.9); perform public.economy_settlement(v_home);
  select id into v_yard from economy.storages where x = 99 and y = 100;
  assert (select capacity from economy.storages where id = v_yard) = 1200000000000 and (select class from economy.storages where id = v_yard) = 'yard', 'the yard';
  perform economy.stock_set(v_home, pg_temp.rid('timber'), 0); perform economy.stock_set(v_home, pg_temp.rid('stone'), 0);
  perform economy.put(v_home, pg_temp.rid('timber'), 400000, 'test', true); perform economy.put(v_home, pg_temp.rid('stone'), 100000, 'test', true);
  assert economy.used(v_yard) = 500000000000 and (select (x->>'used')::bigint from jsonb_array_elements(public.economy_settlement(v_home)->'storages') x where (x->>'id')::bigint = v_yard) = 500000000000, 'S01';
  perform pg_temp.stand(103, 100); perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 103, 100)); p := pg_temp.proj(103, 100);
  assert pg_temp.av('Home', 'timber') = 388 and economy.used(v_yard) = 500000000000, 'S02';
  perform pg_temp.hours(25.0 * 600 / 3600); perform pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', p.id));
  assert pg_temp.phys('Home', 'timber') = 396 and pg_temp.av('Home', 'timber') = 396 and economy.used(v_yard) = 496000000000, 'S03: ' || pg_temp.phys('Home', 'timber') || ' ' || pg_temp.av('Home', 'timber') || ' ' || economy.used(v_yard);
  -- S04: no room: nothing bought, no money spent (the market square first)
  perform pg_temp.stand(100, 100); perform pg_temp.act('Home', 'build', pg_temp.at('market', 100, 100)); perform pg_temp.hours(1); perform public.economy_settlement(v_home);
  perform economy.stock_set(v_home, pg_temp.rid('timber'), 0);
  perform economy.put(v_home, pg_temp.rid('stone'), (1200000000000 - economy.used(v_yard)) / 1000000, 'test', true); v_cash := (select cash from economy.towns where settlement_id = v_home);
  assert pg_temp.err('Home', 'supply', '{"type":"hut1"}') = 'no_space' and (select cash from economy.towns where settlement_id = v_home) = v_cash and pg_temp.av('Home', 'timber') = 0, 'S04';
  -- S05: wheat does not go into a yard or a pantry
  assert pg_temp.try(format('select economy.put(%s, %s::smallint, 1000, ''test'', true)', v_home, pg_temp.rid('wheat'))) = 'no_space', 'S05';
  perform pg_temp.sound();
  -- S06: a storage with goods is not pulled down; D02: pulling down a house keeps the people
  perform pg_temp.stand(99, 100); assert pg_temp.err('Home', 'raze', '{"x":99,"y":100}') = 'storage_busy' and (pg_temp.place(99, 100)).built, 'S06';
  perform pg_temp.stand(101, 100);
  update economy.towns set persons = 50000 where settlement_id = v_home;
  if economy.used((select id from economy.storages where x = 101 and y = 100)) > 0 then
    perform economy.take(v_home, z.resource, z.qty) from economy.batches z where z.storage_id = (select id from economy.storages where x = 101 and y = 100);
  end if;
  j := pg_temp.act('Home', 'raze', '{"x":101,"y":100}');
  assert (j->>'housing')::int = 0 and (select persons from economy.towns where settlement_id = v_home) = 50000 and pg_temp.place(101, 100) is null
    and not exists (select 1 from economy.storages where x = 101 and y = 100), 'D02';
  perform pg_temp.sound();

  -- E01, E02: no market; not enough money for the last good: nothing is bought
  perform pg_temp.stand(306, 100);
  assert pg_temp.err('Second', 'supply', '{"type":"hut1"}') = 'no_market', 'E01';
  update economy.storages set capacity = 1000000000000000 where settlement_id = v_home and class = 'yard';
  perform economy.stock_set(v_home, pg_temp.rid('timber'), 0); perform economy.stock_set(v_home, pg_temp.rid('nails'), 0); perform economy.stock_set(v_home, pg_temp.rid('screws'), 0);
  -- 12 timber × 0.75, 25 nails and 3 screws × 0.0625
  perform pg_temp.cash(v_home, 12 * 750000 + 25 * 62500);
  assert pg_temp.err('Home', 'supply', '{"type":"hut1"}') = 'no_money' and pg_temp.av('Home', 'timber') = 0 and pg_temp.av('Home', 'nails') = 0
    and (select cash from economy.towns where settlement_id = v_home) = 12 * 750000 + 25 * 62500, 'E02';
  assert pg_temp.err('Home', 'supply', '{"type":"hut1","max":100}') = 'stale_quote', 'a price above the one agreed';
  perform pg_temp.cash(v_home, 12 * 750000 + 28 * 62500);
  j := pg_temp.act('Home', 'supply', '{"type":"hut1"}');
  assert (j->>'cash')::bigint = 0 and pg_temp.av('Home', 'timber') = 12 and pg_temp.av('Home', 'nails') = 25 and pg_temp.av('Home', 'screws') = 3
    and (select bool_and(z.storage_id = (select id from economy.storages where x = 99 and y = 100)) from economy.batches z where z.settlement_id = v_home and z.source = 'merchant'), 'bought into the yard';
  perform pg_temp.cash(v_home, 1000000000);
  perform pg_temp.sound();

  -- B11: the catalogue changes after the start: the project keeps its frozen recipe; a page of the old catalogue is refused
  perform pg_temp.stand(105, 100); perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 105, 100)); p := pg_temp.proj(105, 100);
  update economy.building_types set jobs = jsonb_set(jobs, '{0,need,timber}', '5000') where code = 'hut1';
  assert (select version from economy.building_types where code = 'hut1') = 2 and (pg_temp.proj(105, 100)).recipe->0->'use'->0->>'qty' = '4000', 'B11 frozen';
  update economy.building_types set jobs = jsonb_set(jobs, '{0,need,timber}', '4000') where code = 'hut1';
  perform pg_temp.stand(105, 100); perform pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', p.id));
  assert pg_temp.av('Home', 'timber') = 12 and pg_temp.res('Home', 'timber') = 0, 'B11 cancelled by its allocations';
  assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 105, 100) || '{"version":1}') = 'stale_quote', 'B11 stale';
  perform pg_temp.sound();

  -- U01: two units, skill 50 and 80, full health: 10000 + 13000
  insert into economy.units(character_id, skills) values (pg_temp.ch('Cyd'), '{"carpentry":80,"cladding":80,"joinery":80}') returning id into u;
  insert into economy.tool_items(unit_id) values (u);
  perform pg_temp.stand(105, 100, pg_temp.ch('Cyd'));
  perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 105, 100)); p := pg_temp.proj(105, 100);
  insert into economy.assignments(project_id, unit_id) values (p.id, u);
  assert (public.economy_hex(105, 100)->'project'->>'rate')::int = 23000, 'U01 rate';
  perform pg_temp.hours(4.36); perform public.economy_settlement(v_home); -- 600 / 2.3 ≈ 260.9 minutes
  assert (pg_temp.proj(105, 100)).status = 'completed', 'U01 done in 4 h 21 min';
  assert (select sum(a.work) from economy.assignments a where a.project_id = p.id) = 36000000000
    and (select round(a.work::numeric / 36000000000 * 23) from economy.assignments a where a.project_id = p.id and a.unit_id = u) = 13, 'U01 shares';
  -- quality by who did the work: skill 65.65 on average
  assert (pg_temp.place(105, 100)).quality = round(0.6 * 5000 + 0.3 * (select sum(a.work * case when a.unit_id = u then 80 else 50 end) * 100.0 / 36000000000 from economy.assignments a where a.project_id = p.id) + 500), 'quality by the work';
  perform pg_temp.sound();
  -- U02, U03: Cyd away, the lord without a tool: nobody works, the project waits; Cyd back: he works alone
  update economy.tool_items set wear = 0 where unit_id = (select id from economy.units where character_id = pg_temp.lord());
  perform economy.stock_set(v_home, pg_temp.rid('tools'), 0);
  perform pg_temp.stand(110, 100); assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 110, 100)) = 'no_tools', 'no tools';
  perform economy.stock_set(v_home, pg_temp.rid('tools'), 1000);
  perform economy.stock_set(v_home, pg_temp.rid('timber'), 100000); perform economy.stock_set(v_home, pg_temp.rid('nails'), 100000); perform economy.stock_set(v_home, pg_temp.rid('screws'), 12000);
  perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 110, 100)); p := pg_temp.proj(110, 100);
  assert pg_temp.av('Home', 'tools') = 0 and (select count(*) from economy.tool_items where unit_id = (select id from economy.units where character_id = pg_temp.lord()) and wear > 0) = 1, 'a tool taken';
  -- U05: the tool breaks: the work stops, no tool appears from nothing
  update economy.tool_items set wear = 60 where unit_id = (select id from economy.units where character_id = pg_temp.lord()) and wear > 0;
  perform pg_temp.hours(0.1); perform public.economy_settlement(v_home);
  assert (pg_temp.proj(110, 100)).why = 'no_tool' and (select sum(done) from economy.project_jobs where project_id = p.id) = 30000000
    and (select count(*) from economy.tool_items where wear > 0 and unit_id <> u) = 0, 'U05: ' || row_to_json(pg_temp.proj(110, 100))::text;
  assert pg_temp.err('Home', 'equip', jsonb_build_object('project', p.id)) = 'no_tools', 'U05 nothing to take';
  perform economy.stock_set(v_home, pg_temp.rid('tools'), 2000); perform pg_temp.act('Home', 'equip', jsonb_build_object('project', p.id));
  assert pg_temp.av('Home', 'tools') = 1 and (select count(*) from economy.tool_items where wear > 0 and unit_id <> u) = 1, 'U05 equipped by hand';
  update economy.tool_items set wear = 0 where unit_id <> u; perform economy.stock_set(v_home, pg_temp.rid('tools'), 0);
  perform pg_temp.stand(110, 100, pg_temp.ch('Cyd')); insert into economy.assignments(project_id, unit_id) values (p.id, u);
  perform pg_temp.hours(0.1); perform public.economy_settlement(v_home);
  assert (pg_temp.proj(110, 100)).why is null and (select sum(done) from economy.project_jobs where project_id = p.id) = 30000000 + 360 * 13000 * 100, 'U03: Cyd works alone';
  assert pg_temp.try(format('update public.pawns set x = 111 where character_id = %s', pg_temp.ch('Cyd'))) = 'pawn: busy', 'a unit at work stays';
  alter table public.pawns disable trigger pawn_stays; -- as if taken away
  update public.pawns set x = 111 where character_id = pg_temp.ch('Cyd');
  alter table public.pawns enable trigger pawn_stays;
  perform pg_temp.hours(0.1); perform public.economy_settlement(v_home);
  assert (pg_temp.proj(110, 100)).why = 'away', 'U02';
  perform pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', p.id));
  perform pg_temp.sound();

  -- U06, U07: three hours in one go or minute by minute: the same work, stamina, wear and materials
  perform pg_temp.login(2);
  insert into public.domain_cells(x, y, settlement_id) select gx, gy, pg_temp.id('Away') from generate_series(195, 205) gx, generate_series(95, 105) gy;
  perform pg_temp.stand(201, 100); perform pg_temp.act('Away', 'build', pg_temp.at('hut1', 201, 100));
  perform pg_temp.login(1);
  update economy.units set energy = 600000, resting = false, free_at = null where character_id = pg_temp.lord();
  update economy.tool_items set wear = 600000 where unit_id = (select id from economy.units where character_id = pg_temp.lord());
  perform pg_temp.stand(112, 100); perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 112, 100));
  for v_i in 1..180 loop perform pg_temp.hours(1.0 / 60 + 0.0001); perform economy.sync(pg_temp.id('Away')); end loop;
  perform economy.sync(v_home); perform economy.sync(pg_temp.id('Away'));
  select jsonb_build_object('done', (select jsonb_agg(j.done order by j.seq) from economy.project_jobs j where j.project_id = x.id), 'energy', u.energy, 'wear', t.wear,
    'used', (select jsonb_agg(a.consumed order by a.seq, a.slot) from (select seq, slot, sum(consumed) consumed from economy.allocations where project_id = x.id group by 1, 2) a)) into a
    from economy.projects x join economy.assignments s on s.project_id = x.id join economy.units u on u.id = s.unit_id join economy.tool_items t on t.id = (select min(y.id) from economy.tool_items y where y.unit_id = u.id and y.wear > 0)
   where x.x = 112 and x.y = 100 and x.status = 'running';
  select jsonb_build_object('done', (select jsonb_agg(j.done order by j.seq) from economy.project_jobs j where j.project_id = x.id), 'energy', u.energy, 'wear', t.wear,
    'used', (select jsonb_agg(a.consumed order by a.seq, a.slot) from (select seq, slot, sum(consumed) consumed from economy.allocations where project_id = x.id group by 1, 2) a)) into b
    from economy.projects x join economy.assignments s on s.project_id = x.id join economy.units u on u.id = s.unit_id join economy.tool_items t on t.id = (select min(y.id) from economy.tool_items y where y.unit_id = u.id and y.wear > 0)
   where x.x = 201 and x.y = 100 and x.status = 'running';
  assert a = b and (a->'done'->>0)::bigint > 10000000000, 'U06, U07: ' || a::text || ' / ' || b::text;
  perform pg_temp.sound();

  -- Q01: materials 8000, skill 7000, tools 5000 → 7400
  insert into economy.projects(settlement_id, x, y, kind, status, target_type, version, recipe) values (v_home, 0, 0, 'new', 'completed', 'hut1', 1, '[]') returning * into p;
  insert into economy.project_jobs(project_id, seq, job, min_skill, max_workers, tools, work, done, skill_work) values (p.id, 1, 'carpentry', 0, 4, 1, 1000000, 1000000, 70000000);
  insert into economy.allocations(project_id, seq, slot, resource, quality, reserved, consumed) values (p.id, 1, 'timber', 6, 8000, 1000, 1000);
  assert economy.project_quality(p.id) = 7400, 'Q01: ' || economy.project_quality(p.id);
  delete from economy.projects where id = p.id;

  -- SEC01: a stranger sees no projects, no stocks, no options and acts on nothing
  perform pg_temp.login(2);
  j := public.economy_hex(112, 100);
  assert not j ? 'options' and not j ? 'project' and not j ? 'projects' and not j ? 'stocks' and pg_temp.err('Home', 'cancel_build', '{"project":1}') = 'not_yours', 'SEC01';
  assert not has_table_privilege('authenticated', 'economy.batches', 'select') and not has_table_privilege('authenticated', 'economy.projects', 'select')
    and not has_function_privilege('authenticated', 'economy.advance(bigint,timestamptz)', 'execute') and not has_function_privilege('authenticated', 'economy.stock_set(bigint,smallint,bigint)', 'execute'), 'SEC01 rights';
  perform pg_temp.login(1);

  -- D01: housing for 250 makes a village (as before), nobody appears at once
  insert into economy.works(settlement_id, type, count) values (pg_temp.id('Second'), 'hut6', 5);
  perform pg_temp.hours(24); perform public.economy_settlement(pg_temp.id('Second'));
  assert (select level from public.settlements where name = 'Second') = 2, 'D01';
  delete from economy.works where settlement_id = pg_temp.id('Second');
  delete from public.settlements where id = v_home;
  assert not exists (select 1 from economy.batches where settlement_id = v_home) and not exists (select 1 from economy.projects where settlement_id = v_home), 'a settlement goes with all of it';
end $$;
rollback;
