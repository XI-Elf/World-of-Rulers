-- Where a building may stand, by the author's almanac (js/encyclopedia, tools/enc50/sites.json; docs/almanac-places.md): the terrain
-- of the hex, the base it is raised on, the distance to a building of the same kind, a road beside it. New: a square may be laid out
-- on any free hex and turned into a market square. The distance from the centre stays without effect (the author, 30.12.2026).
-- Nothing is dropped; what already stands stays. Apply after `construction_works`.
alter table economy.plots add column terrain text[]; -- in the words of the almanac; null: not known yet, the function `economy` sends it
alter table economy.building_types
  add column terrain text[],                          -- where the almanac allows it; null: it names no terrain
  add column road boolean not null default false,       -- may be walked along: streets and squares
  add column needs_road boolean not null default false; -- only with a road on one of the six hexes around

insert into economy.building_types(code, sort, apart, labour, upkeep, wears, jobs)
  select 'square', max(sort) + 1, 2, 0, 0, false, '[{"job":"surveying","n":25,"need":{}},{"job":"earthworks","n":25,"need":{}}]' from economy.building_types;
update economy.building_types set labour = economy.minutes(jobs) where code = 'square';
update economy.building_types set base = 'square', apart = 16 where code = 'market';
update economy.building_types set road = true where code in ('square', 'market');
update economy.building_types set terrain = '{bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra,basalt,granite,guano,limestone,marble,sandstone,bank,coast}' where code = 'square';
update economy.building_types set terrain = '{bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra,basalt,granite,guano,limestone,marble,sandstone}' where code = 'market';
update economy.building_types set terrain = '{bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,marsh,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,saltmarsh,tin,tundra}' where code = 'yard';
update economy.building_types set terrain = '{bushland,chalk,clay,coal,copper,diamonds,emeralds,gold,ice,iron,lead,plateau,meadow,plain,rubies,salt,sapphires,schist,shrubland,silt,silver,slate,tin,tundra}' where code like 'barn%';

-- Another building of the same kind too near, in any domain. The centre of every settlement is a square.
create or replace function economy.crowded(g economy.plots, b economy.building_types) returns boolean language sql stable set search_path = '' as $$
  select b.apart > 0 and (exists (select 1 from economy.places q where q.x between g.x - b.apart and g.x + b.apart and q.y between g.y - 2 * b.apart and g.y + 2 * b.apart
      and rtrim(q.type, '0123456789') = rtrim(b.code, '0123456789') and private.cell_distance(q.x, q.y, g.x, g.y) < b.apart - 0.001)
    or (b.code = 'square' and exists (select 1 from public.settlements s where s.x between g.x - b.apart and g.x + b.apart and s.y between g.y - 2 * b.apart and g.y + 2 * b.apart
      and private.cell_distance(s.x, s.y, g.x, g.y) < b.apart - 0.001)));
$$;
-- Why it may not be built on this very hex now; null: it may. The next stage of the same building asks only for the stage before it.
create function economy.why(g economy.plots, b economy.building_types) returns text language sql stable set search_path = '' as $$
  select case
    when g.land = 7 then 'terrain'
    when b.base is null and (g.centre or exists (select 1 from economy.places q where q.x = g.x and q.y = g.y)) then 'taken'
    when b.base is not null and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y and q.type = b.base and q.site_id is null)
      and not (b.base = 'square' and g.centre and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y)) then 'base'
    when rtrim(b.base, '0123456789') = rtrim(b.code, '0123456789') then null
    when b.terrain is not null and g.terrain is not null and not g.terrain && b.terrain then 'terrain'
    when b.base is null and not economy.suits(g, b) then 'terrain'
    when economy.crowded(g, b) then 'near'
    when b.needs_road and not exists (select 1 from economy.places q join economy.building_types t on t.code = q.type where t.road and q.site_id is null
        and q.x between g.x - 1 and g.x + 1 and q.y between g.y - 1 and g.y + 1 and private.cell_distance(q.x, q.y, g.x, g.y) between 0.5 and 1.1)
      and not exists (select 1 from public.settlements s where s.x between g.x - 1 and g.x + 1 and s.y between g.y - 1 and g.y + 1 and private.cell_distance(s.x, s.y, g.x, g.y) between 0.5 and 1.1) then 'road'
  end;
