-- World of Rulers: one space for the goods of a settlement (the author, 01.01.2027; docs/building-works.md, «Хранение»).
-- * Every settlement has 100 m³ without any building. A building with a volume (`building_types.store`, from the encyclopedia)
--   adds it to the same space; goods of every kind lie together, none belongs to a building.
-- * The goods of the first settlers, those from before `construction_works` and those that nobody kept room for take up no space
--   (economy.extra): they come to four or five hundred m³, and with them no settlement could receive anything.
--
-- The space is the row of economy.storages with the kind `reserve`, one for a settlement; how much it holds is counted by
-- economy.space. The rows of buildings are empty from now on and no new ones appear; `capacity` and `resources.stores` are not used.
-- Nothing is dropped or deleted here. Apply in one transaction.

-- Goods that take up no space, by where they came from.
create function economy.extra(p_source text) returns boolean language sql immutable set search_path = '' as $$ select p_source in ('grant', 'migration', 'outside') $$;
-- All the space of a settlement, billionths of m³. A building being built gives nothing yet, one being replaced or mended still does.
create function economy.space(p_id bigint) returns bigint language sql stable set search_path = '' as $$
  select (100 + coalesce(sum(b.store), 0)) * 1000000000::bigint from economy.places q left join economy.sites x on x.id = q.site_id
    join economy.building_types b on b.code = case when q.site_id is null then q.type else x.was end where q.settlement_id = p_id;
$$;
-- Used and promised space.
create or replace function economy.filled(p_storage bigint) returns bigint language sql stable set search_path = '' as $$
  select coalesce((select sum(b.qty * r.vol) from economy.batches b join economy.resources r on r.id = b.resource where b.storage_id = p_storage and not economy.extra(b.source)), 0)::bigint
       + coalesce((select sum(i.qty * r.vol) from economy.inbound i join economy.resources r on r.id = i.resource where i.storage_id = p_storage), 0)::bigint;
$$;
-- Space that is left.
create function economy.room(p_id bigint) returns bigint language sql stable set search_path = '' as $$
  select economy.space(p_id) - coalesce((select economy.filled(s.id) from economy.storages s where s.settlement_id = p_id and s.kind = 'reserve'), 0);
$$;
-- Where this good goes and how much of it fits: one row or, when nothing fits, none.
create or replace function economy.rooms(p_id bigint, p_resource smallint) returns table(id bigint, qty bigint) language sql stable set search_path = '' as $$
  select s.id, v.room / r.vol / r.step * r.step from economy.storages s, economy.resources r, lateral (select economy.room(p_id) room) v
   where s.settlement_id = p_id and s.kind = 'reserve' and r.id = p_resource and v.room / r.vol >= r.step;
$$;
-- New goods. As before; what does not fit (p_force) takes up no space.
create or replace function economy.stow(p_id bigint, p_resource smallint, p_qty bigint, p_quality int, p_source text, p_force boolean default false) returns void language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v record;
begin
  for v in select * from economy.rooms(p_id, p_resource) loop
    exit when v_left <= 0;
    perform economy.put(p_id, v.id, p_resource, least(v_left, v.qty), p_quality, p_source); v_left := v_left - least(v_left, v.qty);
  end loop;
  if v_left > 0 and not p_force then perform economy.fail('no_space'); end if;
  perform economy.put(p_id, case when v_left > 0 then economy.reserve_of(p_id) end, p_resource, v_left, p_quality, 'outside');
end $$;
-- Goods have come. As before; those that nobody kept room for take up no space.
create or replace function economy.arrive(e economy.events) returns void language plpgsql set search_path = '' as $$
declare v_left bigint := e.qty; v economy.inbound; v_n bigint;
begin
  for v in select * from economy.inbound i where i.settlement_id = e.settlement_id and i.kind = e.hold and i.ref = e.ref order by i.id loop
    exit when v_left <= 0;
    v_n := least(v_left, v.qty); v_left := v_left - v_n;
    if v_n = v.qty then delete from economy.inbound where id = v.id; else update economy.inbound set qty = qty - v_n where id = v.id; end if;
    perform economy.put(e.settlement_id, v.storage_id, e.resource, v_n, e.quality, e.reason);
  end loop;
  if v_left > 0 then perform economy.put(e.settlement_id, economy.reserve_of(e.settlement_id), e.resource, v_left, e.quality, 'outside'); end if;
