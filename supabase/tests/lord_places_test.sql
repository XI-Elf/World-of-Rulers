-- Checks for 0007_lord_places.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000021', 'l1@test'), ('00000000-0000-0000-0000-000000000022', 'l2@test'), ('00000000-0000-0000-0000-000000000023', 'l3@test');
insert into public.characters(user_id, name, house, sex) values ('00000000-0000-0000-0000-000000000021', 'Ada', 'Reed', 'f'), ('00000000-0000-0000-0000-000000000022', 'Bor', 'Oak', 'm');
create function pg_temp.code(q text) returns text language plpgsql as $$
begin execute q; return 'ok'; exception when others then return sqlerrm; end $$;

-- the same road as in tests/march.test.mjs: every direction from an even and an odd row, all three costs
do $$
declare c record;
begin
  c := private.lord_cell(10, 10, 'abcdefbagm', 0); assert (c.x, c.y) = (10, 10);
  c := private.lord_cell(10, 10, 'abcdefbagm', 23.9); assert (c.x, c.y) = (10, 10), 'not there yet';
  c := private.lord_cell(10, 10, 'abcdefbagm', 24); assert (c.x, c.y) = (11, 10);
  c := private.lord_cell(10, 10, 'abcdefbagm', 24 * 2); assert (c.x, c.y) = (11, 11);
  c := private.lord_cell(10, 10, 'abcdefbagm', 24 * 6); assert (c.x, c.y) = (10, 10), 'a full circle';
  c := private.lord_cell(10, 10, 'abcdefbagm', 24 * 9); assert (c.x, c.y) = (11, 11), 'rough ground takes two';
  c := private.lord_cell(10, 10, 'abcdefbagm', 24 * 10); assert (c.x, c.y) = (12, 11);
  c := private.lord_cell(10, 10, 'abcdefbagm', 24 * 13); assert (c.x, c.y) = (12, 11), 'water takes four';
  c := private.lord_cell(10, 10, 'abcdefbagm', 1e9); assert (c.x, c.y) = (13, 11), 'the end of the road';
end $$;

set local role service_role;
do $$
declare u1 uuid := '00000000-0000-0000-0000-000000000021'; r text;
begin
  assert pg_temp.code('select public.lord_march(''00000000-0000-0000-0000-000000000021'', 1, 1, ''a'')') = 'march: no_place';
  assert pg_temp.code('select public.lord_appear(''00000000-0000-0000-0000-000000000023'', 1, 1)') = 'march: no_lord';
  perform public.lord_appear(u1, 10, 10);
  assert pg_temp.code('select public.lord_appear(''00000000-0000-0000-0000-000000000021'', 50, 50)') = 'march: placed', 'appearing works once';
  assert pg_temp.code('select public.lord_march(''00000000-0000-0000-0000-000000000021'', 11, 10, ''a'')') = 'march: moved';
  assert pg_temp.code('select public.lord_march(''00000000-0000-0000-0000-000000000021'', 10, 10, ''xyz'')') like '%check%';
  perform public.lord_march(u1, 10, 10, 'aaaa');
  -- founding places a lord who is not on the map and does not move one who is
  perform public.settlement_found('00000000-0000-0000-0000-000000000022', 500, 100, 'Home', '[[100,499,501,0]]');
  perform public.settlement_found(u1, 700, 100, 'Reeds', '[[100,699,701,0]]');
end $$;
reset role;
do $$ begin
  assert (select (x, y) = (500, 100) from public.lord_places p join public.characters c on c.id = p.character_id where c.name = 'Bor');
  assert (select x from public.lord_places p join public.characters c on c.id = p.character_id where c.name = 'Ada') = 10;
end $$;
update public.lord_places set started_at = now() - interval '50 seconds' where x = 10;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
do $$ declare me jsonb := public.lord_me(); begin
  assert me->>'name' = 'Ada' and me->'place'->>'path' = 'aaaa' and (me->'place'->>'sec')::numeric = 50, me::text;
  assert jsonb_array_length(me->'settlements') = 1 and (me->'settlements'->0->>'founder')::boolean, me::text;
  assert me::text not like '%00000000-0000%', 'account ids are not shown';
  assert (select count(*) from public.lords_here(10, 10)) = 0 and (select mine from public.lords_here(12, 10)), 'on the way';
  assert (select name from public.lords_here(500, 100)) = 'Bor' and not (select mine from public.lords_here(500, 100));
  perform public.lord_stop();
  me := public.lord_me();
  assert (me->'place'->>'x')::int = 12 and me->'place'->>'path' = '', me::text;
end $$;
do $$ begin perform public.lord_march('00000000-0000-0000-0000-000000000021', 12, 10, 'a'); raise exception 'march open'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.lord_appear('00000000-0000-0000-0000-000000000021', 12, 10); raise exception 'appear open'; exception when insufficient_privilege then null; end $$;
do $$ begin perform count(*) from public.lord_places; raise exception 'table open'; exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000023', true);
do $$ begin assert public.lord_me() is null, 'no lord'; end $$;
reset role;
create temp table ada as select id from public.characters where name = 'Ada';
grant select on ada to anon, authenticated;
set local role authenticated;
do $$ declare p jsonb := public.lord_page((select id from ada)); begin
  assert p->>'name' = 'Ada' and not (p->>'mine')::boolean and jsonb_array_length(p->'settlements') = 1, p::text;
  assert not p ? 'place' and length(p->>'created_at') = 10 and p::text not like '%00000000-0000%', p::text;
  assert public.lord_page(-1) is null;
end $$;
reset role;
set local role anon;
do $$ begin perform public.lords_here(1, 1); raise exception 'guests must not read'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.lord_me(); raise exception 'guests must not read'; exception when insufficient_privilege then null; end $$;
do $$ declare p jsonb; begin
  perform set_config('request.jwt.claim.sub', '', true);
  p := public.lord_page((select id from ada));
  assert p->>'name' = 'Ada' and p->'settlements' = 'null'::jsonb, 'a guest does not see the settlements';
end $$;
reset role;
rollback;
