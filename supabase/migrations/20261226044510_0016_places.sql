-- World of Rulers: buildings stand on hexes, and trade needs a market square (chosen by the author of the game, 25.12.2026).
-- Until now a settlement only counted its buildings (0015). Now each stands on one hex of the domain: the lord builds and
-- pulls down in person, standing there; workers, taxes, stocks and trade are managed from afar as before. A building still
-- takes as much land of the domain as economy.building_types says; the hex is where it stands and is seen.
-- The square in the centre can be rebuilt into a market square: orders are placed only on a market that has one. Carts
-- and the travelling merchant do not need it.
-- economy.sync stays as it is: it deletes a finished site, and the place of the building then loses its site_id.
-- Contains DROP CONSTRAINT (the kinds of the cell log), so the SQL editor may ask to confirm. Deploy order: this file, then the
-- function `economy` (it sends the hexes), then the site.

-- ---------- the hexes of a domain ----------
create table economy.plots (
  x int not null,
  y int not null,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  land smallint not null check (land between 0 and 7), -- codes of _shared/landuse.js: 1 arable, 2 forest, 3 stone, 4 iron, 5 stone with iron, 6 rough; 7 water
  shore boolean not null default false,  -- dry, with water of the domain next to it
  centre boolean not null default false, -- the square
  primary key (x, y)
);
create index plots_settlement on economy.plots (settlement_id);
create table economy.places ( -- one building on a hex, finished (site_id is null) or not
  x int not null,
  y int not null,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  type text not null references economy.building_types(code),
  site_id bigint unique references economy.sites(id) on delete set null,
  primary key (x, y)
);
create index places_settlement on economy.places (settlement_id);
alter table economy.plots enable row level security; -- no policies: only through the functions
alter table economy.places enable row level security;

-- `sort` goes on without gaps: economy.sync counts on it.
insert into economy.building_types(code, sort, land, cells, workers, housing, in1, in1_qty, in2, in2_qty, out, out_qty, timber, stone, labour, upkeep) values
  ('market', 12, null, 0, 0, 0, null, 0, null, 0, null, 0, 20000, 60000, 12000, 30000);

-- What may stand where: the market square in the centre and nothing else there; a fishing camp on the shore; land camps on their
-- land; the rest on any dry hex.
create function economy.suits(g economy.plots, b economy.building_types) returns boolean language sql immutable as $$ -- no search_path of its own: it is run for every hex and must be inlined
  select case when g.centre or b.code = 'market' then g.centre and b.code = 'market'
    when g.land = 7 then false when b.land is null then true
    when b.land = 'water' then g.shore when b.land = 'arable' then g.land = 1 when b.land = 'forest' then g.land = 2
    when b.land = 'stone' then g.land in (3, 5) when b.land = 'iron' then g.land in (4, 5) else g.land = 6 end;
$$;

-- The free hex nearest to the centre for a building of this type. Camps and fields keep 6 yin apart and leave the five yin round
-- the square to houses and workshops while there is room.
create function economy.spot(p_id bigint, b economy.building_types) returns economy.plots language sql stable set search_path = '' as $$
  select g from economy.plots g join public.settlements s on s.id = g.settlement_id
   where g.settlement_id = p_id and economy.suits(g, b) and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y)
   order by b.land is not null and (private.cell_distance(s.x, s.y, g.x, g.y) < 5 or exists (select 1 from economy.places q join economy.building_types t on t.code = q.type
                                            where q.settlement_id = p_id and t.land is not null and q.x between g.x - 6 and g.x + 6 and q.y between g.y - 6 and g.y + 6
                                              and private.cell_distance(q.x, q.y, g.x, g.y) < 6)),
     private.cell_distance(s.x, s.y, g.x, g.y), g.y, g.x limit 1;
$$;

create function economy.has_market(p_id bigint) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from economy.works w where w.settlement_id = p_id and w.type = 'market' and w.count > 0);
$$;

