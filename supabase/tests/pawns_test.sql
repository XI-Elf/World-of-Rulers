-- Checks for 0009_pawns.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000021', 'p1@test'), ('00000000-0000-0000-0000-000000000022', 'p2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000021', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000021', 'Ari', 'Reed', 'm', '2bb'),
  ('00000000-0000-0000-0000-000000000022', 'Bor', 'Oak', 'm', '2cc');
create function pg_temp.code(q text) returns text language plpgsql as $$
begin execute q; return 'ok'; exception when others then return sqlerrm; end $$;
grant execute on function pg_temp.code(text) to authenticated;
create function pg_temp.id(p_name text) returns bigint language sql security definer as $$ select id from public.characters where name = p_name $$;
grant execute on function pg_temp.id(text) to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
do $$ declare m jsonb; r jsonb; seq0 bigint; begin
  m := public.my_pawns();
  assert jsonb_array_length(m) = 2 and m->0->>'x' is null, 'not on the map before the first move: ' || m::text;
  seq0 := (public.pawns_map()->>'seq')::bigint;
  r := public.pawn_move(pg_temp.id('Ada'), 100, 200);
  assert r = '{"x": 100, "y": 200, "slot": 0}'::jsonb, 'the centre first: ' || r::text;
  r := public.pawn_move(pg_temp.id('Ari'), 100, 200);
  assert (r->>'slot')::int = 1, 'the next free place: ' || r::text;
  r := public.pawn_move(pg_temp.id('Ada'), 100, 200, 5);
  assert (r->>'slot')::int = 5, 'a place inside the cell';
  r := public.pawn_move(pg_temp.id('Ari'), 100, 200, 5);
  assert (r->>'slot')::int = 5, 'pawns may share a place';
  assert pg_temp.code(format('select public.pawn_move(%s, 1, 1)', pg_temp.id('Bor'))) = 'pawn: not_yours';
  assert pg_temp.code(format('select public.pawn_move(%s, 6000, 1)', pg_temp.id('Ada'))) = 'pawn: outside';
  assert pg_temp.code(format('select public.pawn_move(%s, 1, 1, 7)', pg_temp.id('Ada'))) = 'pawn: bad_slot';
  m := public.pawns_map(100, 200, 5);
  assert jsonb_array_length(m->'pawns') = 2 and (m->'pawns'->0->>'mine')::boolean, m::text;
  assert m::text not like '%00000000-0000%', 'account ids are not shown';
  assert jsonb_array_length(public.pawns_map(300, 300, 5)->'pawns') = 0;
  assert (select count(*) from public.world_actions_since(seq0) a where a.kind = 'pawn.move') = 4, 'every move is in the shared log';
  assert (select a.payload->>'fx' from public.world_actions_since(seq0) a order by a.id desc limit 1) = '100', 'the log keeps where it came from';
end $$;
do $$ begin perform count(*) from public.pawns; raise exception 'table open'; exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000022', true);
do $$ declare m jsonb := public.pawns_map(); begin
  assert jsonb_array_length(m->'pawns') = 2 and not (m->'pawns'->0->>'mine')::boolean, 'other players see the pawns';
  assert jsonb_array_length(public.my_pawns()) = 1;
end $$;
reset role;
set local role anon;
do $$ begin perform public.pawns_map(); raise exception 'guests must not read'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.pawn_move(1, 1, 1); raise exception 'guests must not move'; exception when insufficient_privilege then null; end $$;
reset role;
delete from public.characters where name = 'Ada';
do $$ begin assert (select count(*) from public.pawns) = 1, 'a deleted character leaves the map'; end $$;
rollback;
