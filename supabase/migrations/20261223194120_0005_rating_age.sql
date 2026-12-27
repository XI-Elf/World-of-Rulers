-- World of Rulers: the first of the seven ratings, "age": how many days a lord has lived.
-- The other six (wealth, strength, population, kills, losses, vassals) have nothing to count yet.
-- Open to everyone, like the rating page. Account ids and exact creation times are not returned.
-- Lords of players away for more than 30 days are left out until the player returns.
-- Returns the first p_limit places, plus the signed-in player's own lords wherever they stand.
create or replace function public.rating_age(p_limit int default 100)
returns table(place bigint, name text, house text, sex text, look text, days int, mine boolean)
language sql security definer set search_path = '' stable as $$
  with lords as (
    select row_number() over (order by c.created_at, c.id) as place, c.name, c.house, c.sex, c.look,
           floor(extract(epoch from now() - c.created_at) / 86400)::int as days,
           coalesce(c.user_id = auth.uid(), false) as mine
      from public.characters c join public.players p on p.user_id = c.user_id
     where p.last_seen > now() - interval '30 days'
  )
  select l.place, l.name, l.house, l.sex, l.look, l.days, l.mine from lords l
   where l.place <= least(greatest(coalesce(p_limit, 100), 1), 100) or l.mine
   order by l.place;
$$;
revoke all on function public.rating_age(int) from public;
grant execute on function public.rating_age(int) to anon, authenticated, service_role;
