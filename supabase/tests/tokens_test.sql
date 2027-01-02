-- Жетоны и ускорение (миграция tokens, docs/tokens.md). Тестовая база с заглушкой auth, см. README «Аккаунты».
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
create function pg_temp.rush(p_kind text, p_ref bigint, p_min int, p_cmd uuid default gen_random_uuid()) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.tokens_rush(p_kind, p_ref, p_min, p_cmd); end $$;
create function pg_temp.rush_err(p_kind text, p_ref bigint, p_min int) returns text language plpgsql as $$
begin perform pg_temp.rush(p_kind, p_ref, p_min); return 'none'; exception when others then return replace(sqlerrm, 'tokens: ', ''); end $$;
create function pg_temp.bal() returns bigint language sql as $$ select (public.tokens_me()->>'balance')::bigint $$;
do $$
declare v_home bigint := pg_temp.id('Home'); v_second bigint := pg_temp.id('Second'); n bigint; r jsonb; v_cmd uuid := gen_random_uuid(); v_at timestamptz; v_cart bigint;
begin
  assert not has_function_privilege('authenticated', 'private.tokens_grant(uuid, bigint, text)', 'execute'), 'players can not grant themselves tokens';
  assert has_function_privilege('authenticated', 'public.tokens_rush(text, bigint, integer, uuid)', 'execute') and not has_function_privilege('anon', 'public.tokens_me()', 'execute');
  perform pg_temp.login(1); insert into public.domain_cells(x, y, settlement_id) select gx, gy, v_home from generate_series(84, 116) gx, generate_series(84, 116) gy;
  perform public.economy_open(v_home, '{"arable":900,"forest":80}'); perform public.economy_ground(v_home, (select jsonb_agg(jsonb_build_array(84 + i, 84, repeat('1', 33))) from generate_series(0, 32) i));
  assert pg_temp.bal() = 0, 'none at first';
  perform pg_temp.stand(105, 105); perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 105, 105)); n := (pg_temp.site()->>'n')::bigint;
  assert pg_temp.works() = 36000, 'ten hours';
  assert pg_temp.rush_err('site', n, 10) = 'few', 'no tokens';
  assert private.tokens_grant(auth.uid(), 1000) = 1000;
  assert pg_temp.rush_err('site', n, 0) = 'bad_request' and pg_temp.rush_err('tower', n, 5) = 'bad_request';
  -- an hour: 60 tokens, the end an hour nearer, the work is done as if the hour had passed
  r := pg_temp.rush('site', n, 60, v_cmd);
  assert (r->>'spent')::int = 60 and (r->>'balance')::int = 940 and not (r->>'done')::boolean, r::text;
  assert pg_temp.works() between 32399 and 32400, 'an hour less: ' || pg_temp.works();
  assert (select sum(done) / sum(work * 1000000.0) from economy.jobs where site_id = n) between 0.099 and 0.101, 'a tenth done';
  r := pg_temp.rush('site', n, 60, v_cmd); assert (r->>'again')::boolean and pg_temp.bal() = 940 and pg_temp.works() between 32399 and 32400, 'the same command twice: once';
  perform pg_temp.sound('an hour');
  -- another player can not
  perform pg_temp.login(2); assert private.tokens_grant(auth.uid(), 5) = 5 and pg_temp.rush_err('site', n, 1) = 'gone', 'not yours'; perform pg_temp.login(1);
  -- to the end: whole minutes, rounded up
  r := pg_temp.rush('site', n, null);
  assert (r->>'spent')::int = 540 and (r->>'balance')::int = 400 and (r->>'done')::boolean and (r->>'left')::int = 0, r::text;
  assert not exists (select 1 from economy.sites where id = n) and (select type from economy.places where x = 105 and y = 105) = 'hut1' and pg_temp.works() is null, 'built';
  assert (select count(*) from economy.history where settlement_id = v_home and done) = 1, 'in the history';
  assert pg_temp.rush_err('site', n, 1) = 'gone', 'over';
  perform pg_temp.sound('built');
  -- more minutes than are left: only what is left is paid
  perform pg_temp.stand(106, 106); perform pg_temp.act('Home', 'build', pg_temp.at('yard', 106, 106)); n := (pg_temp.site()->>'n')::bigint;
  perform pg_temp.hours(0.5); perform pg_temp.look();
  r := pg_temp.rush('site', n, 100000); assert (r->>'spent')::int = ceil((6600 - 1800) / 60.0) and (r->>'done')::boolean, r::text;
  -- a paused construction has no end
  update economy.units set energy = 120000; perform pg_temp.stand(107, 107); perform pg_temp.act('Home', 'build', pg_temp.at('yard', 107, 107)); n := (pg_temp.site()->>'n')::bigint;
  perform pg_temp.act('Home', 'pause', pg_temp.site()); assert pg_temp.rush_err('site', n, 5) = 'stands', 'paused';
  perform pg_temp.act('Home', 'cancel_build', pg_temp.site()); perform pg_temp.sound('paused');
  -- rest comes into the minutes: a long work with rest, the tokens pay the rest too
  update economy.units set energy = 30000; perform pg_temp.stand(108, 108); perform pg_temp.act('Home', 'build', pg_temp.at('yard', 108, 108)); n := (pg_temp.site()->>'n')::bigint;
  v_at := (select ends_at from economy.sites where id = n);
  perform private.tokens_grant(auth.uid(), 1000);
  r := pg_temp.rush('site', n, 30); assert abs(extract(epoch from (select ends_at from economy.sites where id = n) - (v_at - interval '30 minutes'))) < 2, 'with rest: half an hour nearer';
  r := pg_temp.rush('site', n, null); assert (r->>'done')::boolean; perform pg_temp.sound('rest');
  -- a march
  update public.pawns set from_x = 108, from_y = 108, path = 'aaa', x = 111, y = 108, started_at = now(), arrives_at = now() + interval '30 minutes' where character_id = pg_temp.lord();
  n := pg_temp.bal(); r := pg_temp.rush('march', pg_temp.lord(), 10);
  assert (r->>'spent')::int = 10 and pg_temp.bal() = n - 10 and (r->>'left')::int between 1199 and 1200, r::text;
  assert abs(extract(epoch from (select arrives_at - started_at from public.pawns where character_id = pg_temp.lord())) - 1800) < 0.01, 'the road is as long: it is only further along';
  assert (select at from public.cell_events where character_id = pg_temp.lord() and kind = 'arrive' and at > now()) between now() + interval '19 minutes' and now() + interval '20 minutes', 'arrives sooner';
  r := pg_temp.rush('march', pg_temp.lord(), null); assert (r->>'spent')::int = 20 and (r->>'done')::boolean, r::text;
  assert not private.pawn_walks((select p from public.pawns p where character_id = pg_temp.lord())), 'there';
  assert pg_temp.rush_err('march', pg_temp.lord(), null) = 'gone', 'has come';
  -- a cart to one's own second settlement
  perform public.economy_open(v_second, '{"arable":1}'); perform public.economy_route(v_home, v_second, 1000);
  update economy.stocks set qty = qty + 5000 where settlement_id = v_home and resource = 6;
  perform pg_temp.act('Home', 'ship', jsonb_build_object('to', v_second, 'resource', 'timber', 'n', 2));
  select id into v_cart from economy.shipments order by id desc limit 1;
  v_at := (select arrives_at from economy.shipments where id = v_cart);
  r := pg_temp.rush('cart', v_cart, 1); assert (select arrives_at from economy.shipments where id = v_cart) = v_at - interval '1 minute'
    and (select due_at from economy.events where settlement_id = v_second and kind = 'goods') = v_at - interval '1 minute', 'a minute sooner';
  r := pg_temp.rush('cart', v_cart, null); assert (r->>'done')::boolean;
  assert (select sum(qty) from economy.batches where settlement_id = v_second and resource = 6 and source = 'cart') = 2000 and not exists (select 1 from economy.events where settlement_id = v_second and kind = 'goods'), 'came';
  perform pg_temp.sound('cart');
  -- the log
  assert (select count(*) from private.token_log where user_id = auth.uid() and delta < 0) = 9 and (select sum(delta) from private.token_log where user_id = auth.uid()) = pg_temp.bal(), 'every payment written down';
end $$;
rollback;
\echo tokens: ok
