-- World of Rulers: the economy of settlements, first version (technical guide of the author of the game, 25.12.2026).
-- people → labour → land and production → stocks → food → market → carts → money → taxes → people.
--
-- Nothing runs in the background. A settlement (economy.towns) is brought up to date when somebody looks at it or acts:
-- economy.sync plays the whole game days that have passed, in memory, and applies in order of time what came from outside
-- (economy.events: goods on the way, money of trades, orders that ran out). The result does not depend on how often it is
-- called. Only events cross from one settlement to another, so a transaction locks one settlement and never two.
--
-- Whole numbers only: money in micros (1 coin = 1 000 000), goods in thousandths, people in thousandths, labour in
-- thousandths of a worker-day, shares in millionths (ppm). Goods and money set aside (orders, building sites, carts) leave
-- the stock at once and are kept in the row that needs them: they cannot be spent twice.
-- Money appears only as the starting grant and from the travelling merchant, whose purse is limited; it disappears as the
-- market fee, freight and upkeep. Everything else moves it from hand to hand.
--
-- The browser has no access to the schema: it calls economy_settlement, economy_do, market_view, economy_catalog.
-- Errors for the browser are raised as 'economy: <code>' (texts: js/economystrings.js).

create schema if not exists economy;
revoke all on schema economy from public, anon, authenticated;

-- ---------- time ----------
-- The author, 25.12.2026: one to one, a game day is a real day (it begins at midnight UTC). To change the pace: select economy.set_pace(n).
create table economy.world (
  one boolean primary key default true check (one),
  day0 bigint not null,
  at0 timestamptz not null,
  days_per_day int not null check (days_per_day between 1 and 1440)
);
insert into economy.world(day0, at0, days_per_day) values (0, date_trunc('day', now(), 'UTC'), 1);

create function economy.day_at(p_at timestamptz) returns bigint language sql stable set search_path = '' as $$
  select w.day0 + floor(extract(epoch from p_at - w.at0) * w.days_per_day / 86400)::bigint from economy.world w;
$$;
create function economy.set_pace(p_days int) returns void language sql set search_path = '' as $$
  update economy.world set day0 = economy.day_at(now()), at0 = now(), days_per_day = p_days;
$$;

-- ---------- rules: goods and buildings ----------
create table economy.resources (
  id smallint primary key,
  code text not null unique,
  price bigint not null,          -- what the merchant with a full purse pays, micros for one unit
  bulk int not null default 1,    -- freight of one unit: this × 300 micros for one yin of even road
  spoil int not null default 0,   -- lost in a day, ppm
  food boolean not null default false -- one unit feeds one person for a day
);
insert into economy.resources(id, code, price, bulk, spoil, food) values
  (1, 'wheat', 250000, 1, 1000, false), (2, 'flour', 350000, 1, 3000, false), (3, 'bread', 400000, 1, 10000, true),
  (4, 'meat', 450000, 1, 20000, true), (5, 'fish', 400000, 1, 30000, true), (6, 'timber', 600000, 2, 0, false),
  (7, 'stone', 800000, 3, 0, false), (8, 'ore', 1000000, 2, 0, false), (9, 'tools', 5000000, 1, 0, false);

