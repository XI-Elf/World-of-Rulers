-- World of Rulers: forum improvements from the tester topic «Доработки форума» (docs/forumhistory.md).
-- Edit history with dates, the lord behind a post (link to /lord/<id>), who removed a post (author or moderation)
-- and why, a 10-minute edit window (moderators exempt), forum rules accepted before the first post
-- (switched off until private.forum_settings.rules_version is set).

-- ---------- tables ----------
alter table public.forum_posts
  add column if not exists removed_by text check (removed_by in ('author', 'mod')),
  add column if not exists removed_reason text check (char_length(removed_reason) <= 300);
-- before this migration an author's removal erased the text, a moderator's kept it
update public.forum_posts set removed_by = case when body = '' then 'author' else 'mod' end where removed_at is not null and removed_by is null;

-- Earlier versions of a post: the text as it was before each edit.
create table if not exists public.forum_post_edits (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.forum_posts(id) on delete cascade,
  body text not null,
  written_at timestamptz not null, -- when this version was written (the post's time or the previous edit's)
  replaced_at timestamptz not null default now()
);
create index if not exists forum_post_edits_post on public.forum_post_edits (post_id, id);
alter table public.forum_post_edits enable row level security;
revoke all on public.forum_post_edits from anon, authenticated;

-- One row: rules_version null — rules are not required yet.
create table if not exists private.forum_settings (
  id boolean primary key default true check (id),
  rules_version int,
  edit_minutes int not null default 10 check (edit_minutes between 0 and 10080)
);
insert into private.forum_settings default values on conflict do nothing;

