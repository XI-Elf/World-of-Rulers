-- Checks for 20261226113426_armorial.sql and 20261226114142_house_titles.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
delete from auth.users;
insert into auth.users(id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test'), ('00000000-0000-0000-0000-00000000000b', 'b@test');
insert into public.players(user_id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.characters(user_id, name, house, sex) values
  ('00000000-0000-0000-0000-00000000000a', 'Helga', 'Bauglir', 'f'),
  ('00000000-0000-0000-0000-00000000000a', 'Hrolf', 'Bauglir', 'm'),
  ('00000000-0000-0000-0000-00000000000b', 'Ann', 'Ash', 'f');
insert into public.settlements(character_id, name, x, y, land, runs)
  select id, 'Bauglirstead', 10, 10, 19, '[]'::jsonb from public.characters where name = 'Helga';
set local role anon;
do $$ begin
  assert jsonb_array_length(public.houses_list()) = 2, 'two houses';
  assert public.houses_list() -> 0 ->> 'house' = 'Ash', 'by name';
  assert (public.houses_list() -> 1 ->> 'members')::int = 2, 'members counted';
  assert public.houses_list() -> 1 -> 'domains' = 'null'::jsonb, 'a guest sees no domains';
  assert public.house_page('bauglir') ->> 'house' = 'Bauglir', 'any letter case';
  assert public.house_page('Nobody') is null, 'no such house';
  assert public.house_page('Bauglir') ? 'founded', 'founded date';
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
do $$ begin
  assert (public.houses_list() -> 1 ->> 'domains')::int = 1, 'domains counted';
  assert (public.houses_list() -> 1 ->> 'mine')::boolean, 'own house';
  assert jsonb_array_length(public.house_page('Bauglir') -> 'domains') = 1, 'domain listed';
  assert public.house_page('Bauglir') -> 'domains' -> 0 ->> 'lord' = 'Helga', 'lord of the domain';
  assert public.lord_page((select id from public.characters where name = 'Helga')) -> 'settlements' -> 0 ? 'id', 'domain id on the lord page';
end $$;
reset role;
rollback;
