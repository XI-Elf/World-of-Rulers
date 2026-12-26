-- World of Rulers: the Armorial — every players' house (the lord's surname) with its coat of arms, and a page of one
-- house: its members and its domains (request of the author of the game, 26.12.2026: «Гербовник — база фамілій з їх
-- гербами», tiles three in a row; a house page; the crumbs «Гербовник → Дім … → домен» lead there).
-- Houses have no coats of arms yet: the page shows an empty shield, nothing is invented.
-- Read-only. Open to guests, like the rating; domains (and their count) only for signed-in players, like lord_page
-- and settlements_map. A house is one name regardless of letter case (0009_unique_house).

create or replace function public.houses_list()
returns jsonb language sql security definer set search_path = '' stable as $$
  with m as (
    select lower(c.house) as k, min(c.house) as house, count(*) as members,
           coalesce(bool_or(c.user_id = auth.uid()), false) as mine
      from public.characters c group by lower(c.house)
  ), d as (
    select lower(c.house) as k, count(*) as domains
      from public.settlements s join public.characters c on c.id = s.character_id group by lower(c.house)
  )
  select coalesce(jsonb_agg(jsonb_build_object('house', m.house, 'members', m.members, 'mine', m.mine,
           'domains', case when auth.uid() is not null then coalesce(d.domains, 0) end) order by m.k), '[]'::jsonb)
    from m left join d on d.k = m.k;
$$;
revoke all on function public.houses_list() from public;
grant execute on function public.houses_list() to anon, authenticated, service_role;

create or replace function public.house_page(p_house text)
returns jsonb language sql security definer set search_path = '' stable as $$
  with hc as (select c.* from public.characters c where lower(c.house) = lower(btrim(coalesce(p_house, ''))))
  select case when not exists (select 1 from hc) then null else jsonb_build_object(
    'house', (select min(house) from hc),
    'mine', coalesce((select bool_or(user_id = auth.uid()) from hc), false),
    'members', (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'sex', sex, 'look', look) order by created_at, id) from hc),
    'domains', case when auth.uid() is not null then coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name,
                 'level', s.level, 'x', s.x, 'y', s.y, 'lord_id', hc.id, 'lord', hc.name) order by s.founded_at, s.id)
               from public.settlements s join hc on hc.id = s.character_id), '[]'::jsonb) end) end;
$$;
revoke all on function public.house_page(text) from public;
grant execute on function public.house_page(text) to anon, authenticated, service_role;
