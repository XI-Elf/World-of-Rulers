-- World of Rulers: where one builds does not depend on the distance from the centre of the settlement (author of the game, 30.12.2026).
-- The old centre for huts and the storage, and the ban on barns next to the square, are gone. What stays: one hex, one building;
-- the ground suits it; barns of one settlement keep 4 yin apart from each other; the market square is the square rebuilt.
-- Contains DROP FUNCTION and DROP COLUMN of these two rules only, so the SQL editor may ask to confirm. No data of players changes.

-- As in `construction`, without the distance from the centre.
create or replace function economy.fits(g economy.plots, b economy.building_types) returns boolean language sql stable set search_path = '' as $$
  select case when b.base is not null then exists (select 1 from economy.places q where q.x = g.x and q.y = g.y and q.type = b.base and q.site_id is null)
    else economy.suits(g, b) and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y) and not economy.crowded(g, b) end;
$$;
-- The nearest hex to the centre where it fits: only a suggestion of the page, any other hex will do.
create or replace function economy.spot(p_id bigint, b economy.building_types) returns economy.plots language plpgsql stable set search_path = '' as $$
declare s public.settlements; r economy.plots;
begin
  select * into s from public.settlements v where v.id = p_id;
  if b.base is not null then
    select g.* into r from economy.places q join economy.plots g on g.x = q.x and g.y = q.y where q.settlement_id = p_id and q.type = b.base and q.site_id is null
      order by private.cell_distance(s.x, s.y, g.x, g.y), g.y, g.x limit 1;
    return r;
  end if;
  for r in select g.* from economy.plots g where g.settlement_id = p_id and economy.suits(g, b)
    and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y) order by private.cell_distance(s.x, s.y, g.x, g.y), g.y, g.x
  loop
    if not economy.crowded(r, b) then return r; end if;
  end loop;
  return null;
end $$;
-- As in `construction`, without `near` and `far`.
create or replace function public.economy_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('days_per_day', (select days_per_day from economy.world), 'food_price', 400000, 'fee_bp', 300, 'freight', 300, 'purse', 60000000, 'supply_bp', 12500,
    'resources', (select jsonb_agg(jsonb_build_object('code', r.code, 'price', r.price, 'bulk', r.bulk, 'spoil', r.spoil, 'food', r.food) order by r.id) from economy.resources r),
    'buildings', (select jsonb_agg(jsonb_build_object('code', b.code, 'land', b.land, 'cells', b.cells, 'workers', b.workers, 'housing', b.housing,
        'in', (select coalesce(jsonb_object_agg(r.code, case r.id when b.in1 then b.in1_qty else b.in2_qty end), '{}') from economy.resources r where r.id in (b.in1, b.in2)),
        'out', o.code, 'out_qty', b.out_qty, 'timber', b.timber, 'stone', b.stone, 'labour', b.labour, 'jobs', b.jobs, 'base', b.base, 'store', b.store, 'upkeep', b.upkeep, 'apart', b.apart) order by b.sort)
      from economy.building_types b left join economy.resources o on o.id = b.out));
$$;

drop function economy.ring(economy.building_types, int, double precision);
alter table economy.building_types drop column near, drop column far;
