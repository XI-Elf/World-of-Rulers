-- World of Rulers: the forum. Two sections: 'world' (lords speak inside the world) and 'game' (players discuss the game).
-- Everyone reads; a signed-in player with a lord writes, and every post is signed by that lord (there is no other
-- public name). The tables are closed; the browser works only through the functions below, which never return account ids.
-- Errors for the browser are raised as 'forum: <code>' (js/account.js turns them into AccountError codes).

create table if not exists public.forum_topics (
  id bigint generated always as identity primary key,
  section text not null check (section in ('world', 'game')),
  lang text not null check (lang in ('en', 'uk', 'ru')),
  title text not null check (char_length(title) between 3 and 120),
  -- an account that is deleted leaves its topics and posts behind without an author
  user_id uuid references auth.users(id) on delete set null,
  character_id bigint references public.characters(id) on delete set null,
  created_at timestamptz not null default now(),
  last_post_at timestamptz not null default now(),
  replies int not null default 0,
  pinned boolean not null default false,
  closed boolean not null default false,
  hidden boolean not null default false -- removed by a moderator; the text stays in the database
);
create index if not exists forum_topics_list on public.forum_topics (section, pinned desc, last_post_at desc) where not hidden;
create index if not exists forum_topics_user on public.forum_topics (user_id);
create index if not exists forum_topics_character on public.forum_topics (character_id);