-- Production of one building with its full crew in one day. land: which cells of the domain it takes, `cells` of them.
create table economy.building_types (
  code text primary key,
  sort smallint not null unique,  -- who gets workers first when there are too few
  land text, cells int not null default 0,
  workers int not null default 0,
  housing int not null default 0,
  in1 smallint references economy.resources(id), in1_qty bigint not null default 0,
  in2 smallint references economy.resources(id), in2_qty bigint not null default 0,
  out smallint references economy.resources(id), out_qty bigint not null default 0,
  timber bigint not null default 0, stone bigint not null default 0, -- materials of a new one
  labour bigint not null,         -- work of building it
  upkeep bigint not null          -- coins a day
);
insert into economy.building_types(code, sort, land, cells, workers, housing, in1, in1_qty, in2, in2_qty, out, out_qty, timber, stone, labour, upkeep) values
  ('fishery',     1, 'water',  20, 3,  0, null,    0, null,    0,    5,   9000, 20000,     0,   6000, 30000),
  ('hunter',      2, 'forest', 40, 3,  0, null,    0, null,    0,    4,   8000, 10000,     0,   4000, 30000),
  ('pasture',     3, 'rough',  60, 2,  0, null,    0, null,    0,    4,   5000, 10000,     0,   4000, 30000),
  ('field',       4, 'arable', 40, 3,  0, null,    0, null,    0,    1,  12000, 10000,     0,   6000, 30000),
  ('mill',        5, null,      0, 2,  0,    1, 100000, null,  0,    2,  80000, 60000, 40000,  20000, 30000),
  ('bakery',      6, null,      0, 4,  0,    2,  80000, null,  0,    3, 100000, 40000, 40000,  16000, 30000),
  ('woodcutter',  7, 'forest', 40, 3,  0, null,    0, null,    0,    6,   6000, 10000,     0,   4000, 30000),
  ('quarry',      8, 'stone',   5, 4,  0, null,    0, null,    0,    7,   6000, 30000,     0,   8000, 30000),
  ('mine',        9, 'iron',    5, 4,  0, null,    0, null,    0,    8,   4000, 50000,     0,  12000, 30000),
  ('forge',      10, null,      0, 3,  0,    8,   4000,    6, 6000,  9,   2000, 40000, 40000,  16000, 30000),
  ('house',      11, null,      0, 0, 40, null,    0, null,    0, null,      0, 60000,     0,  12000,  10000);

-- ---------- state ----------
create table economy.towns (
  settlement_id bigint primary key references public.settlements(id) on delete cascade,
  opened_at timestamptz not null default now(),
  day bigint not null,                      -- the game days before this one are played
  land jsonb not null,                      -- cells of the domain: { arable, forest, rough, water, stone, iron }
  cash bigint not null check (cash >= 0),   -- the treasury
  wealth bigint not null check (wealth >= 0), -- the money of the households
  persons bigint not null check (persons >= 0),
  mood int not null default 1000000,        -- well-being, smoothed over a month, ppm
  fed int not null default 1000000,         -- share of the food needed, smoothed over a month, ppm
  purse bigint not null check (purse >= 0), -- of the travelling merchant
  tax_bp int not null default 1000 check (tax_bp between 0 and 5000),          -- on wages, 1/100 of a per cent
  ration_bp int not null default 10000 check (ration_bp between 5000 and 12500), -- bread for a person a day
  builders int not null default 4 check (builders >= 0),
  last jsonb                                -- the last day played, for the page
);
create table economy.stocks (
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  resource smallint not null references economy.resources(id),
  qty bigint not null check (qty >= 0),
  primary key (settlement_id, resource)
);
create table economy.works ( -- finished buildings of one type
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  type text not null references economy.building_types(code),
  count int not null check (count >= 0),
  crew int not null default 0 check (crew >= 0),
  primary key (settlement_id, type)
);
create table economy.sites ( -- under construction, one after another; the materials are already here
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  type text not null references economy.building_types(code),
  done bigint not null default 0
);
create index sites_settlement on economy.sites (settlement_id, id);
create table economy.events ( -- what comes to a settlement from outside; a row disappears when it is applied
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  due_at timestamptz not null,
  kind text not null check (kind in ('goods', 'money', 'expire')),
  reason text not null,
  resource smallint references economy.resources(id),
  qty bigint not null default 0 check (qty >= 0),
  money bigint not null default 0 check (money >= 0),
  ref bigint
);
create index events_due on economy.events (settlement_id, due_at, id);
create table economy.orders (
  id bigint generated always as identity primary key,
  market_id bigint not null references economy.towns(settlement_id) on delete cascade, -- whose market
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade, -- who trades
  resource smallint not null references economy.resources(id),
  side text not null check (side in ('buy', 'sell')),
  price bigint not null check (price between 1000 and 1000000000), -- micros for one unit
  units bigint not null check (units between 1 and 1000000),
  open_units bigint not null check (open_units between 0 and units),
  freight bigint not null default 0, -- micros for one unit between the market and the trader's settlement
  escrow bigint not null default 0 check (escrow >= 0), -- money set aside: price of a purchase and freight
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'done', 'cancelled', 'expired'))
);
create index orders_sell on economy.orders (market_id, resource, price, id) where side = 'sell' and status = 'open';
create index orders_buy on economy.orders (market_id, resource, price desc, id) where side = 'buy' and status = 'open';
create index orders_owner on economy.orders (settlement_id, id desc);
create table economy.trades (
  id bigint generated always as identity primary key,
  market_id bigint references economy.towns(settlement_id) on delete set null,
  resource smallint not null references economy.resources(id),
  units bigint not null, price bigint not null, fee bigint not null,
  buyer bigint references economy.towns(settlement_id) on delete set null,
  seller bigint references economy.towns(settlement_id) on delete set null,
  at timestamptz not null default now()
);
create index trades_market on economy.trades (market_id, resource, at desc);
create table economy.shipments (
  id bigint generated always as identity primary key,
  from_id bigint references economy.towns(settlement_id) on delete set null,
  to_id bigint references economy.towns(settlement_id) on delete cascade,
  resource smallint not null references economy.resources(id),
  qty bigint not null check (qty > 0),
  freight bigint not null,
  sent_at timestamptz not null default now(),
  arrives_at timestamptz not null
);
create index shipments_to on economy.shipments (to_id, arrives_at desc);
create index shipments_from on economy.shipments (from_id, arrives_at desc);
create table economy.routes ( -- roads found by a browser and checked by the function `economy`; the terrain does not change
  a bigint not null references public.settlements(id) on delete cascade,
  b bigint not null references public.settlements(id) on delete cascade,
  cost int not null check (cost > 0), -- cells, rough ground twice, water four times (as for a pawn)
  primary key (a, b), check (a < b)
);
-- Money of the treasury: single operations one by one (append-only), daily flows summed up by months of 30 days.
-- The treasury is always equal to the sum of both.
create table economy.ledger (
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  at timestamptz not null default now(),
  reason text not null,
  delta bigint not null,
  resource smallint references economy.resources(id),
  qty bigint
);
create index ledger_settlement on economy.ledger (settlement_id, id desc);
create table economy.books (
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  month bigint not null,
  reason text not null check (reason in ('wages', 'tax', 'food', 'upkeep')),
  delta bigint not null,
  primary key (settlement_id, month, reason)
);
create table economy.commands ( -- a repeated request gets the first answer
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  result jsonb,
  at timestamptz not null default now(),
  primary key (user_id, id)
);
create index commands_at on economy.commands (at);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'economy' loop
    execute format('alter table economy.%I enable row level security', t); -- no policies: only through the functions
  end loop;
