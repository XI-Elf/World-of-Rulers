-- Checks for 0004_forum.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test'), ('00000000-0000-0000-0000-00000000000b', 'b@test'),
  ('00000000-0000-0000-0000-00000000000c', 'mod@test'), ('00000000-0000-0000-0000-00000000000d', 'nolord@test');
select public.character_create('00000000-0000-0000-0000-00000000000a', 'Ada', 'Reed', 'f', '2c4'),
       public.character_create('00000000-0000-0000-0000-00000000000b', 'Bor', 'Oak', 'm', '211'),
       public.character_create('00000000-0000-0000-0000-00000000000c', 'Mod', 'Ash', 'm', '222');
insert into private.forum_moderators values ('00000000-0000-0000-0000-00000000000c');

create function pg_temp.as_user(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
-- runs a call and checks the error text
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
declare got text := null;
begin
  begin execute q; exception when others then got := sqlerrm; end;
  if got is null then raise exception 'accepted: %', q; end if;
  if got not like want then raise exception '% -> % (want %)', q, got, want; end if;
end $$;
grant execute on function pg_temp.as_user(text), pg_temp.fails(text, text) to anon, authenticated;

set local role anon;
select pg_temp.fails('select * from public.forum_topics', 'permission denied%');
select pg_temp.fails('select * from public.forum_posts', 'permission denied%');
select pg_temp.fails($$select public.forum_start('world','en','Title','x')$$, 'permission denied%');
select pg_temp.fails($$select public.forum_reply(1,'x')$$, 'permission denied%');
select pg_temp.fails('select private.forum_is_mod(null)', 'permission denied%');
select count(*) as empty_list from public.forum_list('world');

set local role authenticated;
select pg_temp.as_user('d');
select pg_temp.fails($$select public.forum_start('world','en','Title','x')$$, 'forum: no_lord');
select pg_temp.as_user('a');
select pg_temp.fails($$select public.forum_start('other','en','Title','x')$$, 'forum: bad');
select pg_temp.fails($$select public.forum_start('world','de','Title','x')$$, 'forum: bad');
select pg_temp.fails($$select public.forum_start('world','en','  a ','x')$$, 'forum: title');
select pg_temp.fails($$select public.forum_start('world','en','Title',E' \n ')$$, 'forum: empty');
select pg_temp.fails($$select public.forum_start('world','en','Title',repeat('x',8001))$$, 'forum: long');
select public.forum_start('world', 'en', E'  War \n on Oak ', 'To arms') as t1 \gset
select public.forum_start('game', 'uk', 'Питання', 'Як?') as t2 \gset
do $$ declare r record; begin
  select * into r from public.forum_list('world');
  assert r.title = 'War on Oak' and r.author = 'Ada' and r.house = 'Reed' and r.replies = 0 and r.total = 1;
  assert (select count(*) from public.forum_list('game', 'en')) = 0 and (select count(*) from public.forum_list('game', 'uk')) = 1;
end $$;

select pg_temp.as_user('b');
select public.forum_reply(:t1, 'Peace') as p1 \gset
select id as open1 from public.forum_posts_of(:t1) where opening \gset
select pg_temp.fails(format('select public.forum_edit(%s, $q$hacked$q$)', :open1), 'forum: gone');
select pg_temp.fails(format('select public.forum_remove(%s)', :open1), 'forum: gone');
select pg_temp.fails(format('select public.forum_moderate(%s, $q$pin$q$)', :t1), 'forum: denied');
select public.forum_edit(:p1, 'Peace!');
select set_config('t.t1', :'t1', true), set_config('t.p1', :'p1', true), set_config('t.t2', :'t2', true), set_config('t.o1', :'open1', true);
do $$ declare r record; begin
  select * into r from public.forum_posts_of(current_setting('t.t1')::bigint) where not opening;
  assert r.body = 'Peace!' and r.edited_at is not null and r.mine and not r.staff and r.author = 'Bor';
  assert (select replies from public.forum_list('world')) = 1;
  assert (select id from public.forum_popular() limit 1) = current_setting('t.t1')::bigint; -- two people beat one
end $$;

-- the author removes the opening post of a discussed topic: the topic and the reply stay
select pg_temp.as_user('a');
do $$ begin
  assert public.forum_remove(current_setting('t.o1')::bigint) = false;
  assert (select removed and body = '' from public.forum_posts_of(current_setting('t.t1')::bigint) where opening);
  assert (select count(*) from public.forum_posts_of(current_setting('t.t1')::bigint)) = 2;
  -- without replies the topic goes
  assert public.forum_remove((select id from public.forum_posts_of(current_setting('t.t2')::bigint))) = true;
  assert (select count(*) from public.forum_topic(current_setting('t.t2')::bigint)) = 0;
end $$;

-- moderator
select pg_temp.as_user('c');
do $$ declare t bigint := current_setting('t.t1')::bigint; begin
  assert (select moderator and has_lord from public.forum_me());
  perform public.forum_moderate(t, 'pin'); perform public.forum_moderate(t, 'close');
  assert (select pinned and closed from public.forum_topic(t));
  perform pg_temp.fails(format('select public.forum_reply(%s, $q$x$q$)', t), 'forum: closed');
  perform public.forum_moderate(t, 'open');
  perform public.forum_remove(current_setting('t.p1')::bigint);
  assert (select replies from public.forum_topic(t)) = 0;
end $$;
select public.forum_start('game', 'ru', 'Новости', 'Форум открыт') as t3 \gset
do $$ begin assert (select staff from public.forum_list('game') l, public.forum_posts_of(l.id)); end $$;
reset role;
do $$ begin assert (select body from public.forum_posts where id = current_setting('t.p1')::bigint) = 'Peace!'; end $$; -- kept for the moderator
-- a deleted account leaves the topic without an author
delete from auth.users where id = '00000000-0000-0000-0000-00000000000c';
do $$ begin assert (select author is null from public.forum_list('game')); end $$;

-- limits
set local role authenticated;
select pg_temp.as_user('b');
do $$ declare t bigint := current_setting('t.t1')::bigint; begin
  for i in 1..4 loop perform public.forum_reply(t, 'r' || i); end loop;
  perform pg_temp.fails(format('select public.forum_reply(%s, $q$x$q$)', t), 'too many%');
  for i in 1..5 loop perform public.forum_start('world', 'en', 'Topic ' || i, 'x'); end loop;
  perform pg_temp.fails($q$select public.forum_start('world','en','Topic 6','x')$q$, 'too many%');
end $$;
reset role;
update public.forum_topics set hidden = true where id = current_setting('t.t1')::bigint;
set local role anon;
do $$ begin assert (select count(*) from public.forum_posts_of(current_setting('t.t1')::bigint)) = 0; end $$;
reset role;
rollback;
