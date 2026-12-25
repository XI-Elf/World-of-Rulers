-- Checks for 0009_pawns.sql and 0013_march.sql, 0017_outer_places.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000021', 'p1@test'), ('00000000-0000-0000-0000-000000000022', 'p2@test'), ('00000000-0000-0000-0000-000000000023', 'p3@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000021', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000021', 'Ari', 'Reed', 'm', '2bb'),
  ('00000000-0000-0000-0000-000000000022', 'Bor', 'Oak', 'm', '2cc');
create function pg_temp.code(q text) returns text language plpgsql as $$
begin execute q; return 'ok'; exception when others then return sqlerrm; end $$;
create function pg_temp.id(p_name text) returns bigint language sql security definer as $$ select id from public.characters where name = p_name $$;
create function pg_temp.pawn(p_name text) returns public.pawns language sql security definer as $$ select p.* from public.pawns p where p.character_id = pg_temp.id(p_name) $$;
-- p_sec seconds pass for a walking pawn
create function pg_temp.pass(p_name text, p_sec int) returns void language sql security definer as $$
  update public.pawns set started_at = started_at - make_interval(secs => p_sec), arrives_at = arrives_at - make_interval(secs => p_sec) where character_id = pg_temp.id(p_name) $$;
grant execute on function pg_temp.code(text), pg_temp.id(text), pg_temp.pawn(text), pg_temp.pass(text, int) to anon, authenticated, service_role;

-- the same road as in tests/march.test.mjs; a stop on water (the last step, m) goes back to land
do $$
declare c record; r record;
begin
  for r in select * from (values (0::float8, 10, 10), (2.9, 10, 10), (3, 11, 10), (6, 11, 11), (3 * 6, 10, 10), (3 * 9, 11, 11), (3 * 10, 12, 11), (3 * 13, 12, 11), (1e9, 12, 11)) as t(sec, x, y) loop
    c := private.march_stop(10, 10, 'abcdefbagm', r.sec);
    assert (c.x, c.y) = (r.x, r.y), format('%s: %s', r.sec, c);
  end loop;
  c := private.march_stop(10, 10, 'ama', 3 * 5); assert (c.x, c.y) = (11, 10), 'in the river';
  c := private.march_stop(10, 10, 'ama', 3 * 6); assert (c.x, c.y) = (13, 10), 'on the other bank';
  c := private.march_stop(10, 10, '', 100); assert (c.x, c.y) = (10, 10);
  c := private.march_stop(0, 0, repeat('a', 9000), 3 * 8000); assert c.x = 8000, 'no limit of length';
end $$;

set local role service_role;
do $$
declare u1 text := '''00000000-0000-0000-0000-000000000021'''; m text := 'select public.pawn_march(%s, %s, %s, 200, ''%s'', %s, 200, 6)';
begin
  assert pg_temp.code(format(m, u1, pg_temp.id('Ada'), 100, 'aa', 102)) = 'pawn: no_place';
  assert pg_temp.code(format('select public.pawn_appear(%s, %s, 100, 200)', u1, pg_temp.id('Bor'))) = 'pawn: not_yours';
  assert pg_temp.code(format('select public.pawn_appear(%s, %s, 100, 200)', u1, pg_temp.id('Ada'))) = 'ok';
  assert pg_temp.code(format('select public.pawn_appear(%s, %s, 500, 200)', u1, pg_temp.id('Ada'))) = 'pawn: placed', 'appearing works once';
  assert pg_temp.code(format('select public.pawn_appear(%s, %s, 100, 200)', u1, pg_temp.id('Ari'))) = 'ok';
  assert (pg_temp.pawn('Ada')).slot = 0 and (pg_temp.pawn('Ari')).slot = 1, 'the centre first, then the next free place';
  assert pg_temp.code(format(m, u1, pg_temp.id('Bor'), 100, 'aa', 102)) = 'pawn: not_yours';
  assert pg_temp.code(format(m, u1, pg_temp.id('Ada'), 101, 'aa', 103)) = 'pawn: moved';
  assert pg_temp.code(format(m, u1, pg_temp.id('Ada'), 100, 'xyz', 102)) like '%pawns_path_check%';
  assert pg_temp.code(format(m, u1, pg_temp.id('Ada'), 100, 'aa', 102)) = 'ok';
  assert pg_temp.code(format(m, u1, pg_temp.id('Ada'), 102, 'aa', 104)) = 'pawn: walking', 'one walk at a time';
  -- the lord's pawn is on the way to 102: a settlement cannot be founded there yet
  assert pg_temp.code(format('select public.settlement_site(%s, 102, 200)', u1)) = 'settle: away';
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000022', true);
do $$ declare m jsonb := public.pawns_map(100, 200, 5); begin
  assert jsonb_array_length(m->'pawns') = 1 and m->'pawns'->0->>'name' = 'Ari' and not (m->'pawns'->0->>'mine')::boolean, 'a walking pawn is not on the map: ' || m::text;
  assert (m->>'next')::numeric = 6, m::text;
  assert m::text not like '%00000000-0000%', 'account ids are not shown';
  assert jsonb_array_length(public.my_pawns()) = 1 and public.my_pawns()->0->>'x' is null, 'not on the map yet';
  assert not exists (select 1 from public.world_actions_since(0) a where a.kind = 'pawn.move' and a.payload ? 'x'), 'the log does not say where a pawn goes';
  assert pg_temp.code(format('select public.pawn_stop(%s)', pg_temp.id('Ada'))) = 'pawn: not_yours';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
