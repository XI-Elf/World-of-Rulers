-- Checks for 0003_character_look.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000003', 'c@test');
set local role service_role;
select public.character_create('00000000-0000-0000-0000-000000000003', 'Ada', 'Reed', 'f', '13hhhh2hhhhhhhhh4100') as with_look;
select public.character_create('00000000-0000-0000-0000-000000000003', 'Old', 'Reed', 'm') as without_look;
do $$ begin perform public.character_create('00000000-0000-0000-0000-000000000003', 'Bad', 'Reed', 'm', 'zzz'); raise exception 'broken look accepted'; exception when check_violation then null; end $$;
do $$ begin perform public.character_create('00000000-0000-0000-0000-000000000003', 'Bad', 'Reed', 'f', '13hhhh2hhhhhhhhh4130'); raise exception 'woman with a beard accepted'; exception when check_violation then null; end $$;
reset role;
set local role anon;
do $$ begin perform public.my_characters(); raise exception 'anon must not read characters'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.character_create('00000000-0000-0000-0000-000000000003', 'X1', 'Reed', 'm'); raise exception 'anon must not create'; exception when insufficient_privilege then null; end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
do $$ begin assert (select array_agg(look order by id) from public.my_characters()) = array['13hhhh2hhhhhhhhh4100', null]; end $$;
reset role;
rollback;
