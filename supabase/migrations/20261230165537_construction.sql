-- World of Rulers: construction by the document of the author of the game «Stroitelstvo-poseleniya» (30.12.2026).
-- * The lord of the settlement stands on a hex and works there in person. The work takes real hours, and until it is over or
--   cancelled the lord does not leave the hex and starts nothing else.
-- * Every kind of work (carpentry, cladding, joinery…) needs its own materials.
-- * An upgrade replaces the building on the same hex: one hex, one building. The old stage serves until the new one is ready.
-- * Huts (1 to 6 on a hex), an open storage and a barn of four stages. What is the author's and what is an assumption:
--   docs/construction.md.
-- Before this file a building was made by the common pool of builders at midnight (0015); that is gone, with the action `builders`.
-- Contains DROP CONSTRAINT and changes of the two market squares under construction, so the SQL editor may ask to confirm.

-- ---------- goods ----------
-- economy.sync counts on ids without gaps. Fasteners: 28 pieces cost 2/13 of 12 m³ of wood in the document, about 0.05 of a coin here.
insert into economy.resources(id, code, price, bulk, spoil, food) values (10, 'nails', 50000, 1, 0, false), (11, 'screws', 50000, 1, 0, false);
insert into economy.stocks(settlement_id, resource, qty) -- the first settlers bring some, as for a new settlement (economy_open below)
  select t.settlement_id, v.id, v.qty from economy.towns t, (values (10::smallint, 100000), (11::smallint, 12000)) v(id, qty);

-- ---------- rules ----------
alter table economy.building_types
  add column jobs jsonb not null default '[]', -- [{ job, n, need: { resource: thousandths } }]: n — amount of work
  add column base text references economy.building_types(code), -- the stage it replaces; null: built on a free hex
  add column store int not null default 0,     -- m³; shown only, the stock has no limits yet
  add column near boolean not null default false, -- only in the old centre: economy.reach
  add column far boolean not null default false,  -- not on the hexes next to the square
  add column apart int not null default 0;     -- yin to another building of the same kind (codes without the digit)
comment on column economy.building_types.labour is 'minutes of work of a lord, from jobs: economy.minutes';

-- Minutes for one unit of work: a hut (60 units) took the ruler of the document 9:51 to 11:13 hours, an open storage (20) 1:51.
create function economy.minutes(p_jobs jsonb) returns bigint language sql immutable set search_path = '' as $$
  select ceil(coalesce(sum((j->>'n')::numeric * case j->>'job' when 'earthworks' then 5.5 else 10 end), 0))::bigint from jsonb_array_elements(p_jobs) j;
$$;
create function economy.needs(p_jobs jsonb) returns table(resource smallint, qty bigint) language sql stable set search_path = '' as $$
  select r.id, sum(n.value::bigint)::bigint from jsonb_array_elements(p_jobs) j cross join lateral jsonb_each_text(coalesce(j->'need', '{}')) n
    join economy.resources r on r.code = n.key group by r.id;
$$;

-- `sort` goes on without gaps from 1. Cladding is in m² for a barn and in m³ for a hut: the same work ×25 with 25 nails is
-- 125 m² of the one and 7 m³ of the other, so 400 m² are 22.4 m³ and 300 m² are 16.8 m³.
insert into economy.building_types(code, sort, housing, base, store, near, far, apart, labour, upkeep, jobs)
  select 'hut' || g, 1 + g, 10 * g, case when g > 1 then 'hut' || g - 1 end, 5 * g, true, false, 0, 0, 0,
    '[{"job":"carpentry","n":25,"need":{"timber":4000}},{"job":"cladding","n":25,"need":{"timber":7000,"nails":25000}},{"job":"joinery","n":10,"need":{"timber":1000,"screws":3000}}]'
    from generate_series(1, 6) g order by g;
