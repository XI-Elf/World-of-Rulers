-- Checks for 0014_cell_log.sql and 20261231170628_cell_log_week.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000031', 'l1@test'), ('00000000-0000-0000-0000-000000000032', 'l2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000031', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000032', 'Bor', 'Oak', 'm', '2cc');
create function pg_temp.id(p_name text) returns bigint language sql security definer as $$ select id from public.characters where name = p_name $$;
create function pg_temp.pass(p_name text, p_sec int) returns void language sql security definer as $$
  update public.pawns set started_at = started_at - make_interval(secs => p_sec), arrives_at = arrives_at - make_interval(secs => p_sec) where character_id = pg_temp.id(p_name) $$;
-- the log as player 1 or 2 reads it: «kind name, …», the newest first; '-' — it may not be read
create function pg_temp.log(p_user int, p_x int, p_y int) returns text language plpgsql as $$
declare j jsonb;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000003' || p_user, true);
  j := public.cell_log(p_x, p_y);
  if j is null then return '-'; end if;
  return coalesce((select string_agg(e->>'kind' || ' ' || (e->>'name'), ', ' order by n) from jsonb_array_elements(j) with ordinality as t(e, n)), '');
end $$;
do $$
declare u1 uuid := '00000000-0000-0000-0000-000000000031'; u2 uuid := '00000000-0000-0000-0000-000000000032'; a bigint := pg_temp.id('Ada'); b bigint := pg_temp.id('Bor'); n int;
begin
  assert pg_temp.log(1, 100, 200) = '-', 'not on the map';
  perform public.pawn_appear(u1, a, 100, 200);
  assert pg_temp.log(1, 100, 200) = 'arrive Ada' and pg_temp.log(2, 100, 200) = '-', 'only who stands there reads';
  perform public.pawn_appear(u2, b, 102, 200);

  perform public.pawn_march(u1, a, 100, 200, 'aa', 102, 200, 6);
  assert pg_temp.log(2, 102, 200) = 'arrive Bor', 'nobody learns of an arrival ahead of time: ' || pg_temp.log(2, 102, 200);
  assert pg_temp.log(1, 102, 200) = '-' and pg_temp.log(1, 100, 200) = '-', 'on the way one reads nothing';
  perform pg_temp.pass('Ada', 6);
  update public.cell_events set at = at - interval '1 minute' where character_id = b;
  assert pg_temp.log(2, 102, 200) = 'arrive Ada, arrive Bor' and pg_temp.log(1, 102, 200) = 'arrive Ada, arrive Bor', pg_temp.log(1, 102, 200);

  perform set_config('request.jwt.claim.sub', u1::text, true);
  perform public.pawn_move(a, 102, 200, 4);
  assert pg_temp.log(1, 102, 200) = 'arrive Ada, arrive Bor', 'another place in the cell is not an arrival';

  -- cancelled halfway: arrives where it stopped, not at the goal
  perform public.pawn_march(u1, a, 102, 200, 'ddd', 99, 200, 9);
  perform pg_temp.pass('Ada', 4);
  perform set_config('request.jwt.claim.sub', u1::text, true);
  perform public.pawn_stop(a);
  assert pg_temp.log(1, 101, 200) = 'arrive Ada', pg_temp.log(1, 101, 200);
  assert (select count(*) from public.cell_events where character_id = a and kind = 'depart' and ((x = 100 and y = 200) or (x = 102 and y = 200))) = 2, 'each walk leaves its hex';
  assert not exists (select 1 from public.cell_events where x = 99 and y = 200), 'the goal was not reached';
  -- cancelled at once: has not left the cell
  perform public.pawn_march(u1, a, 101, 200, 'a', 102, 200, 3);
  perform set_config('request.jwt.claim.sub', u1::text, true);
  perform public.pawn_stop(a);
  assert (select count(*) from public.cell_events where character_id = a and x = 101) = 1 and not exists (select 1 from public.cell_events where at > now()), 'turned back: no departure';

  perform public.settlement_found(u1, 101, 200, 'Home', '[[200,100,102,0]]');
  assert pg_temp.log(1, 101, 200) like '%found Ada%', pg_temp.log(1, 101, 200);
  assert public.cell_log(101, 200)::text like '%Reedstead%' and public.cell_log(101, 200)::text not like '%00000000-0000%', 'account ids are not shown';

  n := jsonb_array_length(public.cell_log(101, 200));
  insert into public.cell_events(x, y, at, kind, character_id) select 101, 200, now() - interval '1 day', 'arrive', b from generate_series(1, 80);
  insert into public.cell_events(x, y, at, kind, character_id) select 101, 200, now() - interval '8 days', 'arrive', b from generate_series(1, 5);
  assert jsonb_array_length(public.cell_log(101, 200)) = n + 80, 'the last week';
  delete from public.characters where id = b;
  assert not exists (select 1 from public.cell_events where character_id = b), 'a deleted character leaves the log';
end $$;
set local role authenticated;
do $$ begin perform public.cell_log(1, 1); end $$;
do $$ begin perform count(*) from public.cell_events; raise exception 'table open'; exception when insufficient_privilege then null; end $$;
reset role;
set local role anon;
do $$ begin perform public.cell_log(1, 1); raise exception 'guests must not read'; exception when insufficient_privilege then null; end $$;
reset role;
rollback;
