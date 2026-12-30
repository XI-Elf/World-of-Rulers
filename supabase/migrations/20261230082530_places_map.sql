-- World of Rulers: what players built, for the map, the minimap of a hex and the photo of a hex (author, 30.12.2026:
-- «Последствия действий должны отображаться на карте… Построенная площадь должна быть видна как на карте так и на
-- мини карте. Так и на фото гекса»). Read-only: every building on a hex (economy.places), finished or still a site,
-- of every settlement — the same that any signed-in player already sees on the page of that domain. Razing a
-- building deletes its row, so the map shows the hex as it was. Felling is not in the game yet: there is nothing
-- to return for it.
-- Answer: [[x, y, type, building]] — building: true while it is a construction site.
create or replace function public.places_map(p_x int default null, p_y int default null, p_r int default null)
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, q.site_id is not null) order by q.y, q.x), '[]'::jsonb)
    from economy.places q
   where p_x is null or p_y is null or p_r is null
      or (q.x between p_x - p_r and p_x + p_r and private.cell_distance(q.x, q.y, p_x, p_y) <= p_r);
$$;
revoke all on function public.places_map(int, int, int) from public, anon;
grant execute on function public.places_map(int, int, int) to authenticated;
