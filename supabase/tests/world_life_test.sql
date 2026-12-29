-- Checks for the world_life migration (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
delete from auth.users;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test');
insert into public.players(user_id) values ('00000000-0000-0000-0000-00000000000a');
insert into public.characters(user_id, name, house, sex, created_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Helga', 'Bauglir', 'f', now() - interval '2 days'),
  ('00000000-0000-0000-0000-00000000000a', 'Hrolf', 'Bauglir', 'm', now() - interval '1 day');
insert into public.settlements(character_id, name, x, y, land, runs)
  select id, 'Bauglirstead', 10, 10, 19, '[]'::jsonb from public.characters where name = 'Helga';
set local role anon;
do $$ begin
  assert public.world_life() -> 'lords' -> 0 ->> 'name' = 'Hrolf', 'newest lord first';
  assert jsonb_array_length(public.world_life() -> 'lords') = 2, 'all lords';
  assert jsonb_array_length(public.world_life(1) -> 'lords') = 1, 'limit';
  assert public.world_life() -> 'domains' = 'null'::jsonb, 'a guest sees no domains';
  assert not (public.world_life() -> 'lords' -> 0 ? 'user_id'), 'no account ids';
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
do $$ begin
  assert public.world_life() -> 'domains' -> 0 ->> 'name' = 'Bauglirstead', 'domain listed';
  assert public.world_life() -> 'domains' -> 0 ->> 'lord' = 'Helga', 'its lord';
  assert public.world_life() -> 'domains' -> 0 ->> 'house' = 'Bauglir', 'its house';
end $$;
reset role;
rollback;