end $$;

create function economy.fail(p_code text) returns void language plpgsql set search_path = '' as $$
begin raise exception 'economy: %', p_code using errcode = '22023'; end $$;

-- ---------- the passage of time ----------
-- Brings a settlement up to now() and leaves its row locked. false: the settlement has no economy yet.
create function economy.sync(p_id bigint) returns boolean language plpgsql set search_path = '' as $$
declare
  t economy.towns; e economy.events; o economy.orders; b economy.building_types; v_types economy.building_types[]; v_goal bigint := economy.day_at(now());
  q bigint[]; v_spoil int[]; v_count int[]; v_crew int[]; v_made bigint[]; v_used bigint[]; n int; i int;
  v_sites bigint[]; v_site_type int[]; v_done bigint[]; s int := 1; -- s: the site in work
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
  select coalesce(array_agg(x.id order by x.id), '{}'), coalesce(array_agg(bt.sort::int order by x.id), '{}'), coalesce(array_agg(x.done order by x.id), '{}')
    into v_sites, v_site_type, v_done from economy.sites x join economy.building_types bt on bt.code = x.type where x.settlement_id = p_id;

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
      -- construction: whoever is left, up to the number of builders
      v_wu := least(t.builders * 1000::bigint, v_left);
      while v_wu > 0 and s <= coalesce(array_length(v_sites, 1), 0) loop
        i := v_site_type[s];
        v_bite := least(v_wu, v_types[i].labour - v_done[s]);
        v_done[s] := v_done[s] + v_bite; v_wu := v_wu - v_bite; v_left := v_left - v_bite; v_total := v_total + v_bite;
        exit when v_done[s] < v_types[i].labour;
        v_count[i] := v_count[i] + 1; v_crew[i] := v_crew[i] + v_types[i].workers;
        s := s + 1;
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
  insert into economy.works(settlement_id, type, count, crew) select p_id, v_types[g].code, v_count[g], v_crew[g] from generate_series(1, n) g where v_count[g] > 0
    on conflict (settlement_id, type) do update set count = excluded.count, crew = excluded.crew;
  delete from economy.sites x where x.settlement_id = p_id and x.id = any (v_sites[1:s - 1]);
  update economy.sites x set done = d.done from unnest(v_sites[s:], v_done[s:]) d(id, done) where x.id = d.id and x.done <> d.done;
  -- a village has housing for 250, a town for 1500 (numbers of the author, 23.12.2026); a settlement does not go down
  select coalesce(sum(w.count * bt.housing), 0) into v_house from economy.works w join economy.building_types bt on bt.code = w.type where w.settlement_id = p_id;
  update public.settlements x set level = case when v_house >= 1500 then 3 else 2 end
    where x.id = p_id and v_house >= 250 and x.level < case when v_house >= 1500 then 3 else 2 end;
  return true;