end $$;
-- As in `construction_works`; a building no longer has a storage of its own.
create or replace function economy.finish(p_site bigint) returns void language plpgsql set search_path = '' as $$
declare s economy.sites; q economy.places; b economy.building_types; v_quality numeric := 5000; v_work numeric; v_old numeric; v_made jsonb;
begin
  select * into s from economy.sites x where x.id = p_site;
  select * into q from economy.places p where p.site_id = p_site;
  select * into b from economy.building_types t where t.code = s.type;
  if s.legacy then v_made := economy.recipe(b.jobs);
  else
    if exists (select 1 from economy.jobs j where j.site_id = p_site and j.done < j.work * 1000000) or exists (select 1 from economy.job_goods d where d.site_id = p_site and d.used < d.need) then raise exception 'economy: construction % is not over', p_site; end if;
    -- a work: 60 % goods, 30 % skill against the level asked for (equal: 50 %, each point of skill: 1 %), 10 % tool (all the same for now)
    select round(sum(v.q * v.work) / sum(v.work)) into v_quality from (select j.work, least(10000, greatest(0, round(0.6 * coalesce((select avg(d.worth / d.need) from economy.job_goods d where d.site_id = p_site and d.seq = j.seq), 5000)
      + 0.3 * least(10000, greatest(0, 5000 + 100 * (j.skilled / j.made - j.level))) + 0.1 * 5000))) q from economy.jobs j where j.site_id = p_site) v;
    select jsonb_agg(jsonb_build_object('job', j.job, 'work', j.work, 'level', j.level, 'min', j.min, 'hands', j.hands, 'tool', j.tool,
      'need', (select coalesce(jsonb_object_agg(r.code, d.need), '{}') from economy.job_goods d join economy.resources r on r.id = d.resource where d.site_id = p_site and d.seq = j.seq)) order by j.seq) into v_made from economy.jobs j where j.site_id = p_site;
  end if;
  perform economy.note(p_site, true, s.at, case when s.op <> 'repair' then v_quality::int end);
  if s.op = 'repair' then
    update economy.places set condition = least(10000, condition + s.lack), condition_day = economy.day_at(s.at), site_id = null where id = q.id;
  else
    if s.op = 'upgrade' then
      select coalesce(sum((j->>'work')::numeric), 0) into v_old from jsonb_array_elements(q.made) j;
      select sum((j->>'work')::numeric) into v_work from jsonb_array_elements(v_made) j;
      v_quality := round((q.quality * v_old + v_quality * v_work) / (v_old + v_work));
    end if;
    update economy.places set type = s.type, site_id = null, quality = v_quality, condition = 10000, condition_day = economy.day_at(case when s.legacy then s.ends_at else s.at end),
      made = case when s.op = 'upgrade' then made else '[]' end || v_made where id = q.id;
  end if;
  update economy.units u set energy_at = s.at from economy.crew c where c.unit_id = u.id and c.site_id = p_site;
  delete from economy.sites x where x.id = p_site;
end $$;
-- As in `construction_works`; what is made in a day shares one space, so its room is counted by volume.
create or replace function economy.sync(p_id bigint) returns boolean language plpgsql set search_path = '' as $$
declare
  t economy.towns; e economy.events; o economy.orders; b economy.building_types; v_types economy.building_types[]; v_goal bigint := economy.day_at(now());
  q bigint[]; v_spoil int[]; v_count int[]; v_crew int[]; v_made bigint[]; v_used bigint[]; n int; i int;
  v_site economy.sites; -- a construction that is over
  v_wages bigint := 0; v_tax bigint := 0; v_food bigint := 0; v_upkeep bigint := 0; -- of the current month
  v_left bigint; v_labour bigint; v_wu bigint; v_total bigint; v_out bigint; v_bonus bigint; v_house bigint; v_keep bigint;
  v_paid bigint; v_levy bigint; v_need bigint; v_eaten bigint; v_bite bigint; v_pay bigint; v_mood bigint; v_ratio bigint; v_grow bigint; v_new bigint;
  v_eday bigint; v_flow record; v_had bigint[]; v_full bigint; v_makes boolean; v_vol bigint[]; v_free bigint;
