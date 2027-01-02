-- Either a building or trees on a hex (the author, 01.01.2027: «Там, где уже есть постройка, не может быть деревьев. То есть там либо постройка,
-- либо деревья»): trees under a building, the central square too, are felled, and their wood goes to the settlement's storages (the author,
-- about the three buildings that stood on trees from before felling: «С древесиной»). What does not fit lies outside (economy.stow). docs/felling.md.

-- The trees of a hex are down at once: their wood to the storages of the settlement, of their quality; the hex has no trees any more. Once.
create function economy.fell_plot(p_x int, p_y int) returns void language plpgsql set search_path = '' as $$
declare g economy.plots; v_good smallint;
begin
  select * into g from economy.plots p where p.x = p_x and p.y = p_y for update;
  if not found or g.felled or not (g.trees ? 'work') then return; end if;
  select r.id into v_good from economy.resources r where r.code = g.trees->>'good';
  if v_good is not null and (g.trees->>'wood')::bigint > 0 then perform economy.stow(g.settlement_id, v_good, (g.trees->>'wood')::bigint, (g.trees->>'q')::int, 'felled', true); end if;
  update economy.plots p set trees = '{}', felled = true where p.x = p_x and p.y = p_y;
end $$;
revoke all on function economy.fell_plot(int, int) from public, anon, authenticated;

-- As in `trees_per_hex`; new: the centre keeps its trees until they are felled with the rest under buildings, at once, with their wood.
create or replace function public.economy_trees(p_settlement bigint, p_cells jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  perform 1 from economy.towns t where t.settlement_id = p_settlement for no key update;
  if not found then perform economy.fail('closed'); end if;
  if jsonb_typeof(p_cells) <> 'array' then perform economy.fail('bad_request'); end if;
  update economy.plots p set trees = case when p.land = 7 then '{}' else c.v end
    from (select (r->>0)::int x, (r->>1)::int y, (r->2) - 'n' v from jsonb_array_elements(p_cells) r
           where jsonb_typeof(r->2) = 'object' and (r->2->>'stage')::int between 1 and 6 and (r->2->>'wood')::bigint >= 0 and (r->2->>'q')::int between 0 and 10000
             and (r->2->>'work')::int between 60 and 86400 and (r->2->>'work')::int % 60 = 0
             and exists (select 1 from economy.resources g where g.code = r->2->>'good')) c
   where p.settlement_id = p_settlement and p.x = c.x and p.y = c.y and p.trees is null;
  update economy.plots p set trees = '{}' where p.settlement_id = p_settlement and p.trees is null;
  -- either a building or trees: under a building and on the central square they are felled now, with their wood
  for v in select g.x, g.y from economy.plots g where g.settlement_id = p_settlement and not g.felled and g.trees ? 'work'
      and (g.centre or exists (select 1 from economy.places q where q.x = g.x and q.y = g.y)) order by g.y, g.x loop
    perform economy.fell_plot(v.x, v.y);
  end loop;
end $$;
revoke all on function public.economy_trees(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.economy_trees(bigint, jsonb) to service_role;

-- The three buildings that stood on trees from before felling (01.01.2027): the trees of their hexes as supabase/functions/_shared/trees.js
-- gives them (fellingYield: the whole hex by species and stage), felled now with their wood. On a database without these hexes, nothing.
update economy.plots g set trees = v.t from (values
    (2527, 715, '{"sp":"pine","stage":6,"dead":false,"good":"pine_timber","wood":306000,"q":3600,"work":23640}'::jsonb),
    (5206, 928, '{"sp":"pine","stage":4,"dead":false,"good":"pine_timber","wood":87000,"q":2800,"work":17940}'::jsonb),
    (5206, 927, '{"sp":"pine","stage":5,"dead":false,"good":"pine_timber","wood":183000,"q":6700,"work":20460}'::jsonb)) v(x, y, t)
  where g.x = v.x and g.y = v.y and g.trees is null and not g.felled and exists (select 1 from economy.places q where q.x = g.x and q.y = g.y);
select economy.fell_plot(g.x, g.y) from economy.plots g where (g.x, g.y) in ((2527, 715), (5206, 928), (5206, 927)) and g.trees ? 'work';
