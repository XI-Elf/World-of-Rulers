-- Checks for 0005_rating_age.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
delete from auth.users;
insert into auth.users(id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test'), ('00000000-0000-0000-0000-00000000000b', 'b@test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test');
insert into public.players(user_id, last_seen) values
  ('00000000-0000-0000-0000-00000000000a', now()), ('00000000-0000-0000-0000-00000000000b', now() - interval '29 days'),
  ('00000000-0000-0000-0000-00000000000c', now() - interval '31 days');
insert into public.characters(user_id, name, house, sex, look, created_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Young', 'Reed', 'f', '2c4', now() - interval '47 hours'),
  ('00000000-0000-0000-0000-00000000000b', 'Old', 'Oak', 'm', null, now() - interval '40 days'),
  ('00000000-0000-0000-0000-00000000000c', 'Away', 'Ash', 'm', null, now() - interval '90 days');
set local role anon;
do $$ begin
  assert (select array_agg(name || ':' || place || ':' || days order by place) from public.rating_age()) = array['Old:1:40', 'Young:2:1'], 'order, whole days, away lord hidden';
  assert (select count(*) from public.rating_age(1)) = 1, 'limit';
  assert (select count(*) from public.rating_age(-5)) = 1, 'limit is at least 1';
  assert not (select bool_or(mine) from public.rating_age()), 'a guest has no lords';
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
do $$ begin
  assert (select array_agg(name || ':' || mine order by place) from public.rating_age(1)) = array['Old:false', 'Young:true'], 'own lord below the limit';
end $$;
reset role;
rollback;