begin
  select * into t from economy.towns where settlement_id = p_id for no key update; -- not `for update`: an order or a cart of another settlement may refer to this one meanwhile
  if not found then return false; end if;
  if t.day >= v_goal and not exists (select 1 from economy.events v where v.settlement_id = p_id and v.due_at <= now()) then
    for v_site in select * from economy.sites x where x.settlement_id = p_id and not x.legacy and x.at <= now() - interval '1 second' order by x.id loop perform economy.advance(v_site.id, now(), false); end loop;
    return true;
  end if;

  select array_agg(bt order by bt.sort) into v_types from economy.building_types bt;
  n := array_length(v_types, 1);
  select array_agg(k.qty order by r.id), array_agg(r.spoil order by r.id), array_agg(r.vol order by r.id) into q, v_spoil, v_vol
    from economy.resources r join economy.stocks k on k.resource = r.id and k.settlement_id = p_id;
  v_had := q; -- what the batches say; economy.settle writes the difference
  select array_agg(coalesce(w.count, 0) order by bt.sort), array_agg(coalesce(w.crew, 0) order by bt.sort) into v_count, v_crew
    from economy.building_types bt left join economy.works w on w.type = bt.code and w.settlement_id = p_id;
  select exists (select 1 from generate_series(1, n) g where v_count[g] > 0 and v_types[g].workers > 0) into v_makes;

  loop
    select * into e from economy.events v where v.settlement_id = p_id and v.due_at <= now() order by v.due_at, v.id limit 1;
    v_eday := case when e.id is null then v_goal else least(economy.day_at(e.due_at), v_goal) end;

    while t.day < v_eday loop -- one game day
      v_labour := t.persons * 45 / 100; v_left := v_labour; v_total := 0; v_keep := 0;
      v_made := array_fill(0::bigint, array[n]); v_used := v_made; v_full := 0; if v_makes then v_free := economy.room(p_id); end if;
      for i in 1..n loop
        b := v_types[i];
        v_keep := v_keep + v_count[i] * b.upkeep;
        if b.workers = 0 or v_count[i] = 0 then continue; end if;
        v_wu := least(v_crew[i], v_count[i] * b.workers) * 1000::bigint;
        v_wu := least(v_wu, v_left);
        if b.in1 is not null then v_wu := least(v_wu, q[b.in1] * b.workers * 1000 / b.in1_qty); end if;
        if b.in2 is not null then v_wu := least(v_wu, q[b.in2] * b.workers * 1000 / b.in2_qty); end if;
        if v_wu <= 0 then continue; end if;
        -- no room for what a day gives, a fifth more with tools: it stands still and uses nothing up
        v_out := v_wu * b.out_qty / (b.workers * 1000) * 6 / 5;
        if v_free - v_full < v_out * v_vol[b.out] then continue; end if;
        v_full := v_full + v_out * v_vol[b.out];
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
      if v_makes then perform economy.settle(p_id, v_had, q); v_had := q; end if; -- the room for the next day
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
    if e.kind in ('goods', 'out', 'void', 'expire') then perform economy.settle(p_id, v_had, q); end if;
    if e.kind = 'goods' then perform economy.arrive(e);
    elsif e.kind = 'out' then perform economy.consume('order', e.ref, e.resource, e.qty);
    elsif e.kind = 'void' then perform economy.release('order', e.ref, e.qty); perform economy.unexpect(p_id, 'order', e.ref, e.qty);
    elsif e.kind = 'money' then
      t.cash := t.cash + e.money;
      insert into economy.ledger(settlement_id, at, reason, delta, resource, qty) values (p_id, e.due_at, e.reason, e.money, e.resource, nullif(e.qty, 0));
    elsif e.kind = 'built' then -- the work is over: a new building, or the next stage instead of the one before it
      select * into v_site from economy.sites x where x.id = e.ref;
      if v_site.id is not null then
        perform economy.advance(v_site.id, e.due_at, false); perform economy.finish(v_site.id);
      end if;
      if v_site.id is not null and v_site.op <> 'repair' then
        select bt.sort into i from economy.building_types bt where bt.code = v_site.type;
        v_count[i] := v_count[i] + 1; v_crew[i] := v_crew[i] + v_types[i].workers;
        if v_site.was is not null then
          select bt.sort into i from economy.building_types bt where bt.code = v_site.was;
          v_count[i] := greatest(0, v_count[i] - 1); v_crew[i] := least(v_crew[i], v_count[i] * v_types[i].workers);
        end if;
      end if;
    else -- an order ran out: what is left of it comes back
      select * into o from economy.orders where id = e.ref and status = 'open' for update;
      if found then
        update economy.orders set status = 'expired', escrow = 0 where id = o.id;
        perform economy.release('order', o.id, o.open_units * 1000); perform economy.unexpect(p_id, 'order', o.id, o.open_units * 1000);
        t.cash := t.cash + o.escrow;
        if o.escrow > 0 then insert into economy.ledger(settlement_id, at, reason, delta, resource) values (p_id, e.due_at, 'refund', o.escrow, o.resource); end if;
      end if;
    end if;
    delete from economy.events where id = e.id;
    if e.kind in ('goods', 'out', 'void', 'expire') then select array_agg(k.qty order by k.resource) into q from economy.stocks k where k.settlement_id = p_id; v_had := q; end if;
  end loop;
  perform economy.settle(p_id, v_had, q);
  for v_site in select * from economy.sites x where x.settlement_id = p_id and not x.legacy order by x.id loop perform economy.advance(v_site.id, now(), false); end loop;

  update economy.towns set day = t.day, cash = t.cash, wealth = t.wealth, persons = t.persons, mood = t.mood, fed = t.fed, purse = t.purse,
    last = coalesce(t.last, last) where settlement_id = p_id;
  insert into economy.works(settlement_id, type, count, crew) select p_id, v_types[g].code, v_count[g], v_crew[g] from generate_series(1, n) g
    where v_count[g] > 0 or exists (select 1 from economy.works w where w.settlement_id = p_id and w.type = v_types[g].code)
    on conflict (settlement_id, type) do update set count = excluded.count, crew = excluded.crew;
  -- a village has housing for 250, a town for 1500 (numbers of the author, 23.12.2026); a settlement does not go down
  select coalesce(sum(w.count * bt.housing), 0) into v_house from economy.works w join economy.building_types bt on bt.code = w.type where w.settlement_id = p_id;
  update public.settlements x set level = case when v_house >= 1500 then 3 else 2 end
    where x.id = p_id and v_house >= 250 and x.level < case when v_house >= 1500 then 3 else 2 end;
  return true;