insert into economy.building_types(code, sort, base, store, near, far, apart, labour, upkeep, jobs) values
  ('yard', 8, null, 1200, true, false, 0, 0, 0, '[{"job":"earthworks","n":20,"need":{}}]'),
  ('barn1', 9, null, 150, false, true, 4, 0, 0, '[{"job":"carpentry","n":25,"need":{"timber":4000}},{"job":"cladding","n":25,"need":{"timber":7000,"nails":25000}},{"job":"joinery","n":10,"need":{"timber":1000,"screws":3000}}]'),
  ('barn2', 10, 'barn1', 250, false, true, 4, 0, 0, '[{"job":"carpentry","n":60,"need":{"timber":13000}},{"job":"cladding","n":80,"need":{"timber":22400,"nails":80000}},{"job":"joinery","n":30,"need":{"timber":3000,"screws":8000}}]'),
  ('barn3', 11, 'barn2', 500, false, true, 4, 0, 0, '[{"job":"carpentry","n":60,"need":{"timber":13000}},{"job":"cladding","n":80,"need":{"timber":22400,"nails":80000}},{"job":"joinery","n":30,"need":{"timber":3000,"screws":8000}}]'),
  ('barn4', 12, 'barn3', 650, false, true, 4, 0, 0, '[{"job":"carpentry","n":40,"need":{"timber":10000}},{"job":"cladding","n":60,"need":{"timber":16800,"nails":60000}},{"job":"joinery","n":20,"need":{"timber":2000,"screws":5000}}]');
-- the market square of the author's reference book (first stage): surveying ×5 on the square, no materials
update economy.building_types set jobs = '[{"job":"surveying","n":5,"need":{}}]' where code = 'market';
update economy.building_types b set labour = economy.minutes(b.jobs), -- timber and stone: sums, for the pages opened before this change
  timber = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 6), 0), stone = coalesce((select d.qty from economy.needs(b.jobs) d where d.resource = 7), 0);

-- ---------- a construction ----------
alter table economy.sites drop column done,
  add column was text references economy.building_types(code), -- the stage it replaces
  add column lord_id bigint references public.characters(id) on delete set null, -- who works; null: begun before this migration
  add column starts_at timestamptz not null default now(),
  add column ends_at timestamptz not null default now() + interval '50 minutes'; -- the default is for the market squares already begun
alter table economy.sites alter column ends_at drop default;
create index sites_lord on economy.sites (lord_id);
alter table economy.events drop constraint events_kind_check;
alter table economy.events add constraint events_kind_check check (kind in ('goods', 'money', 'expire', 'built'));
-- The squares already begun need no materials now: 20 timber and 60 stone come back, and the work ends by itself.
insert into economy.events(settlement_id, due_at, kind, reason, ref) select x.settlement_id, x.ends_at, 'built', 'build', x.id from economy.sites x;
update economy.stocks k set qty = k.qty + d.n * case k.resource when 6 then 20000 else 60000 end
  from (select x.settlement_id, count(*) n from economy.sites x where x.type = 'market' group by 1) d where d.settlement_id = k.settlement_id and k.resource in (6, 7);

-- The lord at work stays on the hex: appearing elsewhere and walking are refused ('pawn: busy'), moving within the hex is not.
create function private.pawn_works(p_character bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from economy.sites x where x.lord_id = p_character and x.ends_at > now());
$$;
create function private.pawn_stays() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.pawn_works(new.character_id) then perform private.pawn_fail('busy'); end if;
  return new;
end $$;
revoke all on function private.pawn_works(bigint), private.pawn_stays() from public, anon, authenticated;
create trigger pawn_stays before update on public.pawns for each row when (new.x is distinct from old.x or new.y is distinct from old.y) execute function private.pawn_stays();

-- ---------- where ----------
-- The old centre, yin from the square: a hut stood one hex from it and was not offered two hexes from it, in a hamlet.
-- A village and a town have a wider one: an assumption, the document gives no exact border.
create function economy.ring(b economy.building_types, p_level int, p_yin double precision) returns boolean language sql immutable as $$ -- like economy.suits: run for every hex, must be inlined
  select (not b.near or p_yin < 2 * greatest(1, p_level) - 0.9) and (not b.far or p_yin > 1.1);