create table if not exists public.forum_posts (
  id bigint generated always as identity primary key,
  topic_id bigint not null references public.forum_topics(id) on delete cascade,
  opening boolean not null default false,
  user_id uuid references auth.users(id) on delete set null,
  character_id bigint references public.characters(id) on delete set null,
  body text not null check (char_length(body) <= 8000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  removed_at timestamptz
);
create index if not exists forum_posts_topic on public.forum_posts (topic_id, id);
create unique index if not exists forum_posts_opening on public.forum_posts (topic_id) where opening;
create index if not exists forum_posts_recent on public.forum_posts (created_at);
create index if not exists forum_posts_user on public.forum_posts (user_id);
create index if not exists forum_posts_character on public.forum_posts (character_id);

alter table public.forum_topics enable row level security; -- no policies: only through the functions below
alter table public.forum_posts enable row level security;
revoke all on public.forum_topics, public.forum_posts from anon, authenticated;

-- Moderators (the author of the game). Rows are added by hand, never by the site.
create table if not exists private.forum_moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------- helpers ----------
create or replace function private.forum_is_mod(p_user uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select p_user is not null and exists (select 1 from private.forum_moderators m where m.user_id = p_user);
$$;

create or replace function private.forum_fail(p_code text)
returns void language plpgsql set search_path = '' as $$
begin raise exception 'forum: %', p_code using errcode = '22023'; end $$;

create or replace function private.forum_user()
returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return auth.uid();
end $$;

-- The lord who signs the posts of a player: the first character of the account.
create or replace function private.forum_lord(p_user uuid)
returns bigint language plpgsql security definer set search_path = '' stable as $$
declare v_id bigint;
begin
  select c.id into v_id from public.characters c where c.user_id = p_user order by c.id limit 1;
  if v_id is null then perform private.forum_fail('no_lord'); end if;
  return v_id;
end $$;

create or replace function private.forum_body(p_body text)
returns text language plpgsql immutable set search_path = '' as $$
declare v text := btrim(replace(coalesce(p_body, ''), E'\r', ''), E' \t\n');
begin
  if v = '' then perform private.forum_fail('empty'); end if;
  if char_length(v) > 8000 then perform private.forum_fail('long'); end if;
  return v;
end $$;

create or replace function private.forum_recount(p_topic bigint)
returns void language sql security definer set search_path = '' as $$
  update public.forum_topics t set
    replies = (select count(*) from public.forum_posts p where p.topic_id = t.id and not p.opening and p.removed_at is null),
    last_post_at = coalesce((select max(p.created_at) from public.forum_posts p where p.topic_id = t.id and not p.opening and p.removed_at is null), t.created_at)
  where t.id = p_topic;
$$;

revoke all on function private.forum_is_mod(uuid), private.forum_fail(text), private.forum_user(), private.forum_lord(uuid), private.forum_body(text), private.forum_recount(bigint) from public, anon, authenticated;

-- ---------- reading ----------
-- Topics of a section, 30 on a page: pinned first, then the freshest replies. p_lang null: all languages.
create or replace function public.forum_list(p_section text, p_lang text default null, p_page int default 1, p_size int default 30)
returns table(id bigint, section text, lang text, title text, created_at timestamptz, last_post_at timestamptz,
  replies int, pinned boolean, closed boolean, author text, house text, sex text, look text, total bigint)
language sql security definer set search_path = '' stable as $$
  select t.id, t.section, t.lang, t.title, t.created_at, t.last_post_at, t.replies, t.pinned, t.closed,
         c.name, c.house, c.sex, c.look, count(*) over ()
    from public.forum_topics t left join public.characters c on c.id = t.character_id
   where not t.hidden and t.section = p_section and (p_lang is null or t.lang = p_lang)
   order by t.pinned desc, t.last_post_at desc, t.id desc
   limit least(greatest(coalesce(p_size, 30), 1), 50)
  offset (least(greatest(coalesce(p_page, 1), 1), 10000) - 1)::bigint * least(greatest(coalesce(p_size, 30), 1), 50);
$$;

-- One topic (no row: no such topic).
create or replace function public.forum_topic(p_topic bigint)
returns table(id bigint, section text, lang text, title text, created_at timestamptz, replies int, pinned boolean, closed boolean, posts bigint, mine boolean)
language sql security definer set search_path = '' stable as $$
  select t.id, t.section, t.lang, t.title, t.created_at, t.replies, t.pinned, t.closed,
         (select count(*) from public.forum_posts p where p.topic_id = t.id), coalesce(t.user_id = auth.uid(), false)
    from public.forum_topics t where t.id = p_topic and not t.hidden;
$$;

-- Posts of a topic in order, 30 on a page. A removed post keeps its place without the text.
-- staff: a post by a moderator in the 'game' section (in the world everyone is just a lord).
create or replace function public.forum_posts_of(p_topic bigint, p_page int default 1)
returns table(id bigint, opening boolean, body text, created_at timestamptz, edited_at timestamptz, removed boolean,
  author text, house text, sex text, look text, mine boolean, staff boolean)
language sql security definer set search_path = '' stable as $$
  select p.id, p.opening, case when p.removed_at is null then p.body else '' end, p.created_at, p.edited_at, p.removed_at is not null,
         c.name, c.house, c.sex, c.look, coalesce(p.user_id = auth.uid(), false),
         t.section = 'game' and private.forum_is_mod(p.user_id)
    from public.forum_posts p
    join public.forum_topics t on t.id = p.topic_id and not t.hidden
    left join public.characters c on c.id = p.character_id
   where p.topic_id = p_topic
   order by p.id
   limit 30 offset (least(greatest(coalesce(p_page, 1), 1), 10000) - 1) * 30;
$$;

-- The start page: topics most discussed in the last 7 days (at most 5).
create or replace function public.forum_popular()
returns table(id bigint, lang text, title text, last_post_at timestamptz, author text)
language sql security definer set search_path = '' stable as $$
  select t.id, t.lang, t.title, t.last_post_at, c.name
    from public.forum_topics t
    join public.characters c on c.id = t.character_id
    join (select p.topic_id, count(*) n, count(distinct p.user_id) people from public.forum_posts p
           where p.created_at > now() - interval '7 days' and p.removed_at is null group by p.topic_id) r on r.topic_id = t.id
   where not t.hidden
   order by r.people desc, r.n desc, t.last_post_at desc
   limit 5;
$$;

-- What the signed-in player may do.
create or replace function public.forum_me()
returns table(moderator boolean, has_lord boolean)
language sql security definer set search_path = '' stable as $$
  select private.forum_is_mod(auth.uid()), exists (select 1 from public.characters c where c.user_id = auth.uid());
$$;

-- ---------- writing ----------
-- Limits: 5 new topics an hour, 5 posts a minute.
create or replace function public.forum_start(p_section text, p_lang text, p_title text, p_body text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v_lord bigint := private.forum_lord(v_user);
  v_title text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')); v_body text := private.forum_body(p_body); v_id bigint;
begin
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
  select t.closed into v_closed from public.forum_topics t where t.id = p_topic and not t.hidden for update;
  if not found then perform private.forum_fail('gone'); end if;
  if v_closed then perform private.forum_fail('closed'); end if;
  if not private.rate_hit('forum-post:' || v_user::text, 60, 5) then raise exception 'too many posts' using errcode = '54000'; end if;
  insert into public.forum_posts(topic_id, user_id, character_id, body) values (p_topic, v_user, v_lord, v_body) returning id into v_id;
  perform private.forum_recount(p_topic);
  return v_id;
end $$;

-- The author corrects their own post (not in a closed topic).
create or replace function public.forum_edit(p_post bigint, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v_body text := private.forum_body(p_body); v_closed boolean;
begin
  select t.closed into v_closed from public.forum_posts p join public.forum_topics t on t.id = p.topic_id and not t.hidden
   where p.id = p_post and p.user_id = v_user and p.removed_at is null;
  if not found then perform private.forum_fail('gone'); end if;
  if v_closed then perform private.forum_fail('closed'); end if;
  update public.forum_posts set body = v_body, edited_at = now() where id = p_post and body <> v_body;
end $$;

-- Remove a post: the author their own (the text is erased), a moderator any (the text stays in the database).
-- An opening post removed by its author takes the topic with it only while nobody has replied.
-- Returns true when the whole topic is gone.
create or replace function public.forum_remove(p_post bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v_post public.forum_posts;
begin
  select p.* into v_post from public.forum_posts p join public.forum_topics t on t.id = p.topic_id and not t.hidden
   where p.id = p_post and p.removed_at is null and (p.user_id = v_user or private.forum_is_mod(v_user));
  if not found then perform private.forum_fail('gone'); end if;
  perform 1 from public.forum_topics t where t.id = v_post.topic_id for update; -- a reply made meanwhile is seen below
  if v_post.opening and v_post.user_id = v_user and not exists (select 1 from public.forum_posts p where p.topic_id = v_post.topic_id and not p.opening) then
    delete from public.forum_topics where id = v_post.topic_id;
    return true;
  end if;
  update public.forum_posts set removed_at = now(), body = case when user_id = v_user then '' else body end where id = p_post;
  perform private.forum_recount(v_post.topic_id);
  return false;
end $$;

-- Moderators: pin, unpin, close, open, hide (remove the whole topic).
create or replace function public.forum_moderate(p_topic bigint, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user();
begin
  if not private.forum_is_mod(v_user) then perform private.forum_fail('denied'); end if;
  if p_action is null or p_action not in ('pin', 'unpin', 'close', 'open', 'hide') then perform private.forum_fail('bad'); end if;
  update public.forum_topics set
    pinned = case p_action when 'pin' then true when 'unpin' then false else pinned end,
    closed = case p_action when 'close' then true when 'open' then false else closed end,
    hidden = hidden or p_action = 'hide'
  where id = p_topic and not hidden;
  if not found then perform private.forum_fail('gone'); end if;
end $$;

revoke all on function public.forum_list(text, text, int, int), public.forum_topic(bigint), public.forum_posts_of(bigint, int), public.forum_popular() from public;
grant execute on function public.forum_list(text, text, int, int), public.forum_topic(bigint), public.forum_posts_of(bigint, int), public.forum_popular() to anon, authenticated, service_role;
revoke all on function public.forum_me(), public.forum_start(text, text, text, text), public.forum_reply(bigint, text), public.forum_edit(bigint, text),
  public.forum_remove(bigint), public.forum_moderate(bigint, text) from public, anon;
grant execute on function public.forum_me(), public.forum_start(text, text, text, text), public.forum_reply(bigint, text), public.forum_edit(bigint, text),
  public.forum_remove(bigint), public.forum_moderate(bigint, text) to authenticated;
