-- The trees of a hex are one resource, not a count (the author, 01.01.2027: «деревья ресурс а не количество… количество текстур… никак не
-- должно быть связано с количеством древесины»; chosen: «гекс целиком по стадии и породе»). What felling yields and how long it takes come
-- from the kind and the age of the trees for the whole hex; how many trees the picture shows matters no more (docs/felling.md).
-- The trees that the function `economy` sent by the old rule (wood and time for each tree, summed) are forgotten and sent again;
-- felled hexes and the trees of constructions already begun stay as they are. Apply after `felling`.

-- As in `felling`; new: no count of trees is asked for.
create or replace function public.economy_trees(p_settlement bigint, p_cells jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from economy.towns t where t.settlement_id = p_settlement for no key update;
  if not found then perform economy.fail('closed'); end if;
  if jsonb_typeof(p_cells) <> 'array' then perform economy.fail('bad_request'); end if;
  update economy.plots p set trees = case when p.centre or p.land = 7 then '{}' else c.v end
    from (select (r->>0)::int x, (r->>1)::int y, (r->2) - 'n' v from jsonb_array_elements(p_cells) r
           where jsonb_typeof(r->2) = 'object' and (r->2->>'stage')::int between 1 and 6 and (r->2->>'wood')::bigint >= 0 and (r->2->>'q')::int between 0 and 10000
             and (r->2->>'work')::int between 60 and 86400 and (r->2->>'work')::int % 60 = 0
             and exists (select 1 from economy.resources g where g.code = r->2->>'good')) c
   where p.settlement_id = p_settlement and p.x = c.x and p.y = c.y and p.trees is null;
  update economy.plots p set trees = '{}' where p.settlement_id = p_settlement and p.trees is null;
end $$;
revoke all on function public.economy_trees(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.economy_trees(bigint, jsonb) to service_role;

update economy.plots p set trees = null where p.trees is not null and not p.felled;
