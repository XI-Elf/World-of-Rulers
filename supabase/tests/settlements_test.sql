-- Checks for 0006_settlements.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000011', 's1@test'), ('00000000-0000-0000-0000-000000000012', 's2@test'), ('00000000-0000-0000-0000-000000000013', 's3@test');
insert into public.characters(user_id, name, house, sex) values ('00000000-0000-0000-0000-000000000011', 'Ada', 'Reed', 'f'), ('00000000-0000-0000-0000-000000000012', 'Bor', 'Oak', 'm');
create function pg_temp.code(q text) returns text language plpgsql as $$
begin execute q; return 'ok'; exception when others then return sqlerrm; end $$;
-- the lord's pawn must stand on the cell (0010_settle_needs_pawn.sql): put it there
create function pg_temp.at(p_name text, p_x int, p_y int) returns void language sql security definer as $$
  insert into public.pawns(character_id, x, y) select id, p_x, p_y from public.characters where name = p_name
  on conflict (character_id) do update set x = excluded.x, y = excluded.y $$;
grant execute on function pg_temp.at(text, int, int) to service_role;
do $$ begin
  assert private.cell_distance(10, 10, 58, 10) = 48, 'distance in a row';
  assert abs(private.cell_distance(10, 10, 10, 11) - 1) < 1e-9, 'distance to the next row';
end $$;

set local role service_role;
do $$
declare u1 text := '''00000000-0000-0000-0000-000000000011'''; u2 text := '''00000000-0000-0000-0000-000000000012'''; u3 text := '''00000000-0000-0000-0000-000000000013''';
  f text := 'select public.settlement_found(%s, %s, %s, ''Home'', ''%s'')'; r text;
begin
  perform pg_temp.at('Ada', 100, 101);
  assert pg_temp.code('select public.settlement_site(''00000000-0000-0000-0000-000000000011'', 100, 100)') = 'settle: away', 'the lord stands elsewhere';
  perform pg_temp.at('Ada', 100, 100);
  assert public.settlement_site('00000000-0000-0000-0000-000000000011', 100, 100) = '[]'::jsonb;
  assert pg_temp.code(format(f, u3, 100, 100, '[[100,99,101,0]]')) = 'settle: no_lord';
  assert pg_temp.code(format(f, u1, 100, 100, '[[100,101,103,0]]')) = 'bad domain', 'the centre must be in the domain';
  r := pg_temp.code(format(f, u1, 100, 100, '[[100,98,102,0],[101,98,101,0],[102,98,99,1]]')); assert r = 'ok', r;
  perform pg_temp.at('Ada', 300, 100);
  assert pg_temp.code(format(f, u1, 300, 100, '[[100,300,300,0]]')) = 'settle: wait', '24 hours';
  perform pg_temp.at('Bor', 147, 100);
  assert pg_temp.code(format(f, u2, 147, 100, '[[100,147,147,0]]')) = 'settle: near', '47 yin';
  perform pg_temp.at('Bor', 148, 100);
  assert pg_temp.code(format(f, u2, 148, 100, '[[100,102,148,0]]')) = 'settle: busy', 'a cell has one owner';
  assert jsonb_array_length(public.settlement_site('00000000-0000-0000-0000-000000000012', 100 + 48, 100)) = 0;
  r := pg_temp.code(format(f, u2, 148, 100, '[[100,140,150,0]]')); assert r = 'ok', '48 yin is enough: ' || r;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.settlements) = 2, 'failed attempts leave nothing';
  assert (select count(*) from public.domain_cells d join public.settlements s on s.id = d.settlement_id where s.x = 100) = 11;
  assert (select land from public.settlements where x = 100) = 9, 'water is not counted';
  assert (select name from public.settlements where x = 100) = 'Reedstead', 'first domain: house + stead (0008)';
  assert (select name from public.settlements where x = 148) = 'Oakstead';
end $$;
-- up to 5 settlements
update public.settlements set founded_at = now() - interval '25 hours';
insert into public.settlements(character_id, name, x, y, land, runs) select character_id, 'S' || g, 1000 * g, 5, 1, '[]' from public.settlements, generate_series(1, 4) g where x = 100;
set local role service_role;
do $$ begin perform pg_temp.at('Ada', 300, 300); perform pg_temp.at('Bor', 300, 300); end $$;
do $$ begin assert pg_temp.code('select public.settlement_site(''00000000-0000-0000-0000-000000000011'', 300, 300)') = 'settle: limit'; end $$;
do $$ begin assert pg_temp.code('select public.settlement_site(''00000000-0000-0000-0000-000000000012'', 300, 300)') = 'ok', 'after 24 hours'; end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
do $$ declare m jsonb := public.settlements_map(110, 100, 60); me jsonb := public.settlement_me(); begin
  assert (m->>'total')::int = 6 and jsonb_array_length(m->'settlements') = 2, m::text;
  assert (m->'settlements'->0->>'mine')::boolean and not (m->'settlements'->1->>'mine')::boolean;
  assert m::text not like '%00000000-0000%', 'account ids are not shown';
  assert jsonb_array_length(public.settlements_map()->'settlements') = 6;
  assert (me->>'count')::int = 5 and (me->>'limit')::int = 5 and (me->>'lord')::boolean, me::text;
  assert me->'first_name' = 'null'::jsonb, 'the first domain is already founded';
end $$;
do $$ begin perform public.settlement_found('00000000-0000-0000-0000-000000000011', 1, 1, 'X1', '[[1,1,1,0]]'); raise exception 'a player must not found directly'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.settlement_site('00000000-0000-0000-0000-000000000011', 1, 1); raise exception 'site open'; exception when insufficient_privilege then null; end $$;
do $$ begin perform count(*) from public.settlements; raise exception 'table open'; exception when insufficient_privilege then null; end $$;
do $$ begin perform count(*) from public.domain_cells; raise exception 'table open'; exception when insufficient_privilege then null; end $$;
reset role;
set local role anon;
do $$ begin perform public.settlements_map(); raise exception 'guests must not read'; exception when insufficient_privilege then null; end $$;
reset role;
-- an account that is deleted gives its land back
delete from auth.users where id = '00000000-0000-0000-0000-000000000011';
do $$ begin assert (select count(*) from public.settlements) = 1; assert not exists (select 1 from public.domain_cells where x < 130); end $$;
rollback;
