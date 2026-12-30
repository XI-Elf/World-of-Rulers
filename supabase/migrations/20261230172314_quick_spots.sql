-- The answer about an own settlement (economy_hex, economy_settlement, economy_do) spent about 80 ms of its 90 on `spots`:
-- economy.spot measured and sorted all the hexes of the domain anew for every type of building. Here they are measured once.
-- Which hex will do is decided by economy.fits, as for the building itself. The places are the same; economy.spot stays: the checks use it.
create function economy.spots(p_id bigint) returns jsonb language plpgsql stable set search_path = '' as $$
declare s public.settlements; v_free economy.plots[]; g economy.plots; b economy.building_types; v_out jsonb := '{}';
begin
  select * into s from public.settlements v where v.id = p_id;
  select array_agg(f order by private.cell_distance(s.x, s.y, f.x, f.y), f.y, f.x) into v_free from economy.plots f
   where f.settlement_id = p_id and not exists (select 1 from economy.places q where q.x = f.x and q.y = f.y);
  for b in select * from economy.building_types loop
    if b.base is null then
      foreach g in array coalesce(v_free, '{}') loop
        if economy.suits(g, b) and economy.fits(g, b) then v_out := v_out || jsonb_build_object(b.code, jsonb_build_array(g.x, g.y)); exit; end if;
      end loop;
    else -- the next stage: on the nearest finished building of the stage before it
      for g.x, g.y in select p.x, p.y from economy.places p where p.settlement_id = p_id and p.type = b.base and p.site_id is null
        order by private.cell_distance(s.x, s.y, p.x, p.y), p.y, p.x limit 1
      loop v_out := v_out || jsonb_build_object(b.code, jsonb_build_array(g.x, g.y)); end loop;
    end if;
  end loop;
  return v_out;
end $$;
revoke all on function economy.spots(bigint) from public, anon, authenticated;

-- As in construction, with the quick `spots`.
create or replace function economy.page(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select economy.view(p_id, p_mine) || jsonb_build_object('ground', exists (select 1 from economy.plots g where g.settlement_id = p_id),
      'places', (select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, q.site_id) order by q.y, q.x), '[]') from economy.places q where q.settlement_id = p_id),
      'staff', (select coalesce(jsonb_object_agg(w.type, w.crew), '{}') from economy.works w where w.settlement_id = p_id and w.crew > 0),
      'selling', (select coalesce(jsonb_agg(distinct r.code), '[]') from economy.orders o join economy.resources r on r.id = o.resource
                   where o.settlement_id = p_id and o.side = 'sell' and o.status = 'open' and o.open_units > 0 and o.expires_at > now()))
    || case when p_mine then jsonb_build_object(
      -- done: minutes of work, as `labour` of the type; lord: who works; was: the stage that is being replaced
      'sites', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'type', x.type, 'was', x.was, 'lord', x.lord_id, 'starts_at', x.starts_at, 'ends_at', x.ends_at, 'left', greatest(0, extract(epoch from x.ends_at - now())),
          'done', round(b.labour * least(1, extract(epoch from now() - x.starts_at) / extract(epoch from x.ends_at - x.starts_at)))) order by x.id), '[]')
        from economy.sites x join economy.building_types b on b.code = x.type where x.settlement_id = p_id),
      'spots', economy.spots(p_id)) else '{}' end;
$$;