$$;
-- Another building of the same kind is too close.
create function economy.crowded(g economy.plots, b economy.building_types) returns boolean language sql stable set search_path = '' as $$
  select b.apart > 0 and exists (select 1 from economy.places q where q.settlement_id = g.settlement_id and q.x between g.x - b.apart and g.x + b.apart
    and rtrim(q.type, '0123456789') = rtrim(b.code, '0123456789') and private.cell_distance(q.x, q.y, g.x, g.y) < b.apart - 0.001);
$$;
-- Whether this may be built on this very hex now: a new building on a free hex, or the next stage on the one before it.
create function economy.fits(g economy.plots, b economy.building_types) returns boolean language sql stable set search_path = '' as $$
  select case when b.base is not null then exists (select 1 from economy.places q where q.x = g.x and q.y = g.y and q.type = b.base and q.site_id is null)
    else economy.suits(g, b) and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y) and not economy.crowded(g, b)
      and exists (select 1 from public.settlements s where s.id = g.settlement_id and economy.ring(b, s.level, private.cell_distance(s.x, s.y, g.x, g.y))) end;
$$;
-- The nearest hex to the centre where it fits.
create or replace function economy.spot(p_id bigint, b economy.building_types) returns economy.plots language plpgsql stable set search_path = '' as $$
declare s public.settlements; r economy.plots;
begin
  select * into s from public.settlements v where v.id = p_id;
  if b.base is not null then
    select g.* into r from economy.places q join economy.plots g on g.x = q.x and g.y = q.y where q.settlement_id = p_id and q.type = b.base and q.site_id is null
      order by private.cell_distance(s.x, s.y, g.x, g.y), g.y, g.x limit 1;
    return r;
  end if;
  for r in select g.* from economy.plots g where g.settlement_id = p_id and economy.suits(g, b) and economy.ring(b, s.level, private.cell_distance(s.x, s.y, g.x, g.y))
    and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y) order by private.cell_distance(s.x, s.y, g.x, g.y), g.y, g.x
  loop
    if not economy.crowded(r, b) then return r; end if;
  end loop;
  return null;
end $$;

-- ---------- the passage of time ----------
-- As in 0015, without the daily work of builders: a construction ends at its own hour, by an event `built`.
create or replace function economy.sync(p_id bigint) returns boolean language plpgsql set search_path = '' as $$
declare
  t economy.towns; e economy.events; o economy.orders; b economy.building_types; v_types economy.building_types[]; v_goal bigint := economy.day_at(now());
  q bigint[]; v_spoil int[]; v_count int[]; v_crew int[]; v_made bigint[]; v_used bigint[]; n int; i int;
  v_site economy.sites; -- a construction that is over
  v_wages bigint := 0; v_tax bigint := 0; v_food bigint := 0; v_upkeep bigint := 0; -- of the current month
  v_left bigint; v_labour bigint; v_wu bigint; v_total bigint; v_out bigint; v_bonus bigint; v_house bigint; v_keep bigint;
  v_paid bigint; v_levy bigint; v_need bigint; v_eaten bigint; v_bite bigint; v_pay bigint; v_mood bigint; v_ratio bigint; v_grow bigint; v_new bigint;
  v_eday bigint; v_flow record;
