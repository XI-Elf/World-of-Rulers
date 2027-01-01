-- Форум: поиск по темам и записям для лупы в полосе вкладок (js/searchbox.js, docs/search.md).
-- Читать форум может каждый, поэтому поиск открыт и гостю. Находятся только видимые темы (не скрытые модератором)
-- и не удалённые записи — то же, что показывает сам форум. Одна строка на тему: совпадение в названии,
-- иначе первая запись с совпадением (post, page — страница темы с этой записью, по 30 на странице, как forum_posts_of).
-- snippet — кусок текста записи вокруг совпадения; cut_start / cut_end — кусок начат или оборван на полуслове.
-- Ссылки на запретные сайты страница убирает сама (js/forumlinks.js), как и в теме.

create or replace function public.forum_search(p_query text, p_limit int default 6)
returns table(topic bigint, section text, lang text, title text, post bigint, page int, snippet text, cut_start boolean, cut_end boolean)
language plpgsql security definer set search_path = '' stable as $$
declare
  v_q text := replace(lower(btrim(regexp_replace(coalesce(p_query, ''), '\s+', ' ', 'g'))), 'ё', 'е');
  v_like text;
  v_limit int := least(greatest(coalesce(p_limit, 6), 1), 20);
begin
  if char_length(v_q) < 2 or char_length(v_q) > 100 then return; end if;
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
  with by_title as (
    select t.id, t.section, t.lang, t.title, t.last_post_at
      from public.forum_topics t
     where not t.hidden and replace(lower(t.title), 'ё', 'е') like v_like
  ), by_post as (
    select distinct on (p.topic_id) p.topic_id, p.id, p.body, t.section, t.lang, t.title, t.last_post_at
      from public.forum_posts p
      join public.forum_topics t on t.id = p.topic_id and not t.hidden
     where p.removed_at is null and replace(lower(p.body), 'ё', 'е') like v_like
       and not exists (select 1 from by_title b where b.id = p.topic_id)
     order by p.topic_id, p.id
  ), hits as (
    select b.id, b.section, b.lang, b.title, null::bigint as post, 1 as page, null::text as snippet, false as cut_start, false as cut_end,
           0 as kind, b.last_post_at
      from by_title b
    union all
    select x.topic_id, x.section, x.lang, x.title, x.id,
           ((select count(*) from public.forum_posts q where q.topic_id = x.topic_id and q.id < x.id) / 30 + 1)::int,
           substr(x.body, s.start, 220), s.start > 1, s.start + 220 <= char_length(x.body),
           1, x.last_post_at
      from by_post x
      cross join lateral (select greatest(1, strpos(replace(lower(x.body), 'ё', 'е'), v_q) - 70) as start) s
  )
  select h.id, h.section, h.lang, h.title, h.post, h.page, h.snippet, h.cut_start, h.cut_end
    from hits h
   order by h.kind, h.last_post_at desc, h.id desc
   limit v_limit;
end $$;

revoke all on function public.forum_search(text, int) from public;
grant execute on function public.forum_search(text, int) to anon, authenticated, service_role;