end $$;

-- ---------- opening: only the function `economy`, which counts the land of the domain ----------
-- The first settlers bring money, food and materials and take up the land that feeds them best; poor land gets fewer people.
create function public.economy_open(p_settlement bigint, p_land jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare b economy.building_types; v_feed bigint := 0; v_people bigint; v_n int; v_can bigint; v_hands int; v_fields int := 0;
begin
  if not exists (select 1 from public.settlements s where s.id = p_settlement) then perform economy.fail('gone'); end if;
  select least(100, greatest(20, sum((p_land->>bt.land)::bigint / bt.cells * bt.out_qty) * 7 / 10000)) into v_people
    from economy.building_types bt where bt.code in ('field', 'fishery', 'hunter', 'pasture');
  insert into economy.towns(settlement_id, day, land, cash, wealth, persons, purse, builders)
    values (p_settlement, economy.day_at(now()), p_land, 1500000000, 500000000, v_people * 1000, 60000000, 4) on conflict (settlement_id) do nothing;
  if not found then return; end if;
  insert into economy.ledger(settlement_id, reason, delta) values (p_settlement, 'grant', 1500000000);
  v_hands := v_people * 45 / 100 - 6; -- the mill and the bakery
  for b in select * from economy.building_types bt where bt.code in ('field', 'fishery', 'hunter', 'pasture') order by array_position(array['field', 'fishery', 'hunter', 'pasture'], bt.code) loop
    v_can := (p_land->>b.land)::bigint / b.cells;
    v_n := least(v_can, ceil(greatest(0, v_people * 1100 - v_feed)::numeric / b.out_qty), v_hands / b.workers);
    if b.code = 'field' then
      if v_n < 2 then continue; end if;
      v_fields := v_n;
    end if;
    if v_n > 0 then
      insert into economy.works(settlement_id, type, count, crew) values (p_settlement, b.code, v_n, v_n * b.workers);
      v_feed := v_feed + v_n * b.out_qty; v_hands := v_hands - v_n * b.workers;
    end if;
  end loop;
  if v_fields > 0 then insert into economy.works(settlement_id, type, count, crew) values (p_settlement, 'mill', 1, 2), (p_settlement, 'bakery', 1, 4); end if;
  insert into economy.works(settlement_id, type, count) values (p_settlement, 'house', ceil(v_people * 1.2 / 40)::int);
  insert into economy.stocks(settlement_id, resource, qty)
    select p_settlement, r.id, case r.code when 'bread' then v_people * 15000 when 'wheat' then case when v_fields > 0 then v_people * 10000 else 0 end
      when 'timber' then 400000 when 'stone' then 100000 when 'tools' then 10000 else 0 end from economy.resources r;
end $$;

-- A checked road between two settlements; a shorter one found later replaces it.
create function public.economy_route(p_a bigint, p_b bigint, p_cost int) returns void language sql security definer set search_path = '' as $$
  insert into economy.routes as r(a, b, cost) values (least(p_a, p_b), greatest(p_a, p_b), p_cost)
    on conflict (a, b) do update set cost = least(r.cost, excluded.cost);
$$;
revoke all on function public.economy_open(bigint, jsonb), public.economy_route(bigint, bigint, int) from public, anon, authenticated;
grant execute on function public.economy_open(bigint, jsonb), public.economy_route(bigint, bigint, int) to service_role;

-- ---------- market and carts ----------
create function economy.road(p_a bigint, p_b bigint) returns int language plpgsql stable set search_path = '' as $$
declare v int;
begin
  if p_a = p_b then return 0; end if;
  select r.cost into v from economy.routes r where r.a = least(p_a, p_b) and r.b = greatest(p_a, p_b);
  if v is null then perform economy.fail('no_road'); end if; -- the browser finds the road, sends it and tries again
  return v;
end $$;

-- A cart is on the way as long as a pawn: 3 seconds a cell of even ground.
create function economy.send(p_from bigint, p_to bigint, p_resource smallint, p_qty bigint, p_freight bigint, p_road int) returns void language plpgsql set search_path = '' as $$
declare v_at timestamptz := now() + make_interval(secs => p_road * 3);
begin
  insert into economy.shipments(from_id, to_id, resource, qty, freight, arrives_at) values (p_from, p_to, p_resource, p_qty, p_freight, v_at);
  insert into economy.events(settlement_id, due_at, kind, reason, resource, qty) values (p_to, v_at, 'goods', 'cart', p_resource, p_qty);
end $$;

create function economy.pay(p_to bigint, p_reason text, p_money bigint, p_resource smallint default null, p_qty bigint default 0) returns void language sql set search_path = '' as $$
  insert into economy.events(settlement_id, due_at, kind, reason, money, resource, qty) select p_to, now(), 'money', p_reason, p_money, p_resource, p_qty where p_money > 0;
$$;

-- Takes money or goods of a settlement that is synced and locked by this transaction.
create function economy.spend(p_id bigint, p_reason text, p_money bigint, p_resource smallint default null, p_qty bigint default null) returns void language plpgsql set search_path = '' as $$
begin
  if p_money <= 0 then return; end if;
  update economy.towns set cash = cash - p_money where settlement_id = p_id and cash >= p_money;
  if not found then perform economy.fail('no_money'); end if;
  insert into economy.ledger(settlement_id, reason, delta, resource, qty) values (p_id, p_reason, -p_money, p_resource, p_qty);
end $$;
create function economy.take(p_id bigint, p_resource smallint, p_qty bigint) returns void language plpgsql set search_path = '' as $$
begin
  if p_qty <= 0 then return; end if;
  update economy.stocks set qty = qty - p_qty where settlement_id = p_id and resource = p_resource and qty >= p_qty;
  if not found then perform economy.fail('no_goods'); end if;
end $$;

-- A new order meets the opposite ones: the best price first, then the earlier; the price is that of the earlier order.
create function economy.place(p_id bigint, p_market bigint, p_resource smallint, p_side text, p_price bigint, p_units bigint, p_days int) returns bigint language plpgsql set search_path = '' as $$
declare o economy.orders; m economy.orders; v_buy economy.orders; v_sell economy.orders; v_n bigint; v_fee bigint; v_road int; v_id bigint; v_bulk int;
begin
  if p_side is null or p_side not in ('buy', 'sell') or p_price is null or p_price not between 1000 and 1000000000 or p_units is null or p_units not between 1 and 1000000
    or p_days is null or p_days not between 1 and 30 then perform economy.fail('bad_order'); end if;
  if not exists (select 1 from economy.towns where settlement_id = p_market) then perform economy.fail('closed'); end if;
  if (select count(*) from economy.orders where settlement_id = p_id and status = 'open') >= 50 then perform economy.fail('many_orders'); end if;
  v_road := economy.road(p_id, p_market);
  select bulk into v_bulk from economy.resources where id = p_resource;
  perform pg_advisory_xact_lock(hashtextextended('market:' || p_market || ':' || p_resource, 0)); -- one order at a time
  -- nobody trades with themselves
  if exists (select 1 from economy.orders x join public.settlements s on s.id = x.settlement_id
              where x.market_id = p_market and x.resource = p_resource and x.status = 'open' and x.expires_at > now() and x.side <> p_side
                and s.character_id = (select character_id from public.settlements where id = p_id)
                and case when p_side = 'buy' then x.price <= p_price else x.price >= p_price end) then perform economy.fail('own_order'); end if;
  insert into economy.orders(market_id, settlement_id, resource, side, price, units, open_units, freight, expires_at)
    values (p_market, p_id, p_resource, p_side, p_price, p_units, p_units, v_road * 300::bigint * v_bulk, now() + make_interval(days => p_days)) returning * into o;
  o.escrow := p_units * (o.freight + case when p_side = 'buy' then p_price else 0 end);
  perform economy.spend(p_id, 'order', o.escrow, p_resource, p_units * 1000);
  if p_side = 'sell' then perform economy.take(p_id, p_resource, p_units * 1000); end if;

  while o.open_units > 0 loop
    if p_side = 'buy' then
      select * into m from economy.orders x where x.market_id = p_market and x.resource = p_resource and x.side = 'sell' and x.status = 'open'
        and x.expires_at > now() and x.price <= p_price order by x.price, x.id limit 1 for update;
      v_buy := o; v_sell := m;
    else
      select * into m from economy.orders x where x.market_id = p_market and x.resource = p_resource and x.side = 'buy' and x.status = 'open'
        and x.expires_at > now() and x.price >= p_price order by x.price desc, x.id limit 1 for update;
      v_buy := m; v_sell := o;
    end if;
    exit when m.id is null;
    v_n := least(o.open_units, m.open_units); v_fee := v_n * m.price * 3 / 100;
    insert into economy.trades(market_id, resource, units, price, fee, buyer, seller) values (p_market, p_resource, v_n, m.price, v_fee, v_buy.settlement_id, v_sell.settlement_id);
    perform economy.pay(v_sell.settlement_id, 'sale', v_n * m.price - v_fee, p_resource, v_n * 1000);
    perform economy.send(v_sell.settlement_id, v_buy.settlement_id, p_resource, v_n * 1000, v_n * (v_buy.freight + v_sell.freight),
      economy.road(v_sell.settlement_id, p_market) + economy.road(p_market, v_buy.settlement_id));
    o.open_units := o.open_units - v_n;
    o.escrow := o.escrow - v_n * (o.freight + case when p_side = 'buy' then m.price else 0 end);
    update economy.orders set open_units = open_units - v_n, status = case when open_units = v_n then 'done' else 'open' end,
      escrow = escrow - v_n * (freight + case when side = 'buy' then price else 0 end) where id = m.id;
  end loop;
  if o.open_units = 0 then
    perform economy.pay(p_id, 'refund', o.escrow, p_resource); o.escrow := 0; -- bought cheaper than offered
    o.status := 'done';
  else insert into economy.events(settlement_id, due_at, kind, reason, ref) values (p_id, o.expires_at, 'expire', 'expire', o.id); end if;
  update economy.orders set open_units = o.open_units, escrow = o.escrow, status = o.status where id = o.id;
  return o.id;
end $$;

-- A settlement disappears with its market: other people's orders there give everything back.
create function economy.market_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into economy.events(settlement_id, due_at, kind, reason, money, resource)
    select o.settlement_id, now(), 'money', 'refund', o.escrow, o.resource from economy.orders o where o.market_id = old.settlement_id and o.settlement_id <> old.settlement_id and o.status = 'open' and o.escrow > 0;
  insert into economy.events(settlement_id, due_at, kind, reason, resource, qty)
    select o.settlement_id, now(), 'goods', 'refund', o.resource, o.open_units * 1000 from economy.orders o where o.market_id = old.settlement_id and o.settlement_id <> old.settlement_id and o.status = 'open' and o.side = 'sell';
  return old;
end $$;
create trigger towns_market_gone before delete on economy.towns for each row execute function economy.market_gone();

-- ---------- the page of a settlement ----------
create function economy.view(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('open', true, 'mine', p_mine, 'day', t.day, 'persons', t.persons, 'mood', t.mood,
      'housing', (select coalesce(sum(w.count * b.housing), 0) from economy.works w join economy.building_types b on b.code = w.type where w.settlement_id = p_id),
      'works', (select coalesce(jsonb_object_agg(w.type, case when p_mine then jsonb_build_array(w.count, w.crew) else jsonb_build_array(w.count) end), '{}') from economy.works w where w.settlement_id = p_id and w.count > 0))
    || case when not p_mine then '{}'::jsonb else jsonb_build_object(
      'land', t.land, 'cash', t.cash, 'wealth', t.wealth, 'fed', t.fed, 'purse', t.purse, 'tax_bp', t.tax_bp, 'ration_bp', t.ration_bp, 'builders', t.builders, 'last', t.last,
      'next', extract(epoch from w.at0 - now()) + (t.day + 1 - w.day0) * 86400.0 / w.days_per_day,
      'stocks', (select jsonb_object_agg(r.code, s.qty) from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = p_id),
      'sites', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'type', x.type, 'done', x.done) order by x.id), '[]') from economy.sites x where x.settlement_id = p_id),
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