begin
  select * into t from economy.towns where settlement_id = p_id for update;
  if not found then return false; end if;
  if t.day >= v_goal and not exists (select 1 from economy.events v where v.settlement_id = p_id and v.due_at <= now()) then return true; end if;

  select array_agg(bt order by bt.sort) into v_types from economy.building_types bt;
  n := array_length(v_types, 1);
  select array_agg(coalesce(k.qty, 0) order by r.id), array_agg(r.spoil order by r.id) into q, v_spoil
    from economy.resources r left join economy.stocks k on k.resource = r.id and k.settlement_id = p_id;
  select array_agg(coalesce(w.count, 0) order by bt.sort), array_agg(coalesce(w.crew, 0) order by bt.sort) into v_count, v_crew
    from economy.building_types bt left join economy.works w on w.type = bt.code and w.settlement_id = p_id;

  loop
    select * into e from economy.events v where v.settlement_id = p_id and v.due_at <= now() order by v.due_at, v.id limit 1;
    v_eday := case when e.id is null then v_goal else least(economy.day_at(e.due_at), v_goal) end;

    while t.day < v_eday loop -- one game day
      v_labour := t.persons * 45 / 100; v_left := v_labour; v_total := 0; v_keep := 0;
      v_made := array_fill(0::bigint, array[n]); v_used := v_made;
      for i in 1..n loop
        b := v_types[i];
        v_keep := v_keep + v_count[i] * b.upkeep;
        if b.workers = 0 or v_count[i] = 0 then continue; end if;
        v_wu := least(v_crew[i], v_count[i] * b.workers) * 1000::bigint;
        v_wu := least(v_wu, v_left);
        if b.in1 is not null then v_wu := least(v_wu, q[b.in1] * b.workers * 1000 / b.in1_qty); end if;
        if b.in2 is not null then v_wu := least(v_wu, q[b.in2] * b.workers * 1000 / b.in2_qty); end if;
        if v_wu <= 0 then continue; end if;
        if b.in1 is not null then q[b.in1] := q[b.in1] - ceil(v_wu::numeric * b.in1_qty / (b.workers * 1000))::bigint; end if;
        if b.in2 is not null then q[b.in2] := q[b.in2] - ceil(v_wu::numeric * b.in2_qty / (b.workers * 1000))::bigint; end if;
        v_out := v_wu * b.out_qty / (b.workers * 1000);
        if b.land is not null then -- work on the land with tools gives a fifth more; 100 worker-days wear out one
          v_bonus := least(v_wu, q[9] * 100);
          v_out := v_out + v_bonus * b.out_qty / (b.workers * 5000);
          q[9] := q[9] - v_bonus / 100;
        end if;
        q[b.out] := q[b.out] + v_out;
        v_made[i] := v_out; v_used[i] := v_wu;
        v_left := v_left - v_wu; v_total := v_total + v_wu;
      end loop;
      -- wages, one coin for a worker-day; an empty treasury pays what it has
      v_paid := least(t.cash, v_total * 1000); v_levy := v_paid * t.tax_bp / 10000;
      t.cash := t.cash - v_paid + v_levy; t.wealth := t.wealth + v_paid - v_levy;
      v_wages := v_wages - v_paid; v_tax := v_tax + v_levy;
      -- food: what spoils first is eaten first; paid at 0.4 of a coin while the households have money
      v_need := t.persons * t.ration_bp / 10000; v_eaten := 0;
      foreach i in array array[5, 4, 3] loop
        v_bite := least(q[i], v_need - v_eaten); q[i] := q[i] - v_bite; v_eaten := v_eaten + v_bite;
      end loop;
      v_pay := least(t.wealth, v_eaten * 400);
      t.wealth := t.wealth - v_pay; t.cash := t.cash + v_pay; v_food := v_food + v_pay;
      -- upkeep disappears from the game
      v_keep := least(t.cash, v_keep); t.cash := t.cash - v_keep; v_upkeep := v_upkeep - v_keep;
      -- well-being: food, housing, wages against the price of food, order (always full for now)
      v_house := 0;
      for i in 1..n loop v_house := v_house + v_count[i] * v_types[i].housing * 1000::bigint; end loop;
      if t.persons > 0 then
        v_ratio := least(1250000, v_eaten * 1000000 / t.persons);
        v_mood := v_ratio * 50 / 100 + least(1000000, v_house * 1000000 / t.persons) * 20 / 100
          + least(1000000, (v_paid - v_levy) * 1000000 / (t.persons * 400)) * 15 / 100 + 150000;
        t.mood := t.mood + round((v_mood - t.mood) / 30.0)::int;
        t.fed := t.fed + round((v_ratio - t.fed) / 30.0)::int;
        -- births and deaths, ppm a year; hunger below 0.7 of a ration kills
        v_grow := case when t.mood < 650000 then -(650000 - t.mood) * 12 / 100 when t.mood <= 1000000 then (t.mood - 650000) * 12 / 350
          else 12000 + (t.mood - 1000000) * 8 / 1000 end - greatest(0, 700000 - t.fed) * 2;
        v_new := round(t.persons::numeric * v_grow / 365000000)::bigint;
        -- newcomers: a good life, free housing and food for ten days bring up to 1 % a day
        if t.mood > 800000 and v_house > t.persons and q[3] + q[4] + q[5] >= 10 * v_need then
          v_new := v_new + least(v_house - t.persons, round(t.persons::numeric * least(t.mood - 800000, 200000) / 20000000)::bigint);
        end if;
        t.persons := greatest(least(t.persons, 10000), t.persons + v_new); -- the last ten stay
      end if;
      for i in 1..array_length(q, 1) loop q[i] := q[i] - ceil(q[i]::numeric * v_spoil[i] / 1000000)::bigint; end loop;
      t.purse := least(60000000, t.purse + 1000000);
      t.last := null;
      t.day := t.day + 1;
      if t.day % 30 = 0 or t.day = v_eday then
        for v_flow in select * from (values ('wages', v_wages), ('tax', v_tax), ('food', v_food), ('upkeep', v_upkeep)) f(reason, delta) where delta <> 0 loop
          insert into economy.books as k(settlement_id, month, reason, delta) values (p_id, (t.day - 1) / 30, v_flow.reason, v_flow.delta)
            on conflict (settlement_id, month, reason) do update set delta = k.delta + excluded.delta;
        end loop;
        v_wages := 0; v_tax := 0; v_food := 0; v_upkeep := 0;
      end if;
      if t.day = v_eday then
        t.last := jsonb_build_object('labour', v_labour, 'busy', v_total, 'need', v_need, 'eaten', v_eaten, 'wages', v_paid, 'due', v_total * 1000, 'tax', v_levy,
          'food', v_pay, 'upkeep', v_keep, 'people', v_new,
          'made', (select jsonb_object_agg(v_types[g].code, jsonb_build_array(v_used[g], v_made[g])) from generate_series(1, n) g where v_count[g] > 0));
      end if;
    end loop;

    exit when e.id is null;
    if e.kind = 'goods' then q[e.resource] := q[e.resource] + e.qty;
    elsif e.kind = 'money' then
      t.cash := t.cash + e.money;
      insert into economy.ledger(settlement_id, at, reason, delta, resource, qty) values (p_id, e.due_at, e.reason, e.money, e.resource, nullif(e.qty, 0));
    elsif e.kind = 'built' then -- the work is over: a new building, or the next stage instead of the one before it
      select * into v_site from economy.sites x where x.id = e.ref;
      if found then
        select bt.sort into i from economy.building_types bt where bt.code = v_site.type;
        v_count[i] := v_count[i] + 1; v_crew[i] := v_crew[i] + v_types[i].workers;
        if v_site.was is not null then
          select bt.sort into i from economy.building_types bt where bt.code = v_site.was;
          v_count[i] := greatest(0, v_count[i] - 1); v_crew[i] := least(v_crew[i], v_count[i] * v_types[i].workers);
        end if;
        update economy.places q set type = v_site.type, site_id = null where q.site_id = v_site.id;
        delete from economy.sites x where x.id = v_site.id;
      end if;
    else -- an order ran out: what is left of it comes back
      select * into o from economy.orders where id = e.ref and status = 'open' for update;
      if found then
        update economy.orders set status = 'expired', escrow = 0 where id = o.id;
        if o.side = 'sell' then q[o.resource] := q[o.resource] + o.open_units * 1000; end if;
        t.cash := t.cash + o.escrow;
        if o.escrow > 0 then insert into economy.ledger(settlement_id, at, reason, delta, resource) values (p_id, e.due_at, 'refund', o.escrow, o.resource); end if;
      end if;
    end if;
    delete from economy.events where id = e.id;
  end loop;

  update economy.towns set day = t.day, cash = t.cash, wealth = t.wealth, persons = t.persons, mood = t.mood, fed = t.fed, purse = t.purse,
    last = coalesce(t.last, last) where settlement_id = p_id;
  insert into economy.stocks(settlement_id, resource, qty) select p_id, g, q[g] from generate_series(1, array_length(q, 1)) g
    on conflict (settlement_id, resource) do update set qty = excluded.qty;
  insert into economy.works(settlement_id, type, count, crew) select p_id, v_types[g].code, v_count[g], v_crew[g] from generate_series(1, n) g
    where v_count[g] > 0 or exists (select 1 from economy.works w where w.settlement_id = p_id and w.type = v_types[g].code)
    on conflict (settlement_id, type) do update set count = excluded.count, crew = excluded.crew;
  -- a village has housing for 250, a town for 1500 (numbers of the author, 23.12.2026); a settlement does not go down
  select coalesce(sum(w.count * bt.housing), 0) into v_house from economy.works w join economy.building_types bt on bt.code = w.type where w.settlement_id = p_id;
  update public.settlements x set level = case when v_house >= 1500 then 3 else 2 end
    where x.id = p_id and v_house >= 250 and x.level < case when v_house >= 1500 then 3 else 2 end;
  return true;
