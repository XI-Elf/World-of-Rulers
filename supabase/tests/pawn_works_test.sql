-- Checks for the migration `pawn_works` (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000071', 'w1@test'), ('00000000-0000-0000-0000-000000000072', 'w2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000071', 'Ada', 'Reedw', 'f', '2aa'), ('00000000-0000-0000-0000-000000000072', 'Bor', 'Oakw', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs) select c.id, c.id, 'Workhome', 100, 100, 1077, '[]' from public.characters c where c.house = 'Reedw';
insert into public.pawns(character_id, x, y) select id, 100, 100 from public.characters where house in ('Reedw', 'Oakw');
create function pg_temp.works(p_house text) returns numeric language sql as $$ select (p->>'works')::numeric from jsonb_array_elements(public.pawns_map()->'pawns') p where p->>'house' = p_house $$;
do $$
declare v_id bigint; v_lord bigint; v_home bigint; v_seq bigint;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000072', true);
  select id into v_lord from public.characters where house = 'Reedw';
  select id into v_home from public.settlements where name = 'Workhome';
  insert into economy.towns(settlement_id, day, land, cash, wealth, persons, purse) values (v_home, 0, '{}', 0, 0, 0, 0) on conflict do nothing;
  assert pg_temp.works('Reedw') is null, 'a free lord';
  v_seq := (public.pawns_map()->>'seq')::bigint;
  insert into economy.sites(settlement_id, type, lord_id, ends_at) values (v_home, 'yard', v_lord, now() + interval '110 minutes') returning id into v_id;
  assert pg_temp.works('Reedw') = 6600, 'another player sees the work';
  assert pg_temp.works('Oakw') is null, 'only the one who builds';
  assert (public.pawns_map()->>'next')::numeric <= 6600, 'the pages wake at the end';
  assert (public.pawns_map()->>'seq')::bigint > v_seq, 'a start is in the log';
  assert public.my_pawns()->0->>'works' is null, 'my own lord is free';
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
  assert (public.my_pawns()->0->>'works')::numeric = 6600, 'my own lord works';
  update economy.sites set ends_at = now() - interval '1 second' where id = v_id; -- over, but nobody has looked at the settlement yet
  assert pg_temp.works('Reedw') is null and public.my_pawns()->0->>'works' is null, 'finished: no hourglass';
  v_seq := (public.pawns_map()->>'seq')::bigint;
  delete from economy.sites where id = v_id;
  assert (public.pawns_map()->>'seq')::bigint = v_seq, 'the end is not news';
  insert into economy.sites(settlement_id, type, lord_id, ends_at) values (v_home, 'yard', v_lord, now() + interval '1 hour') returning id into v_id;
  v_seq := (public.pawns_map()->>'seq')::bigint;
  delete from economy.sites where id = v_id;
  assert (public.pawns_map()->>'seq')::bigint > v_seq and pg_temp.works('Reedw') is null, 'a cancel is in the log';
  -- a name the gate refuses does not stop the construction
  alter table public.characters disable trigger user;
  update public.characters set name = 'Ада' where id = v_lord;
  alter table public.characters enable trigger user;
  insert into economy.sites(settlement_id, type, lord_id, ends_at) values (v_home, 'yard', v_lord, now() + interval '1 hour');
  assert pg_temp.works('Reedw') = 3600, 'builds with a name that waits for a change';
end $$;
rollback;
\echo pawn_works: ok