end $$;
-- As in `construction_works`; new: one space.
create or replace function economy.view(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('open', true, 'mine', p_mine, 'day', t.day, 'persons', t.persons, 'mood', t.mood,
      'housing', (select coalesce(sum(w.count * b.housing), 0) from economy.works w join economy.building_types b on b.code = w.type where w.settlement_id = p_id),
      'works', (select coalesce(jsonb_object_agg(w.type, case when p_mine then jsonb_build_array(w.count, w.crew) else jsonb_build_array(w.count) end), '{}') from economy.works w where w.settlement_id = p_id and w.count > 0))
    || case when not p_mine then '{}'::jsonb else jsonb_build_object(
      'land', t.land, 'cash', t.cash, 'wealth', t.wealth, 'fed', t.fed, 'purse', t.purse, 'tax_bp', t.tax_bp, 'ration_bp', t.ration_bp, 'builders', t.builders, 'last', t.last,
      'next', extract(epoch from w.at0 - now()) + (t.day + 1 - w.day0) * 86400.0 / w.days_per_day,
      'stocks', (select jsonb_object_agg(r.code, s.qty) from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = p_id),
      'held', (select coalesce(jsonb_object_agg(r.code, h.qty), '{}') from (select b.resource, sum(b.reserved) qty from economy.batches b where b.settlement_id = p_id and b.reserved > 0 group by 1) h join economy.resources r on r.id = h.resource),
      'gifts', t.gifts,
      -- one space for everything; cap and full: billionths of m³, extra: the goods that take up none. x, y, type: for the pages opened before this change
      'storages', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', 'general', 'x', c.x, 'y', c.y, 'type', 'square', 'cap', economy.space(p_id), 'full', economy.filled(s.id),
          'extra', (select coalesce(sum(b.qty * r.vol), 0) from economy.batches b join economy.resources r on r.id = b.resource where b.storage_id = s.id and economy.extra(b.source)),
          'coming', (select coalesce(sum(i.qty * r.vol), 0) from economy.inbound i join economy.resources r on r.id = i.resource where i.storage_id = s.id),
          'goods', (select coalesce(jsonb_agg(jsonb_build_array(r.code, g.qty, g.reserved, g.quality) order by r.id, g.quality desc), '[]')
            from (select b.resource, b.quality, sum(b.qty) qty, sum(b.reserved) reserved from economy.batches b where b.storage_id = s.id group by 1, 2) g join economy.resources r on r.id = g.resource))), '[]')
        from economy.storages s join public.settlements c on c.id = s.settlement_id where s.settlement_id = p_id and s.kind = 'reserve'),
      'history', (select coalesce(jsonb_agg(jsonb_build_object('x', h.x, 'y', h.y, 'op', h.op, 'type', h.type, 'starts_at', h.starts_at, 'at', h.over_at, 'done', h.done, 'quality', h.quality, 'spent', h.spent) order by h.over_at desc, h.id desc), '[]')
        from (select * from economy.history x where x.settlement_id = p_id order by x.over_at desc, x.id desc limit 10) h),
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
-- As in `construction_works`; new: one space.
create or replace function economy.audit() returns setof text language sql stable set search_path = '' as $$
  select 'batch ' || b.id || ': set aside ' || b.reserved || ', in holds ' || coalesce(h.q, 0) from economy.batches b left join (select batch_id, sum(qty) q from economy.holds group by 1) h on h.batch_id = b.id where b.reserved <> coalesce(h.q, 0)
  union all select 'construction ' || s.id || ': materials' from economy.sites s where not s.legacy and coalesce((select sum(need - used) from economy.job_goods where site_id = s.id), 0) <> coalesce((select sum(qty) from economy.holds where kind = 'site' and ref = s.id), 0)
  union all select 'hold ' || h.id || ' of nothing' from economy.holds h where h.kind = 'site' and not exists (select 1 from economy.sites s where s.id = h.ref)
  union all select 'order ' || o.id || ': goods' from economy.orders o where o.side = 'sell' and o.status = 'open' and o.open_units * 1000 > coalesce((select sum(qty) from economy.holds where kind = 'order' and ref = o.id), 0)
  union all select 'settlement ' || t.settlement_id || ': more goods than space' from economy.towns t where economy.room(t.settlement_id) < 0
  union all select 'batch ' || b.id || ' is not in the space of its settlement' from economy.batches b join economy.storages s on s.id = b.storage_id where s.kind <> 'reserve' or s.settlement_id <> b.settlement_id
  union all select 'construction ' || s.id || ': no hex or not one end' from economy.sites s where not exists (select 1 from economy.places q where q.site_id = s.id) or (select count(*) from economy.events e where e.kind = 'built' and e.ref = s.id) <> case when s.ends_at is null then 0 else 1 end
  union all select 'buildings of ' || settlement_id || ', ' || type from (select q.settlement_id, coalesce(s.was, q.type) type, count(*) n from economy.places q left join economy.sites s on s.id = q.site_id where q.site_id is null or s.was is not null group by 1, 2) p
    full join (select * from economy.works where count > 0) w using (settlement_id, type) where coalesce(p.n, 0) <> coalesce(w.count, 0)
  union all select * from economy.catalog_faults();
