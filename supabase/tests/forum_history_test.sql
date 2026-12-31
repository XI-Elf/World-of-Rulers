-- Checks for *_forum_history.sql (history, lord, who removed, edit window, rules). Runs in one transaction and rolls back.
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-0000000000a1', 'fh-a@test'), ('00000000-0000-0000-0000-0000000000a2', 'fh-b@test');
select public.character_create('00000000-0000-0000-0000-0000000000a1', 'Fhada', 'Fhreed', 'f', '2c4');
create function pg_temp.as_user(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || p, true) $$;
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
declare got text := null;
begin
  begin execute q; exception when others then got := sqlerrm; end;
  if got is null then raise exception 'accepted: %', q; end if;
  if got not like want then raise exception '% -> % (want %)', q, got, want; end if;
end $$;
create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', what; end if; end $$;
select pg_temp.as_user('1');
create temp table ids as select public.forum_start('game', 'en', 'History topic', 'first text') as topic;
create temp table post as select p.id from public.forum_posts p where p.topic_id = (select topic from ids);
select public.forum_edit((select id from post), 'second text');
select public.forum_edit((select id from post), 'third text');
select pg_temp.ok((select count(*) = 3 from public.forum_post_history((select id from post))), 'history 3');
select pg_temp.ok((select string_agg(body, '|') from public.forum_post_history((select id from post))) = 'first text|second text|third text', 'history order');
select pg_temp.ok((select edits = 2 and can_edit and lord is not null from public.forum_posts_of((select topic from ids)) limit 1), 'posts_of edits/can_edit/lord');
update public.forum_posts set created_at = now() - interval '11 minutes' where id = (select id from post);
select pg_temp.fails(format('select public.forum_edit(%s, %L)', (select id from post), 'late text'), 'forum: late');
select pg_temp.ok((select not can_edit from public.forum_posts_of((select topic from ids)) limit 1), 'window closed');
create temp table r as select public.forum_reply((select topic from ids), 'a reply') as id;
select public.forum_remove((select id from r));
select pg_temp.ok((select removed_by = 'author' and removed_reason is null from public.forum_posts_of((select topic from ids)) where id = (select id from r)), 'removed by author');
-- rules
update private.forum_settings set rules_version = 1;
select pg_temp.ok((select not rules_ok and rules_version = 1 from public.forum_me()), 'rules needed');
select pg_temp.fails(format('select public.forum_reply(%s, %L)', (select topic from ids), 'x'), 'forum: rules');
select public.forum_accept_rules(1);
select pg_temp.ok((select rules_ok from public.forum_me()), 'rules ok');
select public.forum_reply((select topic from ids), 'after rules');
select 'ALL OK' as result;
rollback;
