-- World of Rulers: the author of a topic closes and reopens it (docs/forumhistory.md, «Закрытие темы»).
-- closed_by: who closed it. The author reopens only a topic they closed themselves; a moderator opens and closes any.

alter table public.forum_topics add column if not exists closed_by text check (closed_by in ('author', 'mod'));
update public.forum_topics set closed_by = 'mod' where closed and closed_by is null; -- before: only moderators could close

drop function if exists public.forum_topic(bigint);
-- closed_by: who closed the topic; can_close: the reader may close or reopen it now.
create function public.forum_topic(p_topic bigint)
returns table(id bigint, section text, lang text, title text, created_at timestamptz, replies int, pinned boolean, closed boolean, posts bigint, mine boolean,
  closed_by text, can_close boolean)
language sql security definer set search_path = '' stable as $$
  select t.id, t.section, t.lang, t.title, t.created_at, t.replies, t.pinned, t.closed,
         (select count(*) from public.forum_posts p where p.topic_id = t.id), coalesce(t.user_id = auth.uid(), false),
         t.closed_by,
         private.forum_is_mod(auth.uid()) or (t.user_id = auth.uid() and (not t.closed or t.closed_by = 'author'))
    from public.forum_topics t where t.id = p_topic and not t.hidden;
$$;

-- The author closes (p_close true) or reopens their own topic.
create or replace function public.forum_close(p_topic bigint, p_close boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user(); v public.forum_topics;
begin
  select t.* into v from public.forum_topics t where t.id = p_topic and not t.hidden for update;
  if not found then perform private.forum_fail('gone'); end if;
  if private.forum_is_mod(v_user) then
    update public.forum_topics set closed = coalesce(p_close, false), closed_by = case when p_close then 'mod' end where id = p_topic;
    return;
  end if;
  if v.user_id is distinct from v_user then perform private.forum_fail('denied'); end if;
  if not coalesce(p_close, false) and v.closed and v.closed_by is distinct from 'author' then perform private.forum_fail('denied'); end if;
  update public.forum_topics set closed = coalesce(p_close, false), closed_by = case when p_close then 'author' end where id = p_topic;
end $$;

-- Moderators: as before, and «close» / «open» now record who closed the topic.
create or replace function public.forum_moderate(p_topic bigint, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.forum_user();
begin
  if not private.forum_is_mod(v_user) then perform private.forum_fail('denied'); end if;
  if p_action is null or p_action not in ('pin', 'unpin', 'close', 'open', 'hide') then perform private.forum_fail('bad'); end if;
  update public.forum_topics set
    pinned = case p_action when 'pin' then true when 'unpin' then false else pinned end,
    closed = case p_action when 'close' then true when 'open' then false else closed end,
    closed_by = case p_action when 'close' then 'mod' when 'open' then null else closed_by end,
    hidden = hidden or p_action = 'hide'
  where id = p_topic and not hidden;
  if not found then perform private.forum_fail('gone'); end if;
end $$;

revoke all on function public.forum_topic(bigint) from public;
grant execute on function public.forum_topic(bigint) to anon, authenticated, service_role;
revoke all on function public.forum_close(bigint, boolean) from public, anon;
grant execute on function public.forum_close(bigint, boolean) to authenticated;