end $$;

-- As in only_squares, with fasteners for the first huts.
create or replace function public.economy_open(p_settlement bigint, p_land jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_people bigint;
begin
  if not exists (select 1 from public.settlements s where s.id = p_settlement) then perform economy.fail('gone'); end if;
  v_people := least(100, greatest(20, (coalesce((p_land->>'water')::bigint / 20 * 9000, 0) + coalesce((p_land->>'forest')::bigint / 40 * 8000, 0)
    + coalesce((p_land->>'rough')::bigint / 60 * 5000, 0) + coalesce((p_land->>'arable')::bigint / 40 * 12000, 0))::numeric * 7 / 10000));
  insert into economy.towns(settlement_id, day, land, cash, wealth, persons, purse, builders)
    values (p_settlement, economy.day_at(now()), p_land, 1500000000, 500000000, v_people * 1000, 60000000, 4) on conflict (settlement_id) do nothing;
  if not found then return; end if;
  insert into economy.ledger(settlement_id, reason, delta) values (p_settlement, 'grant', 1500000000);
  insert into economy.stocks(settlement_id, resource, qty)
    select p_settlement, r.id, case r.code when 'bread' then v_people * 15000
      when 'timber' then 400000 when 'stone' then 100000 when 'tools' then 10000 when 'nails' then 100000 when 'screws' then 12000 else 0 end from economy.resources r;
end $$;

-- ---------- the page ----------
-- As in 0015, without `sites`: they are in economy.page.
create or replace function economy.view(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('open', true, 'mine', p_mine, 'day', t.day, 'persons', t.persons, 'mood', t.mood,
      'housing', (select coalesce(sum(w.count * b.housing), 0) from economy.works w join economy.building_types b on b.code = w.type where w.settlement_id = p_id),
      'works', (select coalesce(jsonb_object_agg(w.type, case when p_mine then jsonb_build_array(w.count, w.crew) else jsonb_build_array(w.count) end), '{}') from economy.works w where w.settlement_id = p_id and w.count > 0))
    || case when not p_mine then '{}'::jsonb else jsonb_build_object(
      'land', t.land, 'cash', t.cash, 'wealth', t.wealth, 'fed', t.fed, 'purse', t.purse, 'tax_bp', t.tax_bp, 'ration_bp', t.ration_bp, 'builders', t.builders, 'last', t.last,
      'next', extract(epoch from w.at0 - now()) + (t.day + 1 - w.day0) * 86400.0 / w.days_per_day,
      'stocks', (select jsonb_object_agg(r.code, s.qty) from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = p_id),
      'orders', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'market', o.market_id, 'name', m.name, 'resource', r.code, 'side', o.side, 'price', o.price,
          'units', o.units, 'open', o.open_units, 'expires_at', o.expires_at) order by o.id desc), '[]')
        from economy.orders o join economy.resources r on r.id = o.resource join public.settlements m on m.id = o.market_id where o.settlement_id = p_id and o.status = 'open' and o.expires_at > now()),
      'carts', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'out', c.from_id = p_id, 'other', o.id, 'name', o.name, 'resource', r.code, 'qty', c.qty, 'arrives_at', c.arrives_at) order by c.arrives_at), '[]')
        from economy.shipments c join economy.resources r on r.id = c.resource left join public.settlements o on o.id = case when c.from_id = p_id then c.to_id else c.from_id end
       where (c.from_id = p_id or c.to_id = p_id) and c.arrives_at > now()),
      'books', (select coalesce(jsonb_object_agg(k.reason, k.delta), '{}') from economy.books k where k.settlement_id = p_id and k.month = (t.day - 1) / 30),
      'ledger', (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'reason', l.reason, 'delta', l.delta, 'resource', l.resource, 'qty', l.qty) order by l.id desc), '[]')
        from (select g.*, r.code from economy.ledger g left join economy.resources r on r.id = g.resource where g.settlement_id = p_id order by g.id desc limit 30) l0
        cross join lateral (select l0.id, l0.at, l0.reason, l0.delta, l0.code as resource, l0.qty) l)) end
    from economy.towns t, economy.world w where t.settlement_id = p_id;
