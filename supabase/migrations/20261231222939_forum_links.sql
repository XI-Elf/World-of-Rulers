-- Форум: ссылки на сайты для взрослых, казино и ставки не принимаются (ошибка 'forum: link').
-- Проверяются новый заголовок темы и текст записи при создании и правке; старые записи не трогаем
-- (страница показывает их без адреса). Списки слов совпадают с js/forumlinks.js (проверяет tests/forumlinks.test.mjs).
-- Описание — docs/forumlinks.md.

create or replace function private.forum_link_bad(p_text text)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  v_m text[];
  v_host text;
begin
  for v_m in
    select regexp_matches(lower(coalesce(p_text, '')),
      '(?<![[:alnum:]._@-])(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})', 'g')
  loop
    v_host := v_m[1];
    if v_host ~ '\.(xxx|porn|sex|sexy|adult|casino|bet|poker)$' then return true; end if;
    if regexp_replace(regexp_replace(v_host, '\.[a-z]+$', ''), 'essex|sussex|middlesex|wessex', '', 'g')
       ~ 'porn|xxx|xvideo|xhamster|xnxx|redtube|youjizz|brazzers|onlyfans|fansly|chaturbate|stripchat|camsoda|livejasmin|bongacams|hentai|rule34|sex|escort|casino|kazino|kasino|gambl|poker|slots|roulette|jackpot|1xbet|xbet|bet365|betway|betfair|betting|bookmaker|parimatch|melbet|fonbet|mostbet|ggbet|pinup|pin-up|vavada|joycasino|vulkan|roobet'
    then return true; end if;
  end loop;
  return false;
end $$;

revoke all on function private.forum_link_bad(text) from public, anon, authenticated;

create or replace function private.forum_links_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'forum_topics' then
    if (tg_op = 'INSERT' or new.title is distinct from old.title) and private.forum_link_bad(new.title) then
      raise exception 'forum: link' using errcode = '22023';
    end if;
  elsif (tg_op = 'INSERT' or new.body is distinct from old.body) and private.forum_link_bad(new.body) then
    raise exception 'forum: link' using errcode = '22023';
  end if;
  return new;
end $$;

revoke all on function private.forum_links_guard() from public, anon, authenticated;

drop trigger if exists forum_links on public.forum_topics;
create trigger forum_links before insert or update of title on public.forum_topics
  for each row execute function private.forum_links_guard();
drop trigger if exists forum_links on public.forum_posts;
create trigger forum_links before insert or update of body on public.forum_posts
  for each row execute function private.forum_links_guard();