-- Only the function `economy`: the land of every hex of the domain, once. p_cells: [[y, x0, "1126…"], …], a digit a hex.
-- What was built before the hexes were known gets its places here.
create function public.economy_ground(p_settlement bigint, p_cells jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare b economy.building_types; g economy.plots; w record;
begin
  perform 1 from economy.towns t where t.settlement_id = p_settlement for update;
  if not found then perform economy.fail('closed'); end if;
  if exists (select 1 from economy.plots v where v.settlement_id = p_settlement) then return; end if;
  insert into economy.plots(x, y, settlement_id, land, centre)
    select (r->>1)::int + i - 1, (r->>0)::int, p_settlement, substr(r->>2, i, 1)::smallint, s.x = (r->>1)::int + i - 1 and s.y = (r->>0)::int
      from jsonb_array_elements(p_cells) r cross join lateral generate_series(1, length(r->>2)) i, public.settlements s where s.id = p_settlement;
  update economy.plots v set shore = true where v.settlement_id = p_settlement and v.land <> 7 and exists (select 1 from economy.plots n
    where n.settlement_id = p_settlement and n.land = 7 and n.x between v.x - 1 and v.x + 1 and n.y between v.y - 1 and v.y + 1 and private.cell_distance(n.x, n.y, v.x, v.y) < 1.1);
  for w in -- houses and workshops first, round the square
    select k.type, k.site from (
      select a.type, null::bigint as site from economy.works a cross join lateral generate_series(1, a.count) where a.settlement_id = p_settlement
      union all select a.type, a.id from economy.sites a where a.settlement_id = p_settlement) k
      join economy.building_types t on t.code = k.type order by t.land is not null, t.housing desc, t.sort, k.site nulls first
  loop
    select * into b from economy.building_types where code = w.type;
    g := economy.spot(p_settlement, b);
    if g.x is null then b.land := null; g := economy.spot(p_settlement, b); end if; -- no such hex is free: anywhere dry
    if g.x is null then perform economy.fail('no_land'); end if;
    insert into economy.places(x, y, settlement_id, type, site_id) values (g.x, g.y, p_settlement, w.type, w.site);
  end loop;
end $$;
revoke all on function public.economy_ground(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.economy_ground(bigint, jsonb) to service_role;

-- ---------- the log of a hex: building and pulling down ----------
alter table public.cell_events add column building text;
alter table public.cell_events drop constraint cell_events_kind_check;
alter table public.cell_events add constraint cell_events_kind_check check (kind in ('arrive', 'found', 'build', 'raze'));
create or replace function public.cell_log(p_x int, p_y int)
returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.pawns p join public.characters c on c.id = p.character_id
                  where c.user_id = auth.uid() and p.x = p_x and p.y = p_y and not private.pawn_walks(p)) then
    return null;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'kind', e.kind, 'lord', c.id, 'name', c.name,
                                      'settlement', s.id, 'title', s.name, 'building', e.building) order by e.at desc, e.id desc)
    from (select * from public.cell_events v where v.x = p_x and v.y = p_y and v.at <= now() order by v.at desc, v.id desc limit 50) e
    join public.characters c on c.id = e.character_id left join public.settlements s on s.id = e.settlement_id), '[]'::jsonb);
end $$;

-- ---------- the page ----------
-- economy.view and where everything stands: places [x, y, type, id of the site or null]; for the owner also spots, the nearest
-- hex to build each type on. ground: false — the hexes are not known yet, the browser asks the function `economy` for them.
create function economy.page(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select economy.view(p_id, p_mine) || jsonb_build_object('ground', exists (select 1 from economy.plots g where g.settlement_id = p_id),
      'places', (select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, q.site_id) order by q.y, q.x), '[]') from economy.places q where q.settlement_id = p_id))
    || case when p_mine then jsonb_build_object('spots', (select coalesce(jsonb_object_agg(b.code, jsonb_build_array((v.g).x, (v.g).y)), '{}')
      from economy.building_types b cross join lateral (select economy.spot(p_id, b) g offset 0) v where (v.g).x is not null)) else '{}' end;
$$;

