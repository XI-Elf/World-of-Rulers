-- Old saves for the upgrade check of `construction_system` (M01): made by the functions of the migrations before it, as
-- players made them. tools/sqltest.sh --upgrade 20270101075549 supabase/tests/upgrade/construction_system_seed.sql supabase/tests/upgrade/construction_system_check.sql
\set ON_ERROR_STOP 1
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000081', 'u1@test'), ('00000000-0000-0000-0000-000000000082', 'u2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000081', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000082', 'Bor', 'Oak', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Home', 100), ('Bor', 'Away', 200)) v(lord, name, x) join public.characters c on c.name = v.lord;
insert into public.domain_cells(x, y, settlement_id) select gx, gy, s.id from public.settlements s, generate_series(s.x - 16, s.x + 16) gx, generate_series(84, 116) gy;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000008' || p, false) $$;
create function pg_temp.hours(h numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (h * 3600)::float8);
begin
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; update economy.sites set starts_at = starts_at - d, ends_at = ends_at - d;
  update public.cell_events set at = at - d;
end $$;
create function pg_temp.stand(p_x int, p_y int) returns void language sql as $$
  insert into public.pawns(character_id, x, y) select id, p_x, p_y from public.characters where user_id = auth.uid() on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null $$;
create function pg_temp.act(p text, p_action text, p_args jsonb) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.id(p), p_action, p_args, gen_random_uuid()); end $$;
do $$
declare s text; j jsonb;
begin
  for s in select unnest(array['Home', 'Away']) loop
    perform public.economy_open(pg_temp.id(s), '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}');
    perform public.economy_ground(pg_temp.id(s), (select jsonb_agg(jsonb_build_array(z.y - 16 + i, z.x - 16, repeat('1', 33))) from generate_series(0, 32) i, public.settlements z where z.name = s));
  end loop;
  -- Home: a hut, finished; its next stage begun an hour ago; a cancelled one that gave back parts of pieces
  perform pg_temp.login(1);
  perform pg_temp.stand(101, 100); perform pg_temp.act('Home', 'build', '{"type":"hut1","x":101,"y":100}'); perform pg_temp.hours(10.01); perform public.economy_settlement(pg_temp.id('Home'));
  perform pg_temp.stand(102, 100); j := pg_temp.act('Home', 'build', '{"type":"hut1","x":102,"y":100}'); perform pg_temp.hours(2.5);
  perform pg_temp.act('Home', 'cancel_build', jsonb_build_object('n', j->'sites'->0->'id'));
  perform pg_temp.stand(101, 100); perform pg_temp.act('Home', 'build', '{"type":"hut2","x":101,"y":100}'); perform pg_temp.hours(1);
  -- Away: a new hut under construction, two hours in
  perform pg_temp.login(2);
  perform pg_temp.stand(203, 100); perform pg_temp.act('Away', 'build', '{"type":"hut1","x":203,"y":100}'); perform pg_temp.hours(2);
  perform economy.sync(pg_temp.id('Home')); perform economy.sync(pg_temp.id('Away'));
end $$;
-- what the check compares with
create table public.upgrade_before as select settlement_id, resource, qty from economy.stocks;
create table public.upgrade_sites as select id, settlement_id, type, was, starts_at, ends_at from economy.sites;
