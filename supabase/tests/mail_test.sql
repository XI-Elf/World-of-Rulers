-- Checks for 0018_mail.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test'), ('00000000-0000-0000-0000-00000000000b', 'b@test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test'), ('00000000-0000-0000-0000-00000000000d', 'nolord@test');
create temp table ids as select public.character_create('00000000-0000-0000-0000-00000000000a', 'Ada', 'Reed', 'f', '2c4') a,
       public.character_create('00000000-0000-0000-0000-00000000000b', 'Bor', 'Oak', 'm', '211') b,
       public.character_create('00000000-0000-0000-0000-00000000000c', 'Cid', 'Ash', 'm', '222') c;
grant select on ids to anon, authenticated, service_role;

create function pg_temp.as_user(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
declare got text := null;
begin
  begin execute q; exception when others then got := sqlerrm; end;
  if got is null then raise exception 'accepted: %', q; end if;
  if got not like want then raise exception '% -> % (want %)', q, got, want; end if;
end $$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'failed: %', what; end if; end $$;
grant execute on function pg_temp.as_user(text), pg_temp.fails(text, text), pg_temp.check(boolean, text) to anon, authenticated, service_role;

-- guests: nothing
set local role anon;
select pg_temp.fails('select * from public.mail', 'permission denied%');
select pg_temp.fails('select * from public.character_portraits', 'permission denied%');
select pg_temp.fails($$select public.mail_box('in')$$, 'permission denied%');
select pg_temp.fails($$select public.mail_send(1, 's', 'b')$$, 'permission denied%');
reset role;

-- players: tables closed, game letters only from the server
set local role authenticated;
select pg_temp.as_user('a');
select pg_temp.fails('select * from public.mail', 'permission denied%');
select pg_temp.fails($$insert into public.mail(recipient_id, body) values (1, 'x')$$, 'permission denied%');
select pg_temp.fails($$select public.mail_from_game(1, '{}'::jsonb)$$, 'permission denied%');
select pg_temp.fails($$update public.characters set look = 'x01'$$, 'permission denied%');

-- Ada writes to Bor
select pg_temp.fails('select public.mail_send((select a from ids), $$s$$, $$b$$)', 'mail: self');
select pg_temp.fails('select public.mail_send(999999, $$s$$, $$b$$)', 'mail: no_recipient');
select pg_temp.fails('select public.mail_send((select b from ids), $$s$$, $$   $$)', 'mail: empty');
select pg_temp.fails('select public.mail_send((select b from ids), repeat($$s$$, 121), $$b$$)', 'mail: bad_subject');
select pg_temp.fails('select public.mail_send((select b from ids), $$s$$, repeat($$b$$, 4001))', 'mail: too_long');
select public.mail_send((select b from ids), ' Hello ', 'Line one
line two') as sent;
select pg_temp.check(jsonb_array_length(public.mail_box('out')) = 1, 'Ada sent folder');
select pg_temp.check(jsonb_array_length(public.mail_box('in')) = 0, 'Ada inbox empty');
select pg_temp.check((public.mail_box('out')->0->'other'->>'name') = 'Bor', 'other side is Bor');
select pg_temp.check((public.mail_box('out')->0->>'subject') = 'Hello', 'subject trimmed');
select pg_temp.check((select count(*) = 1 from public.mail_find('oak')), 'find by house');
select pg_temp.check((select count(*) = 0 from public.mail_find('reed')), 'not yourself');
select pg_temp.check((select count(*) = 0 from public.mail_find('%')), 'like wildcards escaped');
-- by house surname (0019): the exact house first and marked exact, then the rest
reset role;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000e', 'e@test');
select public.character_create('00000000-0000-0000-0000-00000000000e', 'Oakes', 'Oakley', 'm', '233');
set local role authenticated;
select pg_temp.as_user('a');
select pg_temp.check((select array_agg(house order by ord) from (select house, row_number() over () ord from public.mail_find('oak')) x) = array['Oak', 'Oakley'], 'exact house first');
select pg_temp.check((select exact from public.mail_find(' OAK ') where house = 'Oak'), 'exact house recognized');
select pg_temp.check((select not exact from public.mail_find('oak') where house = 'Oakley'), 'longer house not exact');
select pg_temp.check((select exact from public.mail_find('bor  oak') where house = 'Oak'), 'name and house recognized');
select pg_temp.check((select count(*) = 1 from public.mail_find('oakley') where exact), 'one exact for Oakley');

-- Bor reads it; Cid cannot
select pg_temp.as_user('c');
select pg_temp.check(jsonb_array_length(public.mail_box('in')) = 0, 'Cid sees nothing');
reset role;
create temp table last_id as select max(id) id from public.mail;
grant select on last_id to authenticated;
set local role authenticated;
select pg_temp.as_user('c');
select pg_temp.check(public.mail_get((select id from last_id)) is null, 'Cid cannot open it');
select pg_temp.as_user('b');
select pg_temp.check(public.mail_unread() = 1, 'Bor has 1 unread');
select pg_temp.check((public.mail_get((select id from last_id))->>'body') like 'Line one%', 'Bor reads the text');
select pg_temp.check(public.mail_unread() = 0, 'read now');
select pg_temp.check((public.mail_box('in')->0->>'read')::boolean, 'marked read');
select pg_temp.fails('select public.mail_answer((select id from last_id), true)', 'mail: answered');
-- Bor removes it from his inbox; Ada keeps her copy
select public.mail_remove((select id from last_id));
select pg_temp.check(jsonb_array_length(public.mail_box('in')) = 0, 'removed from inbox');
select pg_temp.as_user('a');
select pg_temp.check(jsonb_array_length(public.mail_box('out')) = 1, 'sender keeps it');
-- a lordless player
select pg_temp.as_user('d');
select pg_temp.fails($$select public.mail_box('in')$$, 'mail: no_lord');
reset role;

-- a letter from the game with portraits, to Bor
set local role service_role;
select pg_temp.fails($$select public.mail_from_game((select b from ids), '{"en":{"subject":"s","body":"b"}}')$$, 'mail: need_three_languages');
select pg_temp.fails($$select public.mail_from_game((select b from ids), '{"en":{"subject":"s","body":"b"},"uk":{"subject":"s","body":"b"},"ru":{"subject":"s","body":"b"}}', '{"kind":"portraits","looks":["211"]}')$$, 'mail: bad_offer');
select public.mail_from_game((select b from ids), '{"en":{"subject":"New portrait","body":"Offer"},"uk":{"subject":"Новий портрет","body":"Пропозиція"},"ru":{"subject":"Новый портрет","body":"Предложение"}}',
  '{"kind":"portraits","looks":["x01","x02"]}') as game_letter;
reset role;
drop table last_id;
create temp table last_id as select max(id) id from public.mail;
grant select on last_id to authenticated;
set local role authenticated;
select pg_temp.as_user('b');
select pg_temp.check((public.mail_box('in')->0->>'from_game')::boolean and public.mail_box('in')->0->'other' = 'null'::jsonb, 'game letter, no sender');
select pg_temp.check((public.mail_box('in')->0->'i18n'->'ru'->>'subject') = 'Новый портрет', 'three languages');
select pg_temp.check(jsonb_array_length(public.mail_box('out')) = 0, 'game letter not in sent');
select pg_temp.check((select count(*) = 0 from public.portrait_list()), 'no choice before accepting');
select pg_temp.fails($$select public.portrait_set('x01')$$, 'mail: not_owned');
-- Ada cannot answer Bor's offer
select pg_temp.as_user('a');
select pg_temp.fails('select public.mail_answer((select id from last_id), true)', 'mail: gone');
select pg_temp.as_user('b');
select pg_temp.check((public.mail_answer((select id from last_id), true)->>'offer_state') = 'accepted', 'accepted');
select pg_temp.fails('select public.mail_answer((select id from last_id), false)', 'mail: answered');
select pg_temp.check((select look from public.my_characters()) = 'x01', 'portrait shown');
select pg_temp.check((select array_agg(look order by look) from public.portrait_list()) = array['211', 'x01', 'x02'], 'owns three portraits');
select pg_temp.check((select current from public.portrait_list() where look = 'x01'), 'x01 current');
select public.portrait_set('x02');
select pg_temp.check((select look from public.my_characters()) = 'x02', 'switched to x02');
select public.portrait_set('211');
select pg_temp.check((select look from public.my_characters()) = '211', 'back to the rolled look');
select pg_temp.fails($$select public.portrait_set('x03')$$, 'mail: not_owned');
-- Ada cannot use Bor's portraits
select pg_temp.as_user('a');
select pg_temp.fails($$select public.portrait_set('x01')$$, 'mail: not_owned');
reset role;

-- declining changes nothing
set local role service_role;
select public.mail_from_game((select c from ids), '{"en":{"subject":"s","body":"b"},"uk":{"subject":"s","body":"b"},"ru":{"subject":"s","body":"b"}}', '{"kind":"portraits","looks":["x01"]}');
reset role;
drop table last_id;
create temp table last_id as select max(id) id from public.mail;
grant select on last_id to authenticated;
set local role authenticated;
select pg_temp.as_user('c');
select pg_temp.check((public.mail_answer((select id from last_id), false)->>'offer_state') = 'declined', 'declined');
select pg_temp.check((select look from public.my_characters()) = '222', 'look unchanged');
select pg_temp.check((select count(*) = 0 from public.portrait_list()), 'nothing owned');
reset role;

-- rate limit: 20 an hour
set local role authenticated;
select pg_temp.as_user('a');
select public.mail_send((select c from ids), '', 'x') from generate_series(1, 19);
select pg_temp.fails('select public.mail_send((select c from ids), $$$$, $$x$$)', 'mail: rate');
reset role;

select 'mail ok' as result;
rollback;