$$;

-- As in 0022: `sites` with the hours of work, `staff` without builders.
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
      'spots', (select coalesce(jsonb_object_agg(b.code, jsonb_build_array((v.g).x, (v.g).y)), '{}')
      from economy.building_types b cross join lateral (select economy.spot(p_id, b) g offset 0) v where (v.g).x is not null)) else '{}' end;
$$;

-- As in 0016; `fits` also has the next stage of what stands here.
create or replace function public.economy_hex(p_x int, p_y int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; j jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select d.settlement_id into v_id from public.domain_cells d where d.x = p_x and d.y = p_y;
  if v_id is null then return null; end if;
  j := public.economy_settlement(v_id) || jsonb_build_object('id', v_id);
  return j || jsonb_build_object('fits', (select coalesce(jsonb_agg(b.code order by b.sort), '[]') from economy.building_types b, economy.plots g
    where g.x = p_x and g.y = p_y and economy.fits(g, b)));
end $$;

-- As in 0015, with the kinds of work, stages and places.
create or replace function public.economy_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('days_per_day', (select days_per_day from economy.world), 'food_price', 400000, 'fee_bp', 300, 'freight', 300, 'purse', 60000000, 'supply_bp', 12500,
    'resources', (select jsonb_agg(jsonb_build_object('code', r.code, 'price', r.price, 'bulk', r.bulk, 'spoil', r.spoil, 'food', r.food) order by r.id) from economy.resources r),
    'buildings', (select jsonb_agg(jsonb_build_object('code', b.code, 'land', b.land, 'cells', b.cells, 'workers', b.workers, 'housing', b.housing,
        'in', (select coalesce(jsonb_object_agg(r.code, case r.id when b.in1 then b.in1_qty else b.in2_qty end), '{}') from economy.resources r where r.id in (b.in1, b.in2)),
        'out', o.code, 'out_qty', b.out_qty, 'timber', b.timber, 'stone', b.stone, 'labour', b.labour, 'jobs', b.jobs, 'base', b.base, 'store', b.store, 'upkeep', b.upkeep, 'near', b.near, 'far', b.far, 'apart', b.apart) order by b.sort)
      from economy.building_types b left join economy.resources o on o.id = b.out));
$$;

-- As in 0016; new: build with the kinds of work, stages and hours, cancel_build, supply; gone: builders.
create or replace function public.economy_do(p_id bigint, p_action text, p_args jsonb, p_command uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_res jsonb; a jsonb := coalesce(p_args, '{}'); t economy.towns; b economy.building_types; r economy.resources; o economy.orders;
  v_type text := a->>'type'; v_x int; v_y int; v_lord bigint; v_plot economy.plots; v_n bigint; v_site economy.sites; v_money bigint; v_left numeric; v_to bigint; v_road int; v_was text; v_need record;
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
    perform 1 from public.pawns p where p.character_id = v_lord and p.x = v_x and p.y = v_y and not private.pawn_walks(p) for update; -- one work at a time
    if not found then perform economy.fail('not_here'); end if;
    select * into v_plot from economy.plots g where g.x = v_x and g.y = v_y and g.settlement_id = p_id;
    if not found then perform economy.fail('not_domain'); end if;
  end if;

  case p_action
  when 'build' then
    if private.pawn_works(v_lord) then perform economy.fail('busy'); end if;
    select q.type, q.site_id into v_was, v_n from economy.places q where q.x = v_x and q.y = v_y;
    if v_n is not null or (v_was is not null and v_was is distinct from b.base) then perform economy.fail('taken'); end if;
    if not economy.fits(v_plot, b) then perform economy.fail('bad_hex'); end if;
    if b.land is not null and (t.land->>b.land)::bigint < b.cells
      + (select coalesce(sum(w.count * x.cells), 0) from economy.works w join economy.building_types x on x.code = w.type where w.settlement_id = p_id and x.land = b.land)
      + (select coalesce(sum(x.cells), 0) from economy.sites s join economy.building_types x on x.code = s.type where s.settlement_id = p_id and x.land = b.land) then
      perform economy.fail('no_land');
    end if;
    for v_need in select * from economy.needs(b.jobs) loop perform economy.take(p_id, v_need.resource, v_need.qty); end loop;
    insert into economy.sites(settlement_id, type, was, lord_id, ends_at) values (p_id, b.code, v_was, v_lord, now() + make_interval(secs => b.labour * 60.0)) returning * into v_site;
    insert into economy.places(x, y, settlement_id, type, site_id) values (v_x, v_y, p_id, b.code, v_site.id)
      on conflict (x, y) do update set site_id = excluded.site_id; -- an old stage stands and serves until the new one is ready
    insert into economy.events(settlement_id, due_at, kind, reason, ref) values (p_id, v_site.ends_at, 'built', 'build', v_site.id);
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (v_x, v_y, 'build', v_lord, p_id, b.code);
  when 'cancel_build' then -- the materials not used yet come back; the stage that was being replaced stays
    select * into v_site from economy.sites where id = v_n and settlement_id = p_id;
    if not found then perform economy.fail('gone'); end if;
    if v_site.was is null then delete from economy.places where site_id = v_n; end if; -- first: a place without a site is a finished building
    delete from economy.sites where id = v_n;
    delete from economy.events where settlement_id = p_id and kind = 'built' and ref = v_n;
    select * into b from economy.building_types where code = v_site.type;
    update economy.stocks k set qty = k.qty + floor(d.qty * greatest(0, least(1, extract(epoch from v_site.ends_at - now()) / extract(epoch from v_site.ends_at - v_site.starts_at))))::bigint
      from economy.needs(b.jobs) d where k.settlement_id = p_id and k.resource = d.resource;
  when 'supply' then -- the missing materials of a building, from the travelling merchant, in whole units
    if b.code is null then perform economy.fail('bad_request'); end if;
    if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
    for v_need in select d.resource, x.price, ceil((d.qty - coalesce(k.qty, 0)) / 1000.0)::bigint as units
      from economy.needs(b.jobs) d join economy.resources x on x.id = d.resource left join economy.stocks k on k.settlement_id = p_id and k.resource = d.resource
     where d.qty > coalesce(k.qty, 0) order by d.resource
    loop
      perform economy.spend(p_id, 'merchant', v_need.units * v_need.price * 5 / 4, v_need.resource, v_need.units * 1000);
      insert into economy.stocks(settlement_id, resource, qty) values (p_id, v_need.resource, v_need.units * 1000)
        on conflict (settlement_id, resource) do update set qty = economy.stocks.qty + excluded.qty;
    end loop;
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

revoke all on all functions in schema economy from public, anon, authenticated;
