-- The hourglass on the pawn (migration `pawn_works`) with pauses, tools and repairs of `construction_works`; needs both, in any order (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
\ir fixture_goods.inc.sql
select set_config('test.space', 'true', true); -- here the space is what is checked
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000061', 'h1@test'), ('00000000-0000-0000-0000-000000000062', 'h2@test');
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
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; perform pg_temp.past(d);
end $$;
create function pg_temp.stand(p_x int, p_y int) returns void language sql as $$
  insert into public.pawns(character_id, x, y) values (pg_temp.lord(), p_x, p_y) on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null $$;
create function pg_temp.walk(p_x int, p_y int) returns text language plpgsql as $$ begin perform pg_temp.stand(p_x, p_y); return 'went'; exception when others then return sqlerrm; end $$;
create function pg_temp.act(p text, p_action text, p_args jsonb) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.id(p), p_action, p_args, gen_random_uuid()); end $$;
create function pg_temp.err(p text, p_action text, p_args jsonb) returns text language plpgsql as $$
begin perform pg_temp.act(p, p_action, p_args); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.at(p_type text, p_x int, p_y int) returns jsonb language sql as $$ select jsonb_build_object('type', p_type, 'x', p_x, 'y', p_y) $$;
create function pg_temp.qty(p text) returns numeric[] language sql as $$ select array_agg(s.qty / 1000.0 order by r.id) from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = pg_temp.id('Home') and r.code = any (string_to_array(p, ',')) $$;
create function pg_temp.fits(p_x int, p_y int) returns text language sql as $$ select coalesce(string_agg(v, ',' order by o), '') from jsonb_array_elements_text(public.economy_hex(p_x, p_y)->'fits') with ordinality f(v, o) where v not like 'street\_%' $$; -- streets: streets_test.sql
create function pg_temp.sound(p text) returns void language plpgsql as $$
begin
  assert not exists (select 1 from economy.audit()), p || ': ' || (select string_agg(v, '; ') from economy.audit() v);
  assert (select value from economy.report() where what = 'gap') = 0, p || ': money';
end $$;

create function pg_temp.look(p text default 'Home') returns jsonb language sql as $$ select public.economy_settlement(pg_temp.id(p)) $$;
-- what there is of a good, set aside or not
create function pg_temp.all_of(p text) returns numeric language sql as $$ select coalesce(sum(b.qty), 0) / 1000.0 from economy.batches b join economy.resources r on r.id = b.resource where b.settlement_id = pg_temp.id('Home') and r.code = p $$;
-- what takes up space in Home, and the space itself, m³
create function pg_temp.used() returns numeric language sql as $$ select economy.filled(s.id) / 1e9 from economy.storages s where s.settlement_id = pg_temp.id('Home') and s.kind = 'reserve' $$;
create function pg_temp.space() returns numeric language sql as $$ select economy.space(pg_temp.id('Home')) / 1e9 $$;
create function pg_temp.fresh() returns void language sql as $$ update economy.units set energy = 120000, tools = '{300000}' $$;
create function pg_temp.site(p text default 'Home') returns jsonb language sql as $$ select jsonb_build_object('n', max(id)) from economy.sites where settlement_id = pg_temp.id(p) $$;

create function pg_temp.works() returns int language sql as $$ select (public.my_pawns()->0->>'works')::int $$;
create function pg_temp.seq() returns bigint language sql as $$ select (public.pawns_map()->>'seq')::bigint $$;
do $$
declare v_home bigint := pg_temp.id('Home'); n bigint;
begin
  if to_regprocedure('private.pawn_works_left(bigint)') is null then raise notice 'no pawn_works here: skipped'; return; end if;
  perform pg_temp.login(1); insert into public.domain_cells(x, y, settlement_id) select gx, gy, v_home from generate_series(84, 116) gx, generate_series(84, 116) gy;
  perform public.economy_open(v_home, '{"arable":900,"forest":80}'); perform public.economy_ground(v_home, (select jsonb_agg(jsonb_build_array(84 + i, 84, repeat('1', 33))) from generate_series(0, 32) i));
  perform pg_temp.stand(105, 105); assert pg_temp.works() is null, 'free'; n := pg_temp.seq();
  perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 105, 105)); assert pg_temp.works() = 36000 and pg_temp.seq() > n, 'builds'; n := pg_temp.seq();
  perform pg_temp.hours(1); perform pg_temp.act('Home', 'pause', pg_temp.site()); assert pg_temp.works() is null and pg_temp.seq() > n, 'a pause takes it off, the others are told'; n := pg_temp.seq();
  perform pg_temp.act('Home', 'resume', '{"x":105,"y":105}'); assert pg_temp.works() = 32400 and pg_temp.seq() > n, 'goes on';
  update economy.units set tools = '{}'; perform economy.plan((pg_temp.site()->>'n')::bigint); assert pg_temp.works() is null, 'no tool: no work'; perform pg_temp.act('Home', 'equip', '{}'); assert pg_temp.works() = 32400, 'a tool';
  perform pg_temp.hours(9); assert pg_temp.works() is null, 'over, nobody has looked yet'; perform pg_temp.look(); assert pg_temp.works() is null, 'over';
  update economy.places set condition = 8000, condition_day = economy.day_at(now()) where x = 105; update economy.units set energy = 120000;
  perform pg_temp.act('Home', 'repair', '{"x":105,"y":105}'); assert pg_temp.works() between 7200 and 7210, 'a repair'; n := pg_temp.seq();
  perform pg_temp.act('Home', 'cancel_build', pg_temp.site()); assert pg_temp.works() is null and pg_temp.seq() > n, 'cancelled';
  -- a paused construction does not count for a lord who works on another one
  perform pg_temp.stand(106, 106); perform pg_temp.act('Home', 'build', pg_temp.at('yard', 106, 106)); perform pg_temp.act('Home', 'pause', pg_temp.site()); perform pg_temp.stand(107, 107); assert pg_temp.works() is null;
  perform pg_temp.act('Home', 'build', pg_temp.at('yard', 107, 107)); assert pg_temp.works() = 6600, 'the other one'; perform pg_temp.sound('hourglass');
end $$;
rollback;
\echo works_hourglass: ok