$$;

-- A building is not pulled down while the goods would not fit without it.
create function economy.keep_space() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.site_id is null and economy.room(old.settlement_id) < 0 and exists (select 1 from public.settlements s join economy.towns t on t.settlement_id = s.id where s.id = old.settlement_id) then perform economy.fail('not_empty'); end if;
  return null;
end $$;
create trigger places_space after delete on economy.places for each row execute function economy.keep_space();

-- ---------- the goods of today ----------
do $$ declare v_before text; v_after text; v text; begin
  lock table economy.towns, economy.storages, economy.batches, economy.inbound in share row exclusive mode;
  select string_agg(s::text, ' ' order by s.settlement_id, s.resource) into v_before from economy.stocks s;
  perform economy.reserve_of(t.settlement_id) from economy.towns t;
  update economy.batches b set storage_id = economy.reserve_of(b.settlement_id) from economy.storages s where s.id = b.storage_id and s.kind <> 'reserve';
  update economy.inbound i set storage_id = economy.reserve_of(i.settlement_id) from economy.storages s where s.id = i.storage_id and s.kind <> 'reserve';
  select string_agg(s::text, ' ' order by s.settlement_id, s.resource) into v_after from economy.stocks s;
  if v_before is distinct from v_after then raise exception 'shared_storage: goods are lost'; end if;
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'shared_storage: %', v; end if;
end $$;

revoke all on function economy.extra(text), economy.space(bigint), economy.room(bigint), economy.keep_space() from public, anon, authenticated;