$$;
create or replace function economy.fits(g economy.plots, b economy.building_types) returns boolean language sql stable set search_path = '' as $$ select economy.why(g, b) is null $$;

-- As in `quick_spots`; new: by economy.fits alone, also for a building raised on a square.
create or replace function economy.spots(p_id bigint) returns jsonb language plpgsql stable set search_path = '' as $$
declare s public.settlements; v_free economy.plots[]; v_some economy.plots[]; g economy.plots; b economy.building_types; v_out jsonb := '{}';
begin
  select * into s from public.settlements v where v.id = p_id;
  select array_agg(f order by private.cell_distance(s.x, s.y, f.x, f.y), f.y, f.x) into v_free from economy.plots f
   where f.settlement_id = p_id and not exists (select 1 from economy.places q where q.x = f.x and q.y = f.y);
  for b in select * from economy.building_types loop
    v_some := v_free;
    if b.base is not null then
      select array_agg(f order by private.cell_distance(s.x, s.y, f.x, f.y), f.y, f.x) into v_some from economy.plots f
       where f.settlement_id = p_id and ((b.base = 'square' and f.centre) or exists (select 1 from economy.places q where q.x = f.x and q.y = f.y and q.type = b.base));
    end if;
    foreach g in array coalesce(v_some, '{}') loop
      if (b.base is not null or economy.suits(g, b)) and not (b.terrain is not null and g.terrain is not null and not g.terrain && b.terrain) and economy.fits(g, b) then -- the cheap questions first
        v_out := v_out || jsonb_build_object(b.code, jsonb_build_array(g.x, g.y)); exit; end if;
    end loop;
  end loop;
  return v_out;
end $$;

-- Only the function `economy`: the terrain of every hex of the domain, once. p_kinds: [[terrain, …], …] of data/sites.json,
-- p_cells: [[y, x0, "021a…"], …], two hexadecimal digits a hex — the number of its set in p_kinds.
create function public.economy_terrain(p_settlement bigint, p_kinds jsonb, p_cells jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from economy.towns t where t.settlement_id = p_settlement for no key update;
  if not found then perform economy.fail('closed'); end if;
  update economy.plots p set terrain = coalesce((select array_agg(v) from jsonb_array_elements_text(p_kinds->c.n) v), '{}')
    from (select (r->>1)::int + i - 1 x, (r->>0)::int y, ('x' || substr(r->>2, 2 * i - 1, 2))::bit(8)::int n from jsonb_array_elements(p_cells) r cross join lateral generate_series(1, length(r->>2) / 2) i) c
   where p.settlement_id = p_settlement and p.x = c.x and p.y = c.y and p.terrain is null;
end $$;
revoke all on function public.economy_terrain(bigint, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.economy_terrain(bigint, jsonb, jsonb) to service_role;

-- As in `construction_works`; new: why — what may not be built here and the reason; terrain — of the hex, in the words of the almanac; null: not known yet.
create or replace function public.economy_hex(p_x int, p_y int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; j jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select d.settlement_id into v_id from public.domain_cells d where d.x = p_x and d.y = p_y;
  if v_id is null then return null; end if;
  j := public.economy_settlement(v_id) || jsonb_build_object('id', v_id);
  return j || (select jsonb_build_object('fits', coalesce(jsonb_agg(w.code order by w.sort) filter (where w.no is null), '[]'), 'why', coalesce(jsonb_object_agg(w.code, w.no) filter (where w.no is not null), '{}'))
      from (select b.code, b.sort, economy.why(g, b) no from economy.building_types b, economy.plots g where g.x = p_x and g.y = p_y) w)
    || coalesce((select jsonb_build_object('terrain', g.terrain) from economy.plots g where g.x = p_x and g.y = p_y), '{}')
    || case when (j->>'mine')::boolean then jsonb_build_object('repair', (select jsonb_build_object('jobs', r.jobs, 'labour', (select ceil(sum((v->>'work')::numeric) / 60) from jsonb_array_elements(r.jobs) v))
      from economy.places q cross join lateral (select 10000 - economy.worn(q, economy.day_at(now())) lack) l cross join lateral (select economy.repair_recipe(q.made, l.lack) jobs) r where q.x = p_x and q.y = p_y and q.site_id is null and l.lack > 0)) else '{}' end;
end $$;
revoke all on function economy.why(economy.plots, economy.building_types) from public, anon, authenticated;

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'almanac: %', v; end if;
end $$;
