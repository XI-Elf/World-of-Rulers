-- Checks for 0011_settlement_page.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000021', 'p1@test'), ('00000000-0000-0000-0000-000000000022', 'p2@test');
insert into public.characters(user_id, name, house, sex, look) values ('00000000-0000-0000-0000-000000000021', 'Ada', 'Reed', 'f', '231'), ('00000000-0000-0000-0000-000000000022', 'Bor', 'Oak', 'm', null);
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select id, id, 'Старое имя', 100, 100, 3, '[[100,99,101,0]]' from public.characters where name = 'Ada';
create function pg_temp.code(q text) returns text language plpgsql as $$
begin execute q; return 'ok'; exception when others then return sqlerrm; end $$;
grant execute on function pg_temp.code(text) to authenticated, anon;
create temp table ids as select id from public.settlements;
grant select on ids to authenticated;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000022';
do $$ declare v jsonb := public.settlement_get((select id from ids)); begin
  assert v->>'name' = 'Старое имя' and v->>'motto' = '' and v->>'lord' = 'Ada' and v->>'house' = 'Reed' and v->>'sex' = 'f' and v->>'look' = '231', v::text;
  assert (v->>'mine')::boolean = false, 'not mine';
  assert not (v ? 'user_id'), 'no account ids';
  assert public.settlement_get(-1) is null;
  assert pg_temp.code(format('select public.settlement_edit(%s, ''Bor Town'', '''')', (select id from ids))) = 'edit: gone', 'only the owner edits';
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';
do $$ declare s bigint := (select id from ids); begin
  assert (public.settlement_get(s)->>'mine')::boolean, 'mine';
  -- the old name breaks the rule, but kept unchanged it may stay while the motto changes
  assert pg_temp.code(format('select public.settlement_edit(%s, ''Старое имя'', ''  Per aspera  '')', s)) = 'ok';
  assert public.settlement_get(s)->>'motto' = 'Per aspera', 'motto trimmed';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''Новое'', '''')', s)) = 'edit: bad_name';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''Reed  Hill'', '''')', s)) = 'edit: bad_name', 'double space';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''Reed'', ''%s'')', s, repeat('a', 81))) = 'edit: bad_motto';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''Reed'', E''a\nb'')', s)) = 'edit: bad_motto';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''O''''Reed Hill'', ''Вперёд и выше!'')', s)) = 'ok';
  assert public.settlement_get(s)->>'name' = 'O''Reed Hill' and public.settlement_get(s)->>'motto' = 'Вперёд и выше!';
  -- the shape of the shield (0021): Italian; the other shapes are locked for now
  assert public.settlement_get(s)->>'shield' = 'italian';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''O''''Reed Hill'', '''', ''italian'')', s)) = 'ok';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''O''''Reed Hill'', '''', ''german'')', s)) = 'edit: bad_shield';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''O''''Reed Hill'', '''', ''round'')', s)) = 'edit: bad_shield';
  assert pg_temp.code(format('select public.settlement_edit(%s, ''O''''Reed Hill'', '''')', s)) = 'ok' and public.settlement_get(s)->>'shield' = 'italian';
end $$;
reset role;
set local role anon;
do $$ begin assert pg_temp.code('select public.settlement_get(1)') like 'permission denied for function settlement_get%', 'guests do not read'; end $$;
reset role;
rollback;
\echo settlement_page_test: ok