create or replace function public.economy_settlement(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not economy.sync(p_id) then return jsonb_build_object('open', false); end if;
  return economy.page(p_id, economy.owned(p_id));
end $$;

-- The same for the page of a hex, with `fits`: what may be built on this very hex. Null: the hex belongs to nobody.
create function public.economy_hex(p_x int, p_y int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; j jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select d.settlement_id into v_id from public.domain_cells d where d.x = p_x and d.y = p_y;
  if v_id is null then return null; end if;
  j := public.economy_settlement(v_id) || jsonb_build_object('id', v_id);
  return j || jsonb_build_object('fits', (select coalesce(jsonb_agg(b.code order by b.sort), '[]') from economy.building_types b, economy.plots g
    where g.x = p_x and g.y = p_y and economy.suits(g, b) and not exists (select 1 from economy.places q where q.x = p_x and q.y = p_y)));
end $$;
revoke all on function public.economy_hex(int, int) from public, anon;
grant execute on function public.economy_hex(int, int) to authenticated;

-- As in 0015, with `market`: whether the settlement (and each of those nearby) has a market square.
create or replace function public.market_view(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return (select jsonb_build_object('market', economy.has_market(p_id),
    'goods', (select jsonb_object_agg(r.code, jsonb_build_object(
        'sell', (select coalesce(jsonb_agg(jsonb_build_array(x.price, x.n) order by x.price), '[]') from (select o.price, sum(o.open_units) n from economy.orders o
                  where o.market_id = p_id and o.resource = r.id and o.side = 'sell' and o.status = 'open' and o.expires_at > now() group by o.price order by o.price limit 10) x),
        'buy', (select coalesce(jsonb_agg(jsonb_build_array(x.price, x.n) order by x.price desc), '[]') from (select o.price, sum(o.open_units) n from economy.orders o
                  where o.market_id = p_id and o.resource = r.id and o.side = 'buy' and o.status = 'open' and o.expires_at > now() group by o.price order by o.price desc limit 10) x),
        'last', (select t.price from economy.trades t where t.market_id = p_id and t.resource = r.id order by t.at desc, t.id desc limit 1),
        'avg', (select round(sum(t.price::numeric * t.units) / sum(t.units)) from economy.trades t, economy.world w where t.market_id = p_id and t.resource = r.id and t.at > now() - interval '7 days' / w.days_per_day)))
      from economy.resources r),
    'near', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'name', n.name, 'house', n.house, 'yin', round(n.d), 'market', economy.has_market(n.id),
        'orders', (select count(*) from economy.orders o where o.market_id = n.id and o.status = 'open' and o.expires_at > now())) order by n.d, n.id), '[]') from (
        select s.id, s.name, c.house, private.cell_distance(s.x, s.y, h.x, h.y) d
          from public.settlements s join economy.towns t on t.settlement_id = s.id join public.characters c on c.id = s.character_id
         where s.id <> p_id order by d, s.id limit 10) n),
    'own', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'x', s.x, 'y', s.y, 'open', t.settlement_id is not null,
          'road', case when s.id = p_id then 0 else (select r.cost from economy.routes r where r.a = least(s.id, p_id) and r.b = greatest(s.id, p_id)) end) order by s.id), '[]')
        from public.settlements s left join economy.towns t on t.settlement_id = s.id join public.characters c on c.id = s.character_id where c.user_id = auth.uid()))
    from public.settlements h where h.id = p_id);
end $$;