create table if not exists private.forum_rules_ok (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version int not null,
  accepted_at timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function private.forum_rules_check(p_user uuid)
returns void language plpgsql security definer set search_path = '' stable as $$
declare v int := (select s.rules_version from private.forum_settings s);
begin
  if v is not null and private.forum_is_mod(p_user) is false
     and not exists (select 1 from private.forum_rules_ok r where r.user_id = p_user and r.version >= v) then
    perform private.forum_fail('rules');
  end if;
end $$;
revoke all on function private.forum_rules_check(uuid) from public, anon, authenticated;

-- ---------- reading ----------
drop function if exists public.forum_posts_of(bigint, int);
-- lord: the character behind the post (null after the account is gone); removed_by / removed_reason: who removed it and why
-- (the reason only for moderation); edits: earlier versions; can_edit: the reader may still correct it.
create function public.forum_posts_of(p_topic bigint, p_page int default 1)
returns table(id bigint, opening boolean, body text, created_at timestamptz, edited_at timestamptz, removed boolean,
  author text, house text, sex text, look text, mine boolean, staff boolean,
  lord bigint, removed_by text, removed_reason text, edits int, can_edit boolean)
language sql security definer set search_path = '' stable as $$
  select p.id, p.opening, case when p.removed_at is null then p.body else '' end, p.created_at, p.edited_at, p.removed_at is not null,
         c.name, c.house, c.sex, c.look, coalesce(p.user_id = auth.uid(), false),
         t.section = 'game' and private.forum_is_mod(p.user_id),
         c.id, p.removed_by, case when p.removed_by = 'mod' then p.removed_reason end,
         case when p.removed_at is null then (select count(*)::int from public.forum_post_edits e where e.post_id = p.id) else 0 end,
         p.removed_at is null and not t.closed and p.user_id = auth.uid()
           and (private.forum_is_mod(auth.uid()) or p.created_at > now() - make_interval(mins => (select s.edit_minutes from private.forum_settings s)))
    from public.forum_posts p
    join public.forum_topics t on t.id = p.topic_id and not t.hidden
    left join public.characters c on c.id = p.character_id
   where p.topic_id = p_topic
   order by p.id
   limit 30 offset (least(greatest(coalesce(p_page, 1), 1), 10000) - 1) * 30;
$$;

-- Versions of a post, oldest first, the current text last (no rows: removed or no such post).
create or replace function public.forum_post_history(p_post bigint)
returns table(body text, written_at timestamptz, replaced_at timestamptz, is_current boolean)
language sql security definer set search_path = '' stable as $$
  select v.body, v.written_at, v.replaced_at, v.is_current from (
    select e.id, e.body, e.written_at, e.replaced_at, false as is_current from public.forum_post_edits e where e.post_id = p_post
    union all
    select 9223372036854775807, p.body, coalesce(p.edited_at, p.created_at), null, true from public.forum_posts p where p.id = p_post
  ) v
  where exists (select 1 from public.forum_posts p join public.forum_topics t on t.id = p.topic_id and not t.hidden
                 where p.id = p_post and p.removed_at is null)
  order by v.id;
$$;

drop function if exists public.forum_me();
-- rules_version: the rules the player must accept before writing (null: none); rules_ok: accepted; edit_minutes: the edit window.
create function public.forum_me()
returns table(moderator boolean, has_lord boolean, rules_version int, rules_ok boolean, edit_minutes int)
language sql security definer set search_path = '' stable as $$
  select private.forum_is_mod(auth.uid()), exists (select 1 from public.characters c where c.user_id = auth.uid()),
         s.rules_version,
         s.rules_version is null or private.forum_is_mod(auth.uid())
           or exists (select 1 from private.forum_rules_ok r where r.user_id = auth.uid() and r.version >= s.rules_version),
         s.edit_minutes
    from private.forum_settings s;
$$;

-- ---------- writing ----------
create or replace function public.forum_accept_rules(p_version int)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v int := (select s.rules_version from private.forum_settings s);
begin
  if v is null or p_version is distinct from v then perform private.forum_fail('bad'); end if;
  insert into private.forum_rules_ok(user_id, version) values (v_user, v)
    on conflict (user_id) do update set version = excluded.version, accepted_at = now();
end $$;

create or replace function public.forum_start(p_section text, p_lang text, p_title text, p_body text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v_lord bigint := private.forum_lord(v_user);
  v_title text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')); v_body text := private.forum_body(p_body); v_id bigint;
begin
  perform private.forum_rules_check(v_user);
  if p_section is null or p_section not in ('world', 'game') or p_lang is null or p_lang not in ('en', 'uk', 'ru') then perform private.forum_fail('bad'); end if;
  if char_length(v_title) not between 3 and 120 then perform private.forum_fail('title'); end if;
  if not private.rate_hit('forum-topic:' || v_user::text, 3600, 5) then raise exception 'too many topics' using errcode = '54000'; end if;
  insert into public.forum_topics(section, lang, title, user_id, character_id) values (p_section, p_lang, v_title, v_user, v_lord) returning id into v_id;
  insert into public.forum_posts(topic_id, opening, user_id, character_id, body) values (v_id, true, v_user, v_lord, v_body);
  return v_id;
end $$;

create or replace function public.forum_reply(p_topic bigint, p_body text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v_lord bigint := private.forum_lord(v_user); v_body text := private.forum_body(p_body);
  v_closed boolean; v_id bigint;
begin
  perform private.forum_rules_check(v_user);
  select t.closed into v_closed from public.forum_topics t where t.id = p_topic and not t.hidden for update;
  if not found then perform private.forum_fail('gone'); end if;
  if v_closed then perform private.forum_fail('closed'); end if;
  if not private.rate_hit('forum-post:' || v_user::text, 60, 5) then raise exception 'too many posts' using errcode = '54000'; end if;
  insert into public.forum_posts(topic_id, user_id, character_id, body) values (p_topic, v_user, v_lord, v_body) returning id into v_id;
  perform private.forum_recount(p_topic);
  return v_id;
end $$;

-- The author corrects their own post within the edit window (moderators any time), not in a closed topic.
-- The text before the edit is kept in forum_post_edits.
create or replace function public.forum_edit(p_post bigint, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v_body text := private.forum_body(p_body); v_post public.forum_posts; v_closed boolean;
begin
  select p.* into v_post from public.forum_posts p join public.forum_topics t on t.id = p.topic_id and not t.hidden
   where p.id = p_post and p.user_id = v_user and p.removed_at is null for update of p;
  if not found then perform private.forum_fail('gone'); end if;
  select t.closed into v_closed from public.forum_topics t where t.id = v_post.topic_id;
  if v_closed then perform private.forum_fail('closed'); end if;
  if not private.forum_is_mod(v_user)
     and v_post.created_at <= now() - make_interval(mins => (select s.edit_minutes from private.forum_settings s)) then
    perform private.forum_fail('late');
  end if;
  if v_post.body = v_body then return; end if;
  insert into public.forum_post_edits(post_id, body, written_at) values (p_post, v_post.body, coalesce(v_post.edited_at, v_post.created_at));
  update public.forum_posts set body = v_body, edited_at = now() where id = p_post;
end $$;

-- Remove a post: the author their own (the text and its history are erased), a moderator any (kept in the database,
-- with an optional reason shown in place of the text). Returns true when the whole topic is gone.
drop function if exists public.forum_remove(bigint);
create function public.forum_remove(p_post bigint, p_reason text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v_post public.forum_posts; v_own boolean;
  v_reason text := nullif(btrim(regexp_replace(coalesce(p_reason, ''), '\s+', ' ', 'g')), '');
begin
  select p.* into v_post from public.forum_posts p join public.forum_topics t on t.id = p.topic_id and not t.hidden
   where p.id = p_post and p.removed_at is null and (p.user_id = v_user or private.forum_is_mod(v_user));
  if not found then perform private.forum_fail('gone'); end if;
  if char_length(v_reason) > 300 then perform private.forum_fail('long'); end if;
  v_own := v_post.user_id = v_user;
  perform 1 from public.forum_topics t where t.id = v_post.topic_id for update; -- a reply made meanwhile is seen below
  if v_post.opening and v_own and not exists (select 1 from public.forum_posts p where p.topic_id = v_post.topic_id and not p.opening) then
    delete from public.forum_topics where id = v_post.topic_id;
    return true;
  end if;
  if v_own then delete from public.forum_post_edits where post_id = p_post; end if;
  update public.forum_posts set removed_at = now(), body = case when v_own then '' else body end,
    removed_by = case when v_own then 'author' else 'mod' end, removed_reason = case when v_own then null else v_reason end
   where id = p_post;
  perform private.forum_recount(v_post.topic_id);
  return false;
end $$;

revoke all on function public.forum_posts_of(bigint, int), public.forum_post_history(bigint) from public;
grant execute on function public.forum_posts_of(bigint, int), public.forum_post_history(bigint) to anon, authenticated, service_role;
revoke all on function public.forum_me(), public.forum_accept_rules(int), public.forum_remove(bigint, text) from public, anon;
grant execute on function public.forum_me(), public.forum_accept_rules(int), public.forum_remove(bigint, text) to authenticated;