do $$ declare m jsonb; r jsonb; seq0 bigint; begin
  m := public.my_pawns()->0;
  assert m->'walk'->>'path' = 'aa' and (m->'walk'->>'x')::int = 100 and (m->>'x')::int = 102, m::text;
  assert public.lord_me()->'walk'->>'path' = 'aa', 'the same on the page of the lord';
  assert pg_temp.code(format('select public.pawn_move(%s, 102, 200, 3)', pg_temp.id('Ada'))) = 'pawn: walking';
  perform pg_temp.pass('Ada', 4);
  r := public.pawn_stop(pg_temp.id('Ada'));
  assert (r->>'x')::int = 101 and public.my_pawns()->0->'walk' = 'null'::jsonb, 'a cancelled walk leaves the pawn on the way: ' || r::text;
  assert (select count(*) from public.world_actions_since(0) a where a.kind = 'pawn.move') = 4, 'every order is in the shared log';
  -- within a cell: at once, only to a place of the same cell
  r := public.pawn_move(pg_temp.id('Ari'), 100, 200, 5);
  assert (r->>'slot')::int = 5, r::text;
  assert pg_temp.code(format('select public.pawn_move(%s, 300, 200, 5)', pg_temp.id('Ari'))) = 'pawn: moved', 'another cell is a walk';
  assert pg_temp.code(format('select public.pawn_move(%s, 100, 200)', pg_temp.id('Ari'))) = 'pawn: bad_slot';
  assert pg_temp.code(format('select public.pawn_move(%s, 100, 200, 19)', pg_temp.id('Ari'))) = 'pawn: bad_slot';
  r := public.pawn_move(pg_temp.id('Ari'), 100, 200, 18);
  assert (r->>'slot')::int = 18, 'the outer ring (0017): ' || r::text;
  assert pg_temp.code(format('select public.pawn_move(%s, 1, 1, 0)', pg_temp.id('Bor'))) = 'pawn: not_yours';
  assert jsonb_array_length(public.pawns_map(100, 200, 5)->'pawns') = 2 and jsonb_array_length(public.pawns_map(300, 300, 5)->'pawns') = 0;
end $$;
do $$ begin perform count(*) from public.pawns; raise exception 'table open'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.pawn_march('00000000-0000-0000-0000-000000000021', 1, 1, 1, 'a', 2, 1, 1); raise exception 'march open'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.pawn_appear('00000000-0000-0000-0000-000000000021', 1, 1, 1); raise exception 'appear open'; exception when insufficient_privilege then null; end $$;
reset role;

-- arrival: nothing runs, the pawn is simply there; then a settlement can be founded
set local role service_role;
do $$ declare u1 uuid := '00000000-0000-0000-0000-000000000021'; begin
  perform public.pawn_march(u1, pg_temp.id('Ada'), 101, 200, 'a', 102, 200, 3);
  perform pg_temp.pass('Ada', 3);
  assert public.settlement_site(u1, 102, 200) = '[]'::jsonb;
  perform public.settlement_found(u1, 102, 200, 'Home', '[[200,101,103,0]]');
  perform public.pawn_march(u1, pg_temp.id('Ada'), 102, 200, 'd', 101, 200, 3);
end $$;
reset role;

-- the page of a lord
set local role authenticated;
do $$ declare me jsonb := public.lord_me(); begin
  assert me->>'name' = 'Ada' and jsonb_array_length(me->'settlements') = 1 and (me->'settlements'->0->>'founder')::boolean, me::text;
  assert me::text not like '%00000000-0000%', 'account ids are not shown';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000023', true);
do $$ declare p jsonb := public.lord_page(pg_temp.id('Ada')); begin
  assert public.lord_me() is null, 'no lord';
  assert p->>'name' = 'Ada' and not (p->>'mine')::boolean and jsonb_array_length(p->'settlements') = 1, p::text;
  assert not p ? 'x' and not p ? 'walk' and length(p->>'created_at') = 10 and p::text not like '%00000000-0000%', p::text;
  assert public.lord_page(-1) is null;
end $$;
reset role;
set local role anon;
do $$ begin perform public.pawns_map(); raise exception 'guests must not read'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.lord_me(); raise exception 'guests must not read'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.pawn_move(1, 1, 1, 1); raise exception 'guests must not move'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.pawn_stop(1); raise exception 'guests must not stop'; exception when insufficient_privilege then null; end $$;
do $$ declare p jsonb; begin
  perform set_config('request.jwt.claim.sub', '', true);
  p := public.lord_page(pg_temp.id('Ada'));
  assert p->>'name' = 'Ada' and p->'settlements' = 'null'::jsonb, 'a guest does not see the settlements';
end $$;
reset role;
delete from public.characters where name = 'Ari';
do $$ begin assert not exists (select 1 from public.pawns where x = 100 and y = 200), 'a deleted character leaves the map'; end $$;
rollback;