-- As in 0015; new: build and raze on a hex and in person, orders only where there is a market square.
create or replace function public.economy_do(p_id bigint, p_action text, p_args jsonb, p_command uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_res jsonb; a jsonb := coalesce(p_args, '{}'); t economy.towns; b economy.building_types; r economy.resources; o economy.orders;
  v_type text := a->>'type'; v_x int; v_y int; v_lord bigint; v_plot economy.plots; v_n bigint; v_site economy.sites; v_money bigint; v_left numeric; v_to bigint; v_road int;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_command is null or jsonb_typeof(a) <> 'object' or pg_column_size(a) > 2000 then perform economy.fail('bad_request'); end if;
  insert into economy.commands(user_id, id) values (v_user, p_command) on conflict do nothing; -- waits for the same command in another request
  if not found then return (select c.result from economy.commands c where c.user_id = v_user and c.id = p_command); end if;
  if not private.rate_hit('economy:' || v_user::text, 60, 120) then raise exception 'too many' using errcode = '54000'; end if;
  if random() < 0.01 then delete from economy.commands where at < now() - interval '7 days'; end if;
  if not economy.owned(p_id) then perform economy.fail('not_yours'); end if;
  if not economy.sync(p_id) then perform economy.fail('closed'); end if;
  select * into t from economy.towns where settlement_id = p_id;

  if v_type is not null then
    select * into b from economy.building_types where code = v_type;
    if not found then perform economy.fail('bad_request'); end if;
  end if;
  if a ? 'resource' then
    select * into r from economy.resources where code = a->>'resource';
    if not found then perform economy.fail('bad_request'); end if;
  end if;
  begin
    v_n := (a->>'n')::bigint; v_to := (a->>'to')::bigint; v_x := (a->>'x')::int; v_y := (a->>'y')::int;
  exception when others then perform economy.fail('bad_request');
  end;

  if p_action in ('build', 'raze') then -- in person: the lord of the settlement stands on the hex
    if v_x is null or v_y is null or (p_action = 'build' and b.code is null) then perform economy.fail('bad_request'); end if;
    select s.character_id into v_lord from public.settlements s where s.id = p_id;
    if not exists (select 1 from public.pawns p where p.character_id = v_lord and p.x = v_x and p.y = v_y and not private.pawn_walks(p)) then perform economy.fail('not_here'); end if;
    select * into v_plot from economy.plots g where g.x = v_x and g.y = v_y and g.settlement_id = p_id;
    if not found then perform economy.fail('not_domain'); end if;
  end if;

  case p_action
  when 'build' then
    if exists (select 1 from economy.places q where q.x = v_x and q.y = v_y) then perform economy.fail('taken'); end if;
    if not economy.suits(v_plot, b) then perform economy.fail('bad_hex'); end if;
    if (select count(*) from economy.sites where settlement_id = p_id) >= 10 then perform economy.fail('many_sites'); end if;
    if b.land is not null and (t.land->>b.land)::bigint < b.cells
      + (select coalesce(sum(w.count * x.cells), 0) from economy.works w join economy.building_types x on x.code = w.type where w.settlement_id = p_id and x.land = b.land)
      + (select coalesce(sum(x.cells), 0) from economy.sites s join economy.building_types x on x.code = s.type where s.settlement_id = p_id and x.land = b.land) then
      perform economy.fail('no_land');
    end if;
    perform economy.take(p_id, 6::smallint, b.timber); perform economy.take(p_id, 7::smallint, b.stone);
    insert into economy.sites(settlement_id, type) values (p_id, b.code) returning * into v_site;
    insert into economy.places(x, y, settlement_id, type, site_id) values (v_x, v_y, p_id, b.code, v_site.id);
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (v_x, v_y, 'build', v_lord, p_id, b.code);
  when 'cancel_build' then -- the materials not used yet come back
    delete from economy.places where site_id = v_n and settlement_id = p_id; -- first: a place without a site is a finished building
    delete from economy.sites where id = v_n and settlement_id = p_id returning * into v_site;
    if v_site.id is null then perform economy.fail('gone'); end if;
    select * into b from economy.building_types where code = v_site.type;
    update economy.stocks set qty = qty + (case resource when 6 then b.timber else b.stone end::numeric * (b.labour - v_site.done) / b.labour)::bigint
      where settlement_id = p_id and resource in (6, 7);
  when 'raze' then
    if v_plot.centre then perform economy.fail('square'); end if;
    delete from economy.places where x = v_x and y = v_y and settlement_id = p_id and site_id is null returning type into v_type;
    if v_type is null or not found then perform economy.fail('gone'); end if;
    select * into b from economy.building_types where code = v_type;
    update economy.works set count = count - 1, crew = least(crew, (count - 1) * b.workers) where settlement_id = p_id and type = b.code and count > 0;
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (v_x, v_y, 'raze', v_lord, p_id, b.code);
  when 'crew' then
    if v_n is null or v_n < 0 then perform economy.fail('bad_request'); end if;
    update economy.works set crew = least(v_n, count * b.workers) where settlement_id = p_id and type = b.code;
    if not found then perform economy.fail('gone'); end if;
  when 'builders' then
    if v_n is null or v_n not between 0 and 10000 then perform economy.fail('bad_request'); end if;
    update economy.towns set builders = v_n where settlement_id = p_id;
  when 'tax' then
    if v_n is null or v_n not between 0 and 5000 then perform economy.fail('bad_request'); end if;
    update economy.towns set tax_bp = v_n where settlement_id = p_id;
  when 'ration' then
    if v_n is null or v_n not between 5000 and 12500 then perform economy.fail('bad_request'); end if;
    update economy.towns set ration_bp = v_n where settlement_id = p_id;
  when 'merchant' then
    -- The merchant pays 0.6 of the price and up to 0.4 more while the purse is full. The price falls as the purse empties,
    -- unit by unit, so selling in parts gives the same: purse(n) = (purse + 1.5 F) e^(−0.4 P n / F) − 1.5 F, F — a full purse.
    if r.id is null or v_n is null or v_n not between 1 and 1000000 then perform economy.fail('bad_request'); end if;
    v_left := (t.purse + 90000000) * exp(-0.4 * r.price * v_n / 60000000) - 90000000;
    if v_left < 0 then perform economy.fail('purse'); end if;
    v_money := floor(t.purse - v_left);
    perform economy.take(p_id, r.id, v_n * 1000);
    update economy.towns set cash = cash + v_money, purse = purse - v_money where settlement_id = p_id;
    insert into economy.ledger(settlement_id, reason, delta, resource, qty) values (p_id, 'merchant', v_money, r.id, v_n * 1000);
  when 'order' then
    if r.id is null or v_to is null then perform economy.fail('bad_order'); end if;
    if exists (select 1 from economy.towns where settlement_id = v_to) and not economy.has_market(v_to) then perform economy.fail('no_market'); end if;
    begin perform (a->>'price')::bigint, (a->>'days')::int; exception when others then perform economy.fail('bad_order'); end;
    perform economy.place(p_id, v_to, r.id, a->>'side', (a->>'price')::bigint, v_n, coalesce((a->>'days')::int, 7));
    perform economy.sync(p_id);
  when 'cancel_order' then
    select * into o from economy.orders where id = v_n and settlement_id = p_id and status = 'open' for update;
    if not found then perform economy.fail('gone'); end if;
    update economy.orders set status = 'cancelled', escrow = 0 where id = o.id;
    delete from economy.events where settlement_id = p_id and kind = 'expire' and ref = o.id;
    if o.side = 'sell' then update economy.stocks set qty = qty + o.open_units * 1000 where settlement_id = p_id and resource = o.resource; end if;
    perform economy.pay(p_id, 'refund', o.escrow, o.resource);
    perform economy.sync(p_id);
  when 'ship' then -- to another settlement, one's own or a stranger's
    if r.id is null or v_n is null or v_n not between 1 and 1000000 or v_to is null or v_to = p_id then perform economy.fail('bad_request'); end if;
    if not exists (select 1 from economy.towns where settlement_id = v_to) then perform economy.fail('closed'); end if;
    v_road := economy.road(p_id, v_to);
    v_money := v_n * v_road * 300 * r.bulk;
    perform economy.take(p_id, r.id, v_n * 1000);
    perform economy.spend(p_id, 'freight', v_money, r.id, v_n * 1000);
    perform economy.send(p_id, v_to, r.id, v_n * 1000, v_money, v_road);
  else perform economy.fail('bad_request');
  end case;

  v_res := economy.page(p_id, true);
  update economy.commands set result = v_res where user_id = v_user and id = p_command;
  return v_res;
end $$;

revoke all on all tables in schema economy from public, anon, authenticated;
revoke all on all functions in schema economy from public, anon, authenticated;