create function economy.owned(p_id bigint) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.settlements s join public.characters c on c.id = s.character_id where s.id = p_id and c.user_id = auth.uid());
$$;

-- { open: false }: the browser asks the function `economy` to open it. Strangers see people, housing and buildings only.
create function public.economy_settlement(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not economy.sync(p_id) then return jsonb_build_object('open', false); end if;
  return economy.view(p_id, economy.owned(p_id));
end $$;

-- The rules for the page: goods, buildings, constants.
create function public.economy_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('days_per_day', (select days_per_day from economy.world), 'food_price', 400000, 'fee_bp', 300, 'freight', 300, 'purse', 60000000,
    'resources', (select jsonb_agg(jsonb_build_object('code', r.code, 'price', r.price, 'bulk', r.bulk, 'spoil', r.spoil, 'food', r.food) order by r.id) from economy.resources r),
    'buildings', (select jsonb_agg(jsonb_build_object('code', b.code, 'land', b.land, 'cells', b.cells, 'workers', b.workers, 'housing', b.housing,
        'in', (select coalesce(jsonb_object_agg(r.code, case r.id when b.in1 then b.in1_qty else b.in2_qty end), '{}') from economy.resources r where r.id in (b.in1, b.in2)),
        'out', o.code, 'out_qty', b.out_qty, 'timber', b.timber, 'stone', b.stone, 'labour', b.labour, 'upkeep', b.upkeep) order by b.sort)
      from economy.building_types b left join economy.resources o on o.id = b.out));
$$;

-- The market of a settlement: the ten best prices of each side, the last price and the average of a week; markets nearby;
-- the reader's own settlements with the road from each (null: not known yet); open: false — its economy is not opened yet.
create function public.market_view(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'goods', (select jsonb_object_agg(r.code, jsonb_build_object(
        'sell', (select coalesce(jsonb_agg(jsonb_build_array(x.price, x.n) order by x.price), '[]') from (select o.price, sum(o.open_units) n from economy.orders o
                  where o.market_id = p_id and o.resource = r.id and o.side = 'sell' and o.status = 'open' and o.expires_at > now() group by o.price order by o.price limit 10) x),
        'buy', (select coalesce(jsonb_agg(jsonb_build_array(x.price, x.n) order by x.price desc), '[]') from (select o.price, sum(o.open_units) n from economy.orders o
                  where o.market_id = p_id and o.resource = r.id and o.side = 'buy' and o.status = 'open' and o.expires_at > now() group by o.price order by o.price desc limit 10) x),
        'last', (select t.price from economy.trades t where t.market_id = p_id and t.resource = r.id order by t.at desc, t.id desc limit 1),
        'avg', (select round(sum(t.price::numeric * t.units) / sum(t.units)) from economy.trades t, economy.world w where t.market_id = p_id and t.resource = r.id and t.at > now() - interval '7 days' / w.days_per_day)))
      from economy.resources r),
    'near', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'name', n.name, 'house', n.house, 'yin', round(n.d),
        'orders', (select count(*) from economy.orders o where o.market_id = n.id and o.status = 'open' and o.expires_at > now())) order by n.d, n.id), '[]') from (
        select s.id, s.name, c.house, private.cell_distance(s.x, s.y, h.x, h.y) d
          from public.settlements s join economy.towns t on t.settlement_id = s.id join public.characters c on c.id = s.character_id
         where s.id <> p_id order by d, s.id limit 10) n),
    'own', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'x', s.x, 'y', s.y, 'open', t.settlement_id is not null,
          'road', case when s.id = p_id then 0 else (select r.cost from economy.routes r where r.a = least(s.id, p_id) and r.b = greatest(s.id, p_id)) end) order by s.id), '[]')
        from public.settlements s left join economy.towns t on t.settlement_id = s.id join public.characters c on c.id = s.character_id where c.user_id = auth.uid()))
    from public.settlements h where h.id = p_id);
