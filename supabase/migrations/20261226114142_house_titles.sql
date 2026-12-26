-- World of Rulers: the house page as in the author's sample (26.12.2026): under the house name the date it was founded
-- (its first lord), its characters with their titles (head of each settlement they hold), a row of portraits and a row of
-- domains. Titles come from the settlements, nothing is invented. A lord's domains get their id, so the lord page links
-- to the domain pages. Same rules as before: domains only for signed-in players.

create or replace function public.house_page(p_house text)
returns jsonb language sql security definer set search_path = '' stable as $$
  with hc as (select c.* from public.characters c where lower(c.house) = lower(btrim(coalesce(p_house, ''))))
  select case when not exists (select 1 from hc) then null else jsonb_build_object(
    'house', (select min(house) from hc),
    'founded', (select (min(created_at) at time zone 'utc')::date from hc),
    'mine', coalesce((select bool_or(user_id = auth.uid()) from hc), false),
    'members', (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'sex', sex, 'look', look) order by created_at, id) from hc),
    'domains', case when auth.uid() is not null then coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name,
                 'level', s.level, 'x', s.x, 'y', s.y, 'lord_id', hc.id, 'lord', hc.name) order by s.founded_at, s.id)
               from public.settlements s join hc on hc.id = s.character_id), '[]'::jsonb) end) end;
$$;
revoke all on function public.house_page(text) from public;
grant execute on function public.house_page(text) to anon, authenticated, service_role;

create or replace function public.lord_page(p_id bigint)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
      'created_at', (c.created_at at time zone 'utc')::date, 'mine', coalesce(c.user_id = auth.uid(), false),
      'settlements', case when auth.uid() is not null then coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'x', s.x, 'y', s.y,
                         'level', s.level, 'land', s.land, 'founded_at', s.founded_at, 'founder', s.founder_id = c.id) order by s.founded_at, s.id)
                         from public.settlements s where s.character_id = c.id), '[]'::jsonb) end)
    from public.characters c where c.id = p_id;
$$;
revoke all on function public.lord_page(bigint) from public;
grant execute on function public.lord_page(bigint) to anon, authenticated, service_role;

create or replace function public.lord_me()
returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return (select jsonb_build_object('id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look, 'created_at', c.created_at,
      'x', p.x, 'y', p.y, 'walk', private.pawn_walk(p),
      'settlements', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'x', s.x, 'y', s.y, 'level', s.level, 'land', s.land,
                                 'founded_at', s.founded_at, 'founder', s.founder_id = c.id) order by s.founded_at, s.id)
                                 from public.settlements s where s.character_id = c.id), '[]'::jsonb))
    from public.characters c left join public.pawns p on p.character_id = c.id where c.id = private.settle_lord(auth.uid()));
end $$;
revoke all on function public.lord_me() from public, anon;
grant execute on function public.lord_me() to authenticated;