end $$;

-- ---------- every action of a player ----------
-- One door: the player owns the settlement, a repeated command (the same p_command) changes nothing and gets the first
-- answer. The browser sends what it wants, the server counts what comes of it. Returns the settlement as economy_settlement does.
create function public.economy_do(p_id bigint, p_action text, p_args jsonb, p_command uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_res jsonb; a jsonb := coalesce(p_args, '{}'); t economy.towns; b economy.building_types; r economy.resources; o economy.orders;
  v_type text := a->>'type'; v_n bigint; v_site economy.sites; v_money bigint; v_left numeric; v_to bigint; v_road int;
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
    v_n := (a->>'n')::bigint; v_to := (a->>'to')::bigint;
  exception when others then perform economy.fail('bad_request');
  end;

  case p_action
  when 'build' then
    if b.code is null then perform economy.fail('bad_request'); end if;
    if (select count(*) from economy.sites where settlement_id = p_id) >= 10 then perform economy.fail('many_sites'); end if;
    if b.land is not null and (t.land->>b.land)::bigint < b.cells
      + (select coalesce(sum(w.count * x.cells), 0) from economy.works w join economy.building_types x on x.code = w.type where w.settlement_id = p_id and x.land = b.land)
      + (select coalesce(sum(x.cells), 0) from economy.sites s join economy.building_types x on x.code = s.type where s.settlement_id = p_id and x.land = b.land) then
      perform economy.fail('no_land');
    end if;
    perform economy.take(p_id, 6::smallint, b.timber); perform economy.take(p_id, 7::smallint, b.stone);
    insert into economy.sites(settlement_id, type) values (p_id, b.code);
  when 'cancel_build' then -- the materials not used yet come back
    delete from economy.sites where id = v_n and settlement_id = p_id returning * into v_site;
    if v_site.id is null then perform economy.fail('gone'); end if;
    select * into b from economy.building_types where code = v_site.type;
    update economy.stocks set qty = qty + (case resource when 6 then b.timber else b.stone end::numeric * (b.labour - v_site.done) / b.labour)::bigint
      where settlement_id = p_id and resource in (6, 7);
  when 'raze' then
    update economy.works set count = count - 1, crew = least(crew, (count - 1) * b.workers) where settlement_id = p_id and type = b.code and count > 0;
    if not found then perform economy.fail('gone'); end if;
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

  v_res := economy.view(p_id, true);
  update economy.commands set result = v_res where user_id = v_user and id = p_command;
  return v_res;
end $$;

-- ---------- for the author of the game: select * from economy.report(); ----------
-- The money of the world and where it came from; `gap` must be 0. Settlements are counted as of the last day played in each.
create function economy.report() returns table(what text, value numeric) language sql stable set search_path = '' as $$
  with m as (select
    (select coalesce(sum(cash), 0) from economy.towns) cash, (select coalesce(sum(wealth), 0) from economy.towns) wealth,
    (select coalesce(sum(escrow), 0) from economy.orders) escrow, (select coalesce(sum(money), 0) from economy.events) coming,
    (select count(*) * 500000000 + coalesce((select sum(delta) from economy.ledger where reason = 'grant'), 0) from economy.towns) granted,
    (select coalesce(sum(delta), 0) from economy.ledger where reason = 'merchant') merchant,
    (select coalesce(sum(fee), 0) from economy.trades) fees, (select coalesce(sum(freight), 0) from economy.shipments) freight,
    (select -coalesce(sum(delta), 0) from economy.books where reason = 'upkeep') upkeep)
  select v.what, round(v.value, 2) from m, lateral (values
    ('money', (cash + wealth + escrow + coming) / 1e6), ('treasuries', cash / 1e6), ('households', wealth / 1e6), ('in orders and on the way', (escrow + coming) / 1e6),
    ('created: grants', granted / 1e6), ('created: merchant', merchant / 1e6), ('destroyed: market fee', fees / 1e6), ('destroyed: freight', freight / 1e6), ('destroyed: upkeep', upkeep / 1e6),
    ('gap', (cash + wealth + escrow + coming - granted - merchant + fees + freight + upkeep) / 1e6),
    ('people', (select coalesce(sum(persons), 0) / 1000.0 from economy.towns)),
    ('trades in 30 game days', (select coalesce(sum(t.units * t.price::numeric), 0) / 1e6 from economy.trades t, economy.world w where t.at > now() - interval '30 days' / w.days_per_day))) v(what, value);
$$;

revoke all on all tables in schema economy from public, anon, authenticated;
revoke all on all functions in schema economy from public, anon, authenticated;
revoke all on function public.economy_settlement(bigint), public.economy_catalog(), public.market_view(bigint), public.economy_do(bigint, text, jsonb, uuid) from public, anon;
grant execute on function public.economy_settlement(bigint), public.economy_catalog(), public.market_view(bigint), public.economy_do(bigint, text, jsonb, uuid) to authenticated;
