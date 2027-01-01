-- World of Rulers: construction by the specification of the author of the game of 01.01.2027 (docs/construction.md).
-- * A construction is a row of works done one after another. Its materials are set aside at the start and used up as the
--   work goes on; the lord may leave (pause) and come back; cancelling gives back what is not used yet.
-- * Who works: skills, tiredness, a tool that wears out. Every work names the skill it asks for (the author, 01.01.2027):
--   with less the quality suffers, with more it is better; the quality of the goods counts too.
-- * Buildings have a quality and a condition; they wear by a tenth of a per cent a day and are repaired.
-- * Goods lie in the storages of their settlement: a storage has a kind and a limit. What does not fit anywhere at this
--   migration, and the goods of new settlers, lie outside (`reserve`): they can be used, nothing is added there.
--
-- One balance: economy.batches. `economy.stocks` is now a view of what is free to use; the old table stays as
-- economy.stocks_before, unused. Nothing runs in the background: as before, economy.sync plays what has passed. A
-- construction is played in whole seconds from event to event, so the result does not depend on how often one looks.
-- As before only economy.events crosses from one settlement to another; when a command needs two settlements (the lord is
-- at work in another one, a cart to another one), they are locked in the order of their numbers.
--
-- Contains DROP CONSTRAINT and DROP TRIGGER, so the SQL editor may ask to confirm. Apply in one transaction.

-- What is due by now is finished by the old rules.
select economy.sync(t.settlement_id) from economy.towns t order by t.settlement_id;

-- ---------- no screws ----------
-- The author, 01.01.2027: there are no screws in the game. Nails are taken instead, as many (the almanac allows either, the price is
-- the same), and every screw that somebody has becomes a nail.
insert into economy.stocks as s (settlement_id, resource, qty) select settlement_id, 10, qty from economy.stocks where resource = 11
  on conflict (settlement_id, resource) do update set qty = s.qty + excluded.qty;
delete from economy.stocks where resource = 11;
update economy.events set resource = 10 where resource = 11;
update economy.orders set resource = 10 where resource = 11;
update economy.trades set resource = 10 where resource = 11;
update economy.shipments set resource = 10 where resource = 11;
update economy.ledger set resource = 10 where resource = 11;
update economy.building_types b set jobs = (select jsonb_agg(case when j->'need' ? 'screws' then jsonb_set(j, '{need}', (j->'need') - 'screws'
    || jsonb_build_object('nails', (j->'need'->>'screws')::bigint + coalesce((j->'need'->>'nails')::bigint, 0))) else j end order by o) from jsonb_array_elements(b.jobs) with ordinality e(j, o))
  where b.jobs::text like '%screws%';
delete from economy.resources where code = 'screws'; -- the last id: economy.sync counts on ids without gaps

-- ---------- rules ----------
alter table economy.resources
  add column vol bigint not null default 1000000 check (vol > 0), -- millionths of m³ for one unit; thousandths of a unit × vol = billionths of m³
  add column step int not null default 1 check (step > 0),        -- 1000: only whole pieces are used
  add column stores text[] not null default '{general}';          -- the kinds of storage that take it
update economy.resources r set vol = v.vol, step = v.step, stores = v.stores from (values
  ('wheat', 10000, 1, '{barn,general}'::text[]), ('flour', 10000, 1, '{barn,general}'), ('bread', 2000, 1, '{pantry,general}'),
  ('meat', 10000, 1, '{pantry,general}'), ('fish', 10000, 1, '{pantry,general}'), ('timber', 1000000, 1, '{yard,general}'),
  ('stone', 1000000, 1, '{yard,general}'), ('ore', 1000000, 1, '{yard,general}'), ('tools', 5000, 1000, '{yard,barn,pantry,general}'),
  ('nails', 100, 1000, '{yard,pantry,general}')) v(code, vol, step, stores) where r.code = v.code;
alter table economy.building_types
  add column kind text check (kind in ('pantry', 'barn', 'yard', 'general')), -- of its storage
  add column wears boolean not null default true,
  add column version int not null default 1; -- raise it when the recipe changes: a page with the old one is refused ('stale')
update economy.building_types set kind = case when code like 'hut%' then 'pantry' when code like 'barn%' then 'barn' when code = 'yard' then 'yard' end, wears = code <> 'market';

-- The works of a building in the form a construction keeps: work — seconds of a worker of skill 50; level — the skill asked
-- for (the number ×25 of the reference book, or `level`); min — below it one may not work at all; hands — how many at once.
-- The author, 01.01.2027: a small lack of skill only spoils the quality, a great one (more than 30, our number) asks for a specialist.
create function economy.recipe(p_jobs jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('job', j->>'job', 'work', greatest(1, ceil((j->>'n')::numeric * case j->>'job' when 'earthworks' then 330 else 600 end)), 'need', coalesce(j->'need', '{}'),
    'level', least(100, coalesce((j->>'level')::numeric, (j->>'n')::numeric)), 'min', coalesce((j->>'min')::int, greatest(0, ceil(least(100, coalesce((j->>'level')::numeric, (j->>'n')::numeric))) - 30)), 'hands', coalesce((j->>'hands')::int, 4),
    'tool', coalesce((j->>'tool')::boolean, j->>'job' <> 'surveying')) order by o), '[]') from jsonb_array_elements(p_jobs) with ordinality e(j, o);
$$;
-- The same works with other goods: p_swap — { work: { good: the one taken instead } }; only what the work allows in `alt`.
create function economy.swapped(p_jobs jsonb, p_swap jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare v_job record; v_good record; v_jobs jsonb := p_jobs; v_i int;
begin
  if p_swap is null or p_swap = '{}' then return p_jobs; end if;
  if jsonb_typeof(p_swap) <> 'object' then perform economy.fail('bad_request'); end if;
  for v_job in select * from jsonb_each(p_swap) loop
    select o - 1 into v_i from jsonb_array_elements(p_jobs) with ordinality e(j, o) where j->>'job' = v_job.key;
    if v_i is null or jsonb_typeof(v_job.value) <> 'object' then perform economy.fail('bad_request'); end if;
    for v_good in select * from jsonb_each_text(v_job.value) loop
      if not coalesce(p_jobs->v_i->'alt'->v_good.key ? v_good.value and v_jobs->v_i->'need' ? v_good.key and not v_jobs->v_i->'need' ? v_good.value, false) then perform economy.fail('bad_request'); end if;
      v_jobs := jsonb_set(v_jobs, array[v_i::text, 'need'], (v_jobs->v_i->'need') - v_good.key || jsonb_build_object(v_good.value, v_jobs->v_i->'need'->v_good.key));
    end loop;
  end loop;
  return v_jobs;
end $$;
-- The repair of p_lack (1/100 of a per cent): that share of everything that went into the building, works of one kind together.
-- Goods are rounded up once for the whole repair, then shared among the works by the largest remainder; at least a minute.
create function economy.repair_recipe(p_made jsonb, p_lack int) returns jsonb language sql stable set search_path = '' as $$
  with e as (select j, o from jsonb_array_elements(p_made) with ordinality e(j, o)),
    g as (select j->>'job' job, min(o) o, sum((j->>'work')::numeric) work, max((j->>'level')::numeric) level, max((j->>'min')::int) low, max((j->>'hands')::int) hands, bool_or((j->>'tool')::boolean) tool from e group by 1),
    w as (select *, greatest(1, ceil(work * p_lack / 10000)) w, row_number() over (order by o desc) back from g),
    n as (select e.j->>'job' job, r.code, r.step, sum(q.value::numeric) qty from e cross join lateral jsonb_each_text(e.j->'need') q join economy.resources r on r.code = q.key group by 1, 2, 3),
    s as (select n.*, g.o, ceil(sum(n.qty) over (partition by n.code) * p_lack / 10000 / n.step) units, n.qty / sum(n.qty) over (partition by n.code) share from n join g using (job)),
    f as (select *, floor(units * share) low, row_number() over (partition by code order by units * share - floor(units * share) desc, o) rank from s),
    d as (select *, (low + case when rank <= units - sum(low) over (partition by code) then 1 else 0 end) * step give from f)
  select coalesce(jsonb_agg(jsonb_build_object('job', w.job, 'work', w.w + case when w.back = 1 then greatest(0, 60 - (select sum(x.w) from w x)) else 0 end, 'level', w.level, 'min', w.low, 'hands', w.hands, 'tool', w.tool,
    'need', (select coalesce(jsonb_object_agg(d.code, d.give), '{}') from d where d.job = w.job and d.give > 0)) order by w.o), '[]') from w;
$$;
-- Mistakes of the catalogue; empty: none. Checked at the end of this migration and by the tests.
create function economy.catalog_faults() returns setof text language sql stable set search_path = '' as $$
  select b.code || ': an unknown good ' || q.key from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) j cross join lateral jsonb_each_text(coalesce(j->'need', '{}')) q where not exists (select 1 from economy.resources r where r.code = q.key)
  union all select b.code || ': a wrong amount of ' || r.code from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) j cross join lateral jsonb_each_text(coalesce(j->'need', '{}')) q join economy.resources r on r.code = q.key where q.value::numeric <= 0 or q.value::numeric % r.step <> 0
  union all select b.code || ': a material that spoils, ' || r.code from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) j cross join lateral jsonb_each_text(coalesce(j->'need', '{}')) q join economy.resources r on r.code = q.key where r.spoil > 0
  union all select b.code || ': a wrong replacement of ' || a.key from economy.building_types b cross join lateral jsonb_array_elements(b.jobs) j cross join lateral jsonb_each(coalesce(j->'alt', '{}')) a cross join lateral jsonb_array_elements_text(a.value) v
    where not j->'need' ? a.key or not exists (select 1 from economy.resources r where r.code = v and r.spoil = 0 and (j->'need'->>a.key)::numeric % r.step = 0)
  union all select b.code || ': no work' from economy.building_types b where jsonb_array_length(b.jobs) = 0 or exists (select 1 from jsonb_array_elements(b.jobs) j where (j->>'n')::numeric <= 0)
  union all select b.code || ': a storage without a kind' from economy.building_types b where b.store > 0 and b.kind is null
  union all select b.code || ': the next stage holds less or otherwise' from economy.building_types b join economy.building_types p on p.code = b.base where b.store < p.store or (p.store > 0 and b.kind is distinct from p.kind)
  union all select b.code || ': stages in a circle' from economy.building_types b where exists (
    with recursive up as (select b.base code union select t.base from up join economy.building_types t on t.code = up.code where t.base is not null) select 1 from up where up.code = b.code);
$$;

-- By the almanac linseed oil or wax may be added (extra; neither good is in the game yet, the page only names them).
update economy.building_types b set jobs = (select jsonb_agg(j || case when b.code not like 'barn%' then '{}' when j->>'job' = 'carpentry' then '{"extra":["linseed","wax"]}' when j->>'job' = 'joinery' then '{"extra":["linseed"]}' else '{}'::jsonb end order by o) from jsonb_array_elements(b.jobs) with ordinality e(j, o))
 where jsonb_array_length(b.jobs) > 0;

-- ---------- buildings ----------
alter table economy.places
  add column id bigint generated always as identity unique, -- the same through all stages
  add column quality int not null default 5000 check (quality between 0 and 10000),       -- 1/100 of a per cent; 5000: not known
  add column condition int not null default 10000 check (condition between 1 and 10000),  -- at the beginning of condition_day
  add column condition_day bigint not null default 0,
  add column made jsonb not null default '[]'; -- works of all the stages it went through (economy.recipe)
update economy.places q set condition_day = economy.day_at(now()), made = coalesce((with recursive up as (
    select b.code, b.base, b.jobs, 0 n from economy.building_types b where b.code = (case when q.site_id is null then q.type else (select x.was from economy.sites x where x.id = q.site_id) end)
    union all select b.code, b.base, b.jobs, up.n + 1 from up join economy.building_types b on b.code = up.base)
  select jsonb_agg(j order by up.n desc, o) from up cross join lateral jsonb_array_elements(economy.recipe(up.jobs)) with ordinality e(j, o)), '[]');
-- Its condition at the beginning of a day, when nobody works on it.
create function economy.worn(q economy.places, p_day bigint) returns int language sql stable set search_path = '' as $$
  select case when (select b.wears from economy.building_types b where b.code = q.type) then greatest(1, q.condition - 10 * greatest(0, p_day - q.condition_day))::int else q.condition end;
$$;

-- ---------- goods ----------
create table economy.storages (
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  place_id bigint unique references economy.places(id) on delete cascade, -- null: `reserve`
  kind text not null check (kind in ('pantry', 'barn', 'yard', 'general', 'reserve')),
  capacity bigint not null default 0 check (capacity >= 0), -- billionths of m³
  check ((kind = 'reserve') = (place_id is null))
);
create index storages_settlement on economy.storages (settlement_id, id);
create unique index storages_reserve on economy.storages (settlement_id) where kind = 'reserve';
create table economy.batches ( -- goods of one quality in one storage
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  storage_id bigint not null references economy.storages(id) on delete cascade,
  resource smallint not null references economy.resources(id),
  qty bigint not null check (qty > 0),
  reserved bigint not null default 0,  -- the sum of economy.holds
  quality int not null default 5000 check (quality between 0 and 10000),
  source text not null,                -- where it came from: grant, migration, merchant, cart, made…
  created_at timestamptz not null default now(),
  check (reserved between 0 and qty)
);
create index batches_settlement on economy.batches (settlement_id, resource, created_at, id);
create index batches_storage on economy.batches (storage_id);
create table economy.holds ( -- goods set aside for a construction ('site') or an order to sell ('order'); they still lie in the storage
  id bigint generated always as identity primary key,
  batch_id bigint not null references economy.batches(id) on delete cascade,
  kind text not null check (kind in ('site', 'order')),
  ref bigint not null,
  resource smallint not null,
  qty bigint not null check (qty > 0)
);
create index holds_ref on economy.holds (kind, ref, resource, id);
create index holds_batch on economy.holds (batch_id);
create table economy.inbound ( -- room set aside for goods that are to come: an order to buy or a cart
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  storage_id bigint not null references economy.storages(id) on delete cascade,
  kind text not null check (kind in ('order', 'cart')),
  ref bigint not null,
  resource smallint not null references economy.resources(id),
  qty bigint not null check (qty > 0)
);
create index inbound_ref on economy.inbound (settlement_id, kind, ref, id);
create index inbound_storage on economy.inbound (storage_id);

alter table economy.towns add column gifts boolean not null default false; -- whether it takes carts sent by other lords
alter table economy.orders add column quality int not null default 5000;  -- of the goods of an order to sell
alter table economy.events add column quality int not null default 5000, add column hold text; -- hold: 'order' or 'cart', whose room (economy.inbound, ref) the goods take
alter table economy.events drop constraint events_kind_check;
-- out: goods of an order to sell were sold and leave; void: an order is no more (its market disappeared), what it held is free again
alter table economy.events add constraint events_kind_check check (kind in ('goods', 'money', 'expire', 'built', 'out', 'void'));

-- The storage outside the buildings.
create function economy.reserve_of(p_id bigint) returns bigint language plpgsql set search_path = '' as $$
declare v bigint;
begin
  select s.id into v from economy.storages s where s.settlement_id = p_id and s.kind = 'reserve';
  if v is null then insert into economy.storages(settlement_id, kind) values (p_id, 'reserve') returning id into v; end if;
  return v;
end $$;
-- Used and promised space of a storage.
create function economy.filled(p_storage bigint) returns bigint language sql stable set search_path = '' as $$
  select coalesce((select sum(b.qty * r.vol) from economy.batches b join economy.resources r on r.id = b.resource where b.storage_id = p_storage), 0)::bigint
       + coalesce((select sum(i.qty * r.vol) from economy.inbound i join economy.resources r on r.id = i.resource where i.storage_id = p_storage), 0)::bigint;
$$;
-- Storages that take this good, and how much of it fits: first those made for it, then general ones.
create function economy.rooms(p_id bigint, p_resource smallint) returns table(id bigint, qty bigint) language sql stable set search_path = '' as $$
  select v.id, v.room / r.vol / r.step * r.step from economy.resources r cross join lateral (
    select s.id, s.kind, greatest(0, s.capacity - economy.filled(s.id)) room from economy.storages s where s.settlement_id = p_id and s.kind = any (r.stores)) v
   where r.id = p_resource and v.room / r.vol >= r.step order by v.kind = 'general', v.id;
$$;
create function economy.put(p_id bigint, p_storage bigint, p_resource smallint, p_qty bigint, p_quality int, p_source text) returns void language plpgsql set search_path = '' as $$
begin
  if p_qty <= 0 then return; end if;
  update economy.batches b set qty = b.qty + p_qty where b.id = (select x.id from economy.batches x where x.storage_id = p_storage and x.resource = p_resource and x.quality = p_quality
    and x.source = p_source and x.reserved = 0 order by x.id limit 1);
  if not found then insert into economy.batches(settlement_id, storage_id, resource, qty, quality, source) values (p_id, p_storage, p_resource, p_qty, p_quality, p_source); end if;
end $$;
-- New goods go to the storages. p_force: what does not fit lies outside (only goods that are already the settlement's own).
create function economy.stow(p_id bigint, p_resource smallint, p_qty bigint, p_quality int, p_source text, p_force boolean default false) returns void language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v record;
begin
  for v in select * from economy.rooms(p_id, p_resource) loop
    exit when v_left <= 0;
    perform economy.put(p_id, v.id, p_resource, least(v_left, v.qty), p_quality, p_source); v_left := v_left - least(v_left, v.qty);
  end loop;
  if v_left > 0 and not p_force then perform economy.fail('no_space'); end if;
  perform economy.put(p_id, case when v_left > 0 then economy.reserve_of(p_id) end, p_resource, v_left, p_quality, p_source);
end $$;
-- Room for goods that are to come.
create function economy.expect(p_id bigint, p_resource smallint, p_qty bigint, p_kind text, p_ref bigint) returns void language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v record;
begin
  for v in select * from economy.rooms(p_id, p_resource) loop
    exit when v_left <= 0;
    insert into economy.inbound(settlement_id, storage_id, kind, ref, resource, qty) values (p_id, v.id, p_kind, p_ref, p_resource, least(v_left, v.qty)); v_left := v_left - least(v_left, v.qty);
  end loop;
  if v_left > 0 then perform economy.fail('no_space'); end if;
end $$;
-- Goods have come: into the room kept for them; those that nobody kept room for (sent before this migration) lie outside.
create function economy.arrive(e economy.events) returns void language plpgsql set search_path = '' as $$
declare v_left bigint := e.qty; v economy.inbound; v_n bigint;
begin
  for v in select * from economy.inbound i where i.settlement_id = e.settlement_id and i.kind = e.hold and i.ref = e.ref order by i.id loop
    exit when v_left <= 0;
    v_n := least(v_left, v.qty); v_left := v_left - v_n;
    if v_n = v.qty then delete from economy.inbound where id = v.id; else update economy.inbound set qty = qty - v_n where id = v.id; end if;
    perform economy.put(e.settlement_id, v.storage_id, e.resource, v_n, e.quality, e.reason);
  end loop;
  if v_left > 0 then perform economy.put(e.settlement_id, economy.reserve_of(e.settlement_id), e.resource, v_left, e.quality, e.reason); end if;
end $$;
create function economy.unexpect(p_id bigint, p_kind text, p_ref bigint, p_qty bigint) returns void language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v economy.inbound;
begin
  for v in select * from economy.inbound i where i.settlement_id = p_id and i.kind = p_kind and i.ref = p_ref order by i.id desc loop
    exit when v_left <= 0;
    if v_left >= v.qty then delete from economy.inbound where id = v.id; else update economy.inbound set qty = qty - v_left where id = v.id; end if;
    v_left := v_left - least(v_left, v.qty);
  end loop;
end $$;

-- Sets goods aside, the oldest first; the answer is their average quality.
create function economy.hold(p_id bigint, p_resource smallint, p_qty bigint, p_kind text, p_ref bigint) returns int language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v_n bigint; v_worth numeric := 0; b economy.batches;
begin
  for b in select * from economy.batches x where x.settlement_id = p_id and x.resource = p_resource and x.qty > x.reserved order by x.created_at, x.id for update loop
    exit when v_left <= 0;
    v_n := least(v_left, b.qty - b.reserved); v_left := v_left - v_n; v_worth := v_worth + v_n::numeric * b.quality;
    update economy.batches set reserved = reserved + v_n where id = b.id;
    insert into economy.holds(batch_id, kind, ref, resource, qty) values (b.id, p_kind, p_ref, p_resource, v_n);
  end loop;
  if v_left > 0 then perform economy.fail('no_goods'); end if;
  return round(v_worth / greatest(1, p_qty));
end $$;
-- Uses up goods that were set aside; the answer is the sum of quantity × quality.
create function economy.consume(p_kind text, p_ref bigint, p_resource smallint, p_qty bigint) returns numeric language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v_n bigint; v_worth numeric := 0; h economy.holds; b economy.batches;
begin
  for h in select * from economy.holds x where x.kind = p_kind and x.ref = p_ref and x.resource = p_resource order by x.id for update loop
    exit when v_left <= 0;
    v_n := least(v_left, h.qty); v_left := v_left - v_n;
    if v_n = h.qty then delete from economy.holds where id = h.id; else update economy.holds set qty = qty - v_n where id = h.id; end if;
    select * into b from economy.batches where id = h.batch_id for update;
    v_worth := v_worth + v_n::numeric * b.quality;
    if b.qty = v_n then delete from economy.batches where id = b.id; else update economy.batches set qty = qty - v_n, reserved = reserved - v_n where id = b.id; end if;
  end loop;
  if v_left > 0 then raise exception 'economy: goods set aside for % % are short', p_kind, p_ref; end if;
  return v_worth;
end $$;
-- Gives free what was set aside: p_qty of it, or all.
create function economy.release(p_kind text, p_ref bigint, p_qty bigint default null) returns void language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v_n bigint; h economy.holds;
begin
  for h in select * from economy.holds x where x.kind = p_kind and x.ref = p_ref order by x.id desc for update loop
    exit when v_left <= 0;
    v_n := least(coalesce(v_left, h.qty), h.qty); v_left := v_left - v_n;
    if v_n = h.qty then delete from economy.holds where id = h.id; else update economy.holds set qty = qty - v_n where id = h.id; end if;
    update economy.batches set reserved = reserved - v_n where id = h.batch_id;
  end loop;
end $$;
-- Goods leave the settlement, the oldest first; the answer is their average quality.
create function economy.draw(p_id bigint, p_resource smallint, p_qty bigint) returns int language plpgsql set search_path = '' as $$
declare v_left bigint := p_qty; v_n bigint; v_worth numeric := 0; b economy.batches;
begin
  if p_qty <= 0 then return 5000; end if;
  for b in select * from economy.batches x where x.settlement_id = p_id and x.resource = p_resource and x.qty > x.reserved order by x.created_at, x.id for update loop
    exit when v_left <= 0;
    v_n := least(v_left, b.qty - b.reserved); v_left := v_left - v_n; v_worth := v_worth + v_n::numeric * b.quality;
    if v_n = b.qty then delete from economy.batches where id = b.id; else update economy.batches set qty = qty - v_n where id = b.id; end if;
  end loop;
  if v_left > 0 then perform economy.fail('no_goods'); end if;
  return round(v_worth / p_qty);
end $$;
create or replace function economy.take(p_id bigint, p_resource smallint, p_qty bigint) returns void language plpgsql set search_path = '' as $$
begin perform economy.draw(p_id, p_resource, p_qty); end $$;
-- From one storage to others (p_to: to this one), at once; what is set aside stays. The answer: whether anything was moved.
create function economy.shift(p_id bigint, p_from bigint, p_to bigint, p_resource smallint, p_qty bigint) returns boolean language plpgsql set search_path = '' as $$
declare b economy.batches; v record; v_n bigint; v_left bigint; v_most bigint := p_qty; v_moved boolean := false;
begin
  for b in select * from economy.batches x where x.settlement_id = p_id and x.storage_id = p_from and x.qty > x.reserved and (p_resource is null or x.resource = p_resource) order by x.resource, x.created_at, x.id for update loop
    v_left := least(b.qty - b.reserved, coalesce(v_most, b.qty));
    for v in select * from economy.rooms(p_id, b.resource) o where o.id <> p_from and (p_to is null or o.id = p_to) loop
      exit when v_left <= 0;
      v_n := least(v_left, v.qty); v_left := v_left - v_n; v_most := v_most - v_n; v_moved := true;
      if v_n = b.qty then delete from economy.batches where id = b.id; else update economy.batches set qty = qty - v_n where id = b.id; end if;
      b.qty := b.qty - v_n;
      perform economy.put(p_id, v.id, b.resource, v_n, b.quality, b.source);
    end loop;
  end loop;
  return v_moved;
end $$;

-- ---------- the goods of today ----------
insert into economy.storages(settlement_id, place_id, kind, capacity)
  select q.settlement_id, q.id, b.kind, b.store * 1000000000::bigint from economy.places q left join economy.sites x on x.id = q.site_id
    join economy.building_types b on b.code = case when q.site_id is null then q.type else x.was end where b.store > 0 order by q.settlement_id, q.id;
do $$ declare k record; begin
  for k in select s.settlement_id, s.resource, s.qty from economy.stocks s where s.qty > 0 order by s.settlement_id, s.resource loop
    perform economy.stow(k.settlement_id, k.resource, k.qty, 5000, 'migration', true);
  end loop;
  for k in select * from economy.orders o where o.side = 'sell' and o.status = 'open' and o.open_units > 0 order by o.id loop -- their goods had left the stock
    with b as (insert into economy.batches(settlement_id, storage_id, resource, qty, reserved, source)
      values (k.settlement_id, economy.reserve_of(k.settlement_id), k.resource, k.open_units * 1000, k.open_units * 1000, 'migration') returning id, qty)
    insert into economy.holds(batch_id, kind, ref, resource, qty) select b.id, 'order', k.id, k.resource, b.qty from b;
  end loop;
  assert not exists (select 1 from economy.stocks s full join (select b.settlement_id, b.resource, sum(b.qty - b.reserved) qty from economy.batches b group by 1, 2) n using (settlement_id, resource)
    where coalesce(s.qty, 0) <> coalesce(n.qty, 0)), 'goods are lost';
end $$;
alter table economy.stocks rename to stocks_before;
create view economy.stocks as select t.settlement_id, r.id as resource,
  coalesce((select sum(b.qty - b.reserved) from economy.batches b where b.settlement_id = t.settlement_id and b.resource = r.id), 0)::bigint as qty from economy.towns t cross join economy.resources r;

-- ---------- who works ----------
create table economy.units ( -- a worker; for now only lords
  id bigint generated always as identity primary key,
  character_id bigint unique references public.characters(id) on delete cascade,
  energy int not null default 120000 check (energy between 0 and 120000), -- twelfths of 1/100 of a per cent: a second of work takes one, a second of rest gives four
  energy_at timestamptz not null default now(),
  health int not null default 10000 check (health between 0 and 10000),
  skills jsonb not null default '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50}',
  tools int[] not null default '{}' -- seconds of work left in each tool at hand; a new one has 300000
);
create table economy.crew ( -- who is at which construction; one place for one worker in the whole world
  unit_id bigint primary key references economy.units(id) on delete cascade,
  site_id bigint not null references economy.sites(id) on delete cascade,
  since timestamptz not null default now(),
  resting boolean not null default false
);
create index crew_site on economy.crew (site_id, since, unit_id);
-- The worker of a lord, rested up to now when not at work.
create function economy.unit_of(p_lord bigint) returns economy.units language plpgsql set search_path = '' as $$
declare u economy.units; v_s bigint;
begin
  insert into economy.units(character_id) values (p_lord) on conflict (character_id) do nothing;
  select * into u from economy.units x where x.character_id = p_lord for update;
  if not exists (select 1 from economy.crew c where c.unit_id = u.id) then
    v_s := greatest(0, floor(extract(epoch from now() - u.energy_at)));
    update economy.units set energy = least(120000, energy + 4 * v_s), energy_at = now() where id = u.id returning * into u;
  end if;
  return u;
end $$;

-- ---------- a construction ----------
alter table economy.sites
  add column op text not null default 'build' check (op in ('build', 'upgrade', 'repair')),
  add column legacy boolean not null default false, -- begun before this migration: one timer, its materials are already spent
  add column at timestamptz not null default now(), -- played up to this moment
  add column lack int not null default 0;           -- repair: what it gives back to the condition
alter table economy.sites alter column ends_at drop not null; -- when it will be over if nothing changes; null: it stands still
update economy.sites set legacy = true, op = case when was is null then 'build' else 'upgrade' end;
create table economy.jobs (
  site_id bigint not null references economy.sites(id) on delete cascade,
  seq int not null,
  job text not null,
  work bigint not null check (work > 0),   -- seconds of a worker of skill 50
  done bigint not null default 0,          -- millionths of them
  level numeric not null, min int not null, hands int not null, tool boolean not null,
  made numeric not null default 0,         -- what the workers did, and the same × their skill: for the quality
  skilled numeric not null default 0,
  primary key (site_id, seq),
  check (done between 0 and work * 1000000)
);
create table economy.job_goods (
  site_id bigint not null, seq int not null,
  resource smallint not null references economy.resources(id),
  need bigint not null check (need > 0),
  used bigint not null default 0 check (used between 0 and need),
  worth numeric not null default 0, -- the sum of quantity × quality of what was used
  primary key (site_id, seq, resource),
  foreign key (site_id, seq) references economy.jobs(site_id, seq) on delete cascade
);
create table economy.history ( -- constructions that are over
  id bigint primary key, -- the number of the construction
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  x int, y int, op text not null, type text not null, lord_id bigint references public.characters(id) on delete set null,
  starts_at timestamptz not null, over_at timestamptz not null, done boolean not null, -- false: cancelled
  quality int, spent jsonb not null default '{}'
);
create index history_settlement on economy.history (settlement_id, over_at desc);

alter table public.cell_events drop constraint cell_events_kind_check;
alter table public.cell_events add constraint cell_events_kind_check check (kind in ('arrive', 'depart', 'found', 'build', 'built', 'raze', 'repair', 'repaired'));
-- The finish of a construction is written by economy.plan; here only a deleted one takes its finish away.
drop trigger places_event on economy.places;
create or replace function private.site_event() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.cell_events e where e.site_id = old.id and e.at > now();
  return null;
end $$;

-- Plays a construction up to p_until, event by event (a work is over, somebody is tired or rested, a tool breaks), and uses up
-- the materials. p_dry: changes nothing, only looks ahead. The answer: when it is over; null — not by then, or never.
create type economy.hand as (unit bigint, energy int, resting boolean, tools int[], skills jsonb, health int, rate int);
create function economy.advance(p_site bigint, p_until timestamptz, p_dry boolean) returns timestamptz language plpgsql set search_path = '' as $$
declare s economy.sites; q economy.places; js economy.jobs[]; h economy.hand[]; u economy.hand; k int := 1; n int; i int; v_at timestamptz; v_left bigint; v_step bigint; v_rate bigint; v_hands int; v_gain bigint;
  v_rest boolean; v_to timestamptz; v_days bigint := 0; g record; v_want bigint; v_worth numeric;
begin
  select * into s from economy.sites x where x.id = p_site;
  if not found or s.legacy then return s.ends_at; end if;
  select array_agg(j order by j.seq) into js from economy.jobs j where j.site_id = p_site;
  select array_agg(row(c.unit_id, w.energy, c.resting, w.tools, w.skills, w.health, 0)::economy.hand order by c.since, c.unit_id) into h from economy.crew c join economy.units w on w.id = c.unit_id where c.site_id = p_site;
  n := array_length(js, 1); v_at := s.at;
  while k <= n and js[k].done >= js[k].work * 1000000 loop k := k + 1; end loop;
  while k <= n loop
    v_left := case when p_until is null then 1000000000 else floor(extract(epoch from p_until - v_at)) end;
    exit when v_left <= 0;
    v_rate := 0; v_hands := 0; v_rest := false; v_step := v_left;
    for i in 1..coalesce(array_length(h, 1), 0) loop
      u := h[i]; u.rate := 0;
      if u.resting then v_rest := true; v_step := least(v_step, greatest(1, (96000 - u.energy + 3) / 4));
      elsif v_hands < js[k].hands and u.health > 0 and coalesce((u.skills->>js[k].job)::int, 0) >= js[k].min and (not js[k].tool or cardinality(u.tools) > 0) then
        u.rate := (5000 + coalesce((u.skills->>js[k].job)::int, 0) * 100)::bigint * u.health / 10000;
        v_hands := v_hands + 1; v_rate := v_rate + u.rate; v_step := least(v_step, greatest(1, u.energy - 24000));
        if js[k].tool then v_step := least(v_step, u.tools[1]); end if;
      end if;
      h[i] := u;
    end loop;
    if v_rate > 0 then v_step := least(v_step, (js[k].work * 1000000 - js[k].done + v_rate * 100 - 1) / (v_rate * 100));
    elsif not v_rest and p_until is null then return null; end if;
    v_to := v_at + make_interval(secs => v_step);
    if v_rate = 0 then v_days := v_days + economy.day_at(v_to) - economy.day_at(v_at); end if; -- nobody works: the old building wears
    for i in 1..coalesce(array_length(h, 1), 0) loop
      u := h[i];
      if u.rate > 0 then
        v_gain := v_step * u.rate * 100;
        js[k].made := js[k].made + v_gain; js[k].skilled := js[k].skilled + v_gain::numeric * (u.skills->>js[k].job)::int;
        u.energy := u.energy - v_step; u.resting := u.energy <= 24000;
        if js[k].tool then u.tools[1] := u.tools[1] - v_step; if u.tools[1] <= 0 then u.tools := u.tools[2:]; end if; end if;
      else
        u.energy := least(120000, u.energy + 4 * v_step);
        if u.energy >= 96000 then u.resting := false; end if;
      end if;
      h[i] := u;
    end loop;
    js[k].done := least(js[k].work * 1000000, js[k].done + v_step * v_rate * 100);
    if js[k].done = js[k].work * 1000000 then k := k + 1; end if;
    v_at := v_to;
  end loop;
  if not p_dry then
    update economy.jobs j set done = v.done, made = v.made, skilled = v.skilled from unnest(js) v where j.site_id = p_site and j.seq = v.seq and j.done <> v.done;
    update economy.units w set energy = v.energy, energy_at = v_at, tools = v.tools from unnest(h) v where w.id = v.unit;
    update economy.crew c set resting = v.resting from unnest(h) v where c.unit_id = v.unit and c.resting <> v.resting;
    update economy.sites x set at = v_at where x.id = p_site;
    if s.op <> 'build' then
      select * into q from economy.places p where p.site_id = p_site;
      update economy.places p set condition = case when (select b.wears from economy.building_types b where b.code = p.type) then greatest(1, p.condition - 10 * v_days) else p.condition end, condition_day = economy.day_at(v_at) where p.id = q.id;
    end if;
    for g in select d.*, j.work, j.done, r.step from economy.job_goods d join economy.jobs j using (site_id, seq) join economy.resources r on r.id = d.resource where d.site_id = p_site and j.done > 0 order by d.seq, d.resource loop
      v_want := floor(g.need::numeric * g.done / (g.work * 1000000) / g.step) * g.step;
      if v_want > g.used then
        v_worth := economy.consume('site', p_site, g.resource, v_want - g.used);
        update economy.job_goods d set used = v_want, worth = d.worth + v_worth where d.site_id = p_site and d.seq = g.seq and d.resource = g.resource;
      end if;
    end loop;
  end if;
  return case when k > n then v_at end;
end $$;

-- Looks ahead and writes down when the construction will be over: for the page, the lord on the hex and the log of the hex.
create function economy.plan(p_site bigint) returns void language plpgsql set search_path = '' as $$
declare s economy.sites; v_end timestamptz := economy.advance(p_site, null, true);
begin
  update economy.sites x set ends_at = v_end where x.id = p_site returning * into s;
  delete from economy.events e where e.settlement_id = s.settlement_id and e.kind = 'built' and e.ref = p_site;
  delete from public.cell_events e where e.site_id = p_site and e.at > now();
  if v_end is null then return; end if;
  insert into economy.events(settlement_id, due_at, kind, reason, ref) values (s.settlement_id, v_end, 'built', 'build', p_site);
  insert into public.cell_events(x, y, at, kind, character_id, settlement_id, building, site_id)
    select q.x, q.y, v_end, case when s.op = 'repair' then 'repaired' else 'built' end, s.lord_id, s.settlement_id, s.type, s.id from economy.places q where q.site_id = p_site and s.lord_id is not null;
end $$;

-- A worker comes to a construction. At hand there must be a tool, if any work left needs one: it is taken from the stock.
create function economy.assign(p_site bigint, p_unit economy.units) returns void language plpgsql set search_path = '' as $$
declare s economy.sites; u economy.units := p_unit;
begin
  select * into s from economy.sites x where x.id = p_site;
  if exists (select 1 from economy.crew c where c.unit_id = u.id) then perform economy.fail('busy'); end if;
  if u.energy <= 24000 or u.health = 0 then perform economy.fail('tired'); end if;
  if exists (select 1 from economy.jobs j where j.site_id = p_site and j.done < j.work * 1000000 and coalesce((u.skills->>j.job)::int, 0) < j.min) then perform economy.fail('low_skill'); end if;
  if cardinality(u.tools) = 0 and exists (select 1 from economy.jobs j where j.site_id = p_site and j.done < j.work * 1000000 and j.tool) then
    begin perform economy.take(s.settlement_id, 9::smallint, 1000); exception when sqlstate '22023' then perform economy.fail('no_tools'); end;
    update economy.units set tools = '{300000}' where id = u.id;
  end if;
  insert into economy.crew(unit_id, site_id) values (u.id, p_site);
end $$;

-- The construction is over: the building appears, becomes its next stage or is mended. Called once, by economy.sync.
create function economy.finish(p_site bigint) returns void language plpgsql set search_path = '' as $$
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
    if b.store > 0 then
      insert into economy.storages(settlement_id, place_id, kind, capacity) values (s.settlement_id, q.id, b.kind, b.store * 1000000000::bigint)
        on conflict (place_id) do update set capacity = excluded.capacity;
    end if;
  end if;
  update economy.units u set energy_at = s.at from economy.crew c where c.unit_id = u.id and c.site_id = p_site;
  delete from economy.sites x where x.id = p_site;
end $$;
create function economy.note(p_site bigint, p_done boolean, p_at timestamptz, p_quality int) returns void language sql set search_path = '' as $$
  insert into economy.history(id, settlement_id, x, y, op, type, lord_id, starts_at, over_at, done, quality, spent)
    select s.id, s.settlement_id, q.x, q.y, s.op, s.type, s.lord_id, s.starts_at, case when s.legacy and p_done then s.ends_at else p_at end, p_done, p_quality,
      (select coalesce(jsonb_object_agg(r.code, d.used), '{}') from (select resource, sum(used) used from economy.job_goods where site_id = p_site group by 1 having sum(used) > 0) d join economy.resources r on r.id = d.resource)
      from economy.sites s join economy.places q on q.site_id = s.id where s.id = p_site;
$$;

create or replace function private.pawn_works(p_character bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from economy.sites x where x.legacy and x.lord_id = p_character and x.ends_at > now())
      or exists (select 1 from economy.units u join economy.crew c on c.unit_id = u.id join economy.sites x on x.id = c.site_id where u.character_id = p_character and (x.ends_at is null or x.ends_at > now()));
$$;

-- ---------- the passage of time ----------
-- Writes what the days changed, good by good: from p_had to p_now. Goods made have their room (checked before they are made).
create function economy.settle(p_id bigint, p_had bigint[], p_now bigint[]) returns void language plpgsql set search_path = '' as $$
begin
  for i in 1..array_length(p_now, 1) loop
    if p_now[i] < p_had[i] then perform economy.take(p_id, i::smallint, p_had[i] - p_now[i]);
    elsif p_now[i] > p_had[i] then perform economy.stow(p_id, i::smallint, p_now[i] - p_had[i], 5000, 'made', true); end if;
  end loop;
end $$;
-- As in `construction`; new: goods in batches and storages, constructions played up to now, sold goods leave by an event.
create or replace function economy.sync(p_id bigint) returns boolean language plpgsql set search_path = '' as $$
declare
  t economy.towns; e economy.events; o economy.orders; b economy.building_types; v_types economy.building_types[]; v_goal bigint := economy.day_at(now());
  q bigint[]; v_spoil int[]; v_count int[]; v_crew int[]; v_made bigint[]; v_used bigint[]; n int; i int;
  v_site economy.sites; -- a construction that is over
  v_wages bigint := 0; v_tax bigint := 0; v_food bigint := 0; v_upkeep bigint := 0; -- of the current month
  v_left bigint; v_labour bigint; v_wu bigint; v_total bigint; v_out bigint; v_bonus bigint; v_house bigint; v_keep bigint;
  v_paid bigint; v_levy bigint; v_need bigint; v_eaten bigint; v_bite bigint; v_pay bigint; v_mood bigint; v_ratio bigint; v_grow bigint; v_new bigint;
  v_eday bigint; v_flow record; v_had bigint[]; v_full bigint; v_makes boolean;
begin
  select * into t from economy.towns where settlement_id = p_id for no key update; -- not `for update`: an order or a cart of another settlement may refer to this one meanwhile
  if not found then return false; end if;
  if t.day >= v_goal and not exists (select 1 from economy.events v where v.settlement_id = p_id and v.due_at <= now()) then
    for v_site in select * from economy.sites x where x.settlement_id = p_id and not x.legacy and x.at <= now() - interval '1 second' order by x.id loop perform economy.advance(v_site.id, now(), false); end loop;
    return true;
  end if;

  select array_agg(bt order by bt.sort) into v_types from economy.building_types bt;
  n := array_length(v_types, 1);
  select array_agg(k.qty order by r.id), array_agg(r.spoil order by r.id) into q, v_spoil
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
      v_made := array_fill(0::bigint, array[n]); v_used := v_made; v_full := 0;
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
        if (select coalesce(sum(m.qty), 0) from economy.rooms(p_id, b.out) m) - v_full < v_out then continue; end if;
        v_full := v_full + v_out;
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

-- As in `construction`; the goods of the first settlers lie outside.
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
  insert into economy.batches(settlement_id, storage_id, resource, qty, source) -- outside: there is no storage yet
    select p_settlement, economy.reserve_of(p_settlement), g.id, g.qty, 'grant' from (select r.id, case r.code when 'bread' then v_people * 15000
      when 'timber' then 400000 when 'stone' then 100000 when 'tools' then 10000 when 'nails' then 112000 else 0 end as qty from economy.resources r) g where g.qty > 0;
end $$;

-- ---------- market and carts ----------
drop function economy.send(bigint, bigint, smallint, bigint, bigint, int);
-- As in 0015; new: the quality of the goods and the room kept for them, by a cart or by the order to buy (p_order).
create function economy.send(p_from bigint, p_to bigint, p_resource smallint, p_qty bigint, p_freight bigint, p_road int, p_quality int, p_order bigint) returns void language plpgsql set search_path = '' as $$
declare v_at timestamptz := now() + make_interval(secs => p_road * 3); v_id bigint;
begin
  insert into economy.shipments(from_id, to_id, resource, qty, freight, arrives_at) values (p_from, p_to, p_resource, p_qty, p_freight, v_at) returning id into v_id;
  if p_order is null then perform economy.expect(p_to, p_resource, p_qty, 'cart', v_id); end if;
  insert into economy.events(settlement_id, due_at, kind, reason, resource, qty, quality, hold, ref) values (p_to, v_at, 'goods', 'cart', p_resource, p_qty, p_quality, case when p_order is null then 'cart' else 'order' end, coalesce(p_order, v_id));
end $$;
-- As in 0015; new: goods for sale are only set aside and leave when sold; an order to buy keeps room for the goods.
create or replace function economy.place(p_id bigint, p_market bigint, p_resource smallint, p_side text, p_price bigint, p_units bigint, p_days int) returns bigint language plpgsql set search_path = '' as $$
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
  if p_side = 'sell' then
    o.quality := economy.hold(p_id, p_resource, p_units * 1000, 'order', o.id);
    update economy.orders set quality = o.quality where id = o.id;
  else perform economy.expect(p_id, p_resource, p_units * 1000, 'order', o.id); end if;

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
      economy.road(v_sell.settlement_id, p_market) + economy.road(p_market, v_buy.settlement_id), v_sell.quality, v_buy.id);
    insert into economy.events(settlement_id, due_at, kind, reason, resource, qty, ref) values (v_sell.settlement_id, now(), 'out', 'sale', p_resource, v_n * 1000, v_sell.id);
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
-- Buys p_units of one given offer, not simply the cheapest: a lord may want better goods. The money goes the same way as in economy.place.
create function economy.buy(p_id bigint, p_offer bigint, p_resource smallint, p_units bigint, p_most bigint) returns void language plpgsql set search_path = '' as $$
declare m economy.orders; v_freight bigint; v_cost bigint; v_fee bigint; v_road int; v_id bigint;
begin
  select * into m from economy.orders where id = p_offer and resource = p_resource and side = 'sell';
  if not found then perform economy.fail('gone'); end if;
  perform pg_advisory_xact_lock(hashtextextended('market:' || m.market_id || ':' || m.resource, 0));
  select * into m from economy.orders where id = p_offer for update;
  if not found or m.status <> 'open' or m.expires_at <= now() or m.open_units < p_units then perform economy.fail('gone'); end if;
  if (select character_id from public.settlements where id = m.settlement_id) = (select character_id from public.settlements where id = p_id) then perform economy.fail('own_order'); end if;
  v_road := economy.road(p_id, m.market_id);
  v_freight := v_road * 300::bigint * (select bulk from economy.resources where id = m.resource);
  v_cost := p_units * (m.price + v_freight); v_fee := p_units * m.price * 3 / 100;
  if p_most < v_cost then perform economy.fail('stale'); end if;
  insert into economy.orders(market_id, settlement_id, resource, side, price, units, open_units, freight, status, expires_at)
    values (m.market_id, p_id, m.resource, 'buy', m.price, p_units, 0, v_freight, 'done', now() + interval '7 days') returning id into v_id;
  perform economy.spend(p_id, 'order', v_cost, m.resource, p_units * 1000);
  perform economy.expect(p_id, m.resource, p_units * 1000, 'order', v_id);
  insert into economy.trades(market_id, resource, units, price, fee, buyer, seller) values (m.market_id, m.resource, p_units, m.price, v_fee, p_id, m.settlement_id);
  perform economy.pay(m.settlement_id, 'sale', p_units * m.price - v_fee, m.resource, p_units * 1000);
  perform economy.send(m.settlement_id, p_id, m.resource, p_units * 1000, p_units * (v_freight + m.freight), economy.road(m.settlement_id, m.market_id) + v_road, m.quality, v_id);
  insert into economy.events(settlement_id, due_at, kind, reason, resource, qty, ref) values (m.settlement_id, now(), 'out', 'sale', m.resource, p_units * 1000, m.id);
  update economy.orders set open_units = open_units - p_units, escrow = escrow - p_units * freight, status = case when open_units = p_units then 'done' else 'open' end where id = m.id;
end $$;
-- What other lords sell of one good, on every market: for the window of a material. road: cells from that market to p_id, null — the browser has yet to find it;
-- way: from the seller to the market.
create function public.economy_offers(p_id bigint, p_resource text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not economy.owned(p_id) then perform economy.fail('not_yours'); end if;
  return (select coalesce(jsonb_agg(to_jsonb(v) order by v.price, v.id), '[]') from (
    select o.id, o.price, o.quality, o.open_units units, s.name seller, jsonb_build_object('id', m.id, 'name', m.name, 'x', m.x, 'y', m.y) market,
        case when m.id = p_id then 0 else (select w.cost from economy.routes w where w.a = least(m.id, p_id) and w.b = greatest(m.id, p_id)) end road,
        case when m.id = s.id then 0 else (select w.cost from economy.routes w where w.a = least(m.id, s.id) and w.b = greatest(m.id, s.id)) end way
      from economy.orders o join economy.resources r on r.id = o.resource join public.settlements s on s.id = o.settlement_id join public.settlements m on m.id = o.market_id
     where r.code = p_resource and o.side = 'sell' and o.status = 'open' and o.open_units > 0 and o.expires_at > now()
       and s.character_id <> (select x.character_id from public.settlements x where x.id = p_id)
     order by o.price, o.id limit 100) v);
end $$;
create or replace function economy.market_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into economy.events(settlement_id, due_at, kind, reason, money, resource)
    select o.settlement_id, now(), 'money', 'refund', o.escrow, o.resource from economy.orders o where o.market_id = old.settlement_id and o.settlement_id <> old.settlement_id and o.status = 'open' and o.escrow > 0;
  insert into economy.events(settlement_id, due_at, kind, reason, resource, qty, ref)
    select o.settlement_id, now(), 'void', 'refund', o.resource, o.open_units * 1000, o.id from economy.orders o where o.market_id = old.settlement_id and o.settlement_id <> old.settlement_id and o.status = 'open' and o.open_units > 0;
  return old;
end $$;

-- ---------- the page ----------
-- A lord as a worker, for the page: energy, health and tools in 1/100 of a per cent. Looks only; rest is counted up to now.
create function economy.unit_view(p_lord bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('energy', coalesce(case when c.unit_id is null then least(120000, u.energy + 4 * greatest(0, floor(extract(epoch from now() - u.energy_at)))::bigint) else u.energy end, 120000) / 12,
      'health', coalesce(u.health, 10000), 'resting', coalesce(c.resting, false), 'tools', coalesce((select jsonb_agg(v / 30 order by o) from unnest(u.tools) with ordinality e(v, o)), '[]'),
      'skills', coalesce(u.skills, '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50}'),
      'site', case when x.id is not null then jsonb_build_object('id', x.id, 'x', q.x, 'y', q.y, 'type', x.type, 'op', x.op) end)
    from (select p_lord id) l left join economy.units u on u.character_id = l.id left join economy.crew c on c.unit_id = u.id left join economy.sites x on x.id = c.site_id left join economy.places q on q.site_id = x.id;
$$;
-- The player's own lord, for the page of the unit.
create function public.lord_work() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return economy.unit_view(private.settle_lord(auth.uid()));
end $$;
-- As in `construction`; new: held, gifts, storages, history.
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
      'storages', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'x', q.x, 'y', q.y, 'type', q.type, 'cap', s.capacity, 'full', economy.filled(s.id),
          'coming', (select coalesce(sum(i.qty * r.vol), 0) from economy.inbound i join economy.resources r on r.id = i.resource where i.storage_id = s.id),
          'goods', (select coalesce(jsonb_agg(jsonb_build_array(r.code, g.qty, g.reserved, g.quality) order by r.id, g.quality desc), '[]')
            from (select b.resource, b.quality, sum(b.qty) qty, sum(b.reserved) reserved from economy.batches b where b.storage_id = s.id group by 1, 2) g join economy.resources r on r.id = g.resource)) order by s.kind = 'reserve', s.id), '[]')
        from economy.storages s left join economy.places q on q.id = s.place_id where s.settlement_id = p_id and (s.kind <> 'reserve' or exists (select 1 from economy.batches b where b.storage_id = s.id))),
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
-- As in `quick_spots`; new: works of a construction, condition of buildings, the lord as a worker.
create or replace function economy.page(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select economy.view(p_id, p_mine) || jsonb_build_object('ground', exists (select 1 from economy.plots g where g.settlement_id = p_id),
      'places', (select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, q.site_id) order by q.y, q.x), '[]') from economy.places q where q.settlement_id = p_id),
      'staff', (select coalesce(jsonb_object_agg(w.type, w.crew), '{}') from economy.works w where w.settlement_id = p_id and w.crew > 0),
      'selling', (select coalesce(jsonb_agg(distinct r.code), '[]') from economy.orders o join economy.resources r on r.id = o.resource
                   where o.settlement_id = p_id and o.side = 'sell' and o.status = 'open' and o.open_units > 0 and o.expires_at > now()))
    || case when p_mine then jsonb_build_object(
      -- left: seconds to the end, ends_at null: it stands still (left — the work itself); share: done, 0 to 1; done: the same in minutes of `labour`
      'sites', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'type', x.type, 'was', x.was, 'op', x.op, 'lord', x.lord_id, 'legacy', x.legacy, 'starts_at', x.starts_at, 'ends_at', x.ends_at,
          'left', case when x.ends_at is null then w.work * (1 - w.share) else greatest(0, extract(epoch from x.ends_at - now())) end, 'share', w.share, 'done', round(b.labour * w.share),
          'crew', (select coalesce(jsonb_agg(jsonb_build_object('lord', u.character_id, 'resting', c.resting, 'tools', cardinality(u.tools)) order by c.since), '[]') from economy.crew c join economy.units u on u.id = c.unit_id where c.site_id = x.id),
          'jobs', (select coalesce(jsonb_agg(jsonb_build_object('job', j.job, 'work', j.work, 'share', j.done / (j.work * 1000000.0), 'level', j.level, 'tool', j.tool,
            'need', (select coalesce(jsonb_object_agg(r.code, jsonb_build_array(d.need, d.used)), '{}') from economy.job_goods d join economy.resources r on r.id = d.resource where d.site_id = x.id and d.seq = j.seq)) order by j.seq), '[]') from economy.jobs j where j.site_id = x.id)) order by x.id), '[]')
        from economy.sites x join economy.building_types b on b.code = x.type cross join lateral (
          select case when x.legacy then b.labour * 60.0 else (select sum(j.work) from economy.jobs j where j.site_id = x.id) end work,
            case when x.legacy then least(1, extract(epoch from now() - x.starts_at) / extract(epoch from x.ends_at - x.starts_at)) else (select sum(j.done) / (sum(j.work) * 1000000.0) from economy.jobs j where j.site_id = x.id) end share) w where x.settlement_id = p_id),
      -- finished buildings: [x, y, number, quality, condition]
      'care', (select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.id, q.quality, case when q.site_id is null then economy.worn(q, economy.day_at(now())) else q.condition end) order by q.y, q.x), '[]')
        from economy.places q left join economy.sites x on x.id = q.site_id where q.settlement_id = p_id and (q.site_id is null or x.op <> 'build')),
      'unit', (select economy.unit_view(s.character_id) from public.settlements s where s.id = p_id),
      'spots', economy.spots(p_id)) else '{}' end;
$$;
-- As in `construction`; new: repair.
create or replace function public.economy_hex(p_x int, p_y int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; j jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select d.settlement_id into v_id from public.domain_cells d where d.x = p_x and d.y = p_y;
  if v_id is null then return null; end if;
  j := public.economy_settlement(v_id) || jsonb_build_object('id', v_id);
  return j || jsonb_build_object('fits', (select coalesce(jsonb_agg(b.code order by b.sort), '[]') from economy.building_types b, economy.plots g
    where g.x = p_x and g.y = p_y and economy.fits(g, b)))
    || case when (j->>'mine')::boolean then jsonb_build_object('repair', (select jsonb_build_object('jobs', r.jobs, 'labour', (select ceil(sum((v->>'work')::numeric) / 60) from jsonb_array_elements(r.jobs) v))
      from economy.places q cross join lateral (select 10000 - economy.worn(q, economy.day_at(now())) lack) l cross join lateral (select economy.repair_recipe(q.made, l.lack) jobs) r where q.x = p_x and q.y = p_y and q.site_id is null and l.lack > 0)) else '{}' end;
end $$;
-- As in `build_anywhere`; new: how goods are stored, versions.
create or replace function public.economy_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('days_per_day', (select days_per_day from economy.world), 'food_price', 400000, 'fee_bp', 300, 'freight', 300, 'purse', 60000000, 'supply_bp', 12500,
    'resources', (select jsonb_agg(jsonb_build_object('code', r.code, 'price', r.price, 'bulk', r.bulk, 'spoil', r.spoil, 'food', r.food, 'vol', r.vol, 'step', r.step, 'stores', r.stores) order by r.id) from economy.resources r),
    'buildings', (select jsonb_agg(jsonb_build_object('code', b.code, 'land', b.land, 'cells', b.cells, 'workers', b.workers, 'housing', b.housing,
        'in', (select coalesce(jsonb_object_agg(r.code, case r.id when b.in1 then b.in1_qty else b.in2_qty end), '{}') from economy.resources r where r.id in (b.in1, b.in2)),
        'out', o.code, 'out_qty', b.out_qty, 'timber', b.timber, 'stone', b.stone, 'labour', b.labour, 'jobs', b.jobs, 'base', b.base, 'store', b.store, 'kind', b.kind, 'wears', b.wears, 'version', b.version, 'upkeep', b.upkeep, 'apart', b.apart) order by b.sort)
      from economy.building_types b left join economy.resources o on o.id = b.out));
$$;

alter table economy.commands add column digest text;
-- As in `construction`; new: repair, pause, resume, tool, equip, stow, gifts.
create or replace function public.economy_do(p_id bigint, p_action text, p_args jsonb, p_command uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_res jsonb; a jsonb := coalesce(p_args, '{}'); t economy.towns; b economy.building_types; r economy.resources; o economy.orders;
  v_type text := a->>'type'; v_x int; v_y int; v_lord bigint; v_plot economy.plots; v_n bigint; v_site economy.sites; v_money bigint; v_left numeric; v_to bigint; v_road int; v_was text; v_need record;
  v_digest text := md5(p_id || ' ' || p_action || ' ' || a::text); v_old economy.commands; v_unit economy.units; v_other bigint; v_place economy.places; v_recipe jsonb; v_op text; v_lack int; v_i bigint;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_command is null or jsonb_typeof(a) <> 'object' or pg_column_size(a) > 2000 then perform economy.fail('bad_request'); end if;
  insert into economy.commands(user_id, id, digest) values (v_user, p_command, v_digest) on conflict do nothing; -- waits for the same command in another request
  if not found then
    select * into v_old from economy.commands c where c.user_id = v_user and c.id = p_command;
    if v_old.digest is distinct from v_digest and v_old.digest is not null then perform economy.fail('bad_command'); end if;
    return coalesce(v_old.result, public.economy_settlement(p_id)); -- an old one: its answer is no longer kept
  end if;
  if not private.rate_hit('economy:' || v_user::text, 60, 120) then raise exception 'too many' using errcode = '54000'; end if;
  if random() < 0.01 then update economy.commands set result = null where at < now() - interval '7 days' and result is not null; end if; -- the number stays: it is never used again
  if not economy.owned(p_id) then perform economy.fail('not_yours'); end if;
  select s.character_id into v_lord from public.settlements s where s.id = p_id;
  -- another settlement this command touches: where the lord is at work, or where a cart goes
  if p_action = 'ship' then begin v_other := (a->>'to')::bigint; exception when others then perform economy.fail('bad_request'); end;
  elsif p_action in ('build', 'repair', 'resume', 'tool', 'equip') then
    select x.settlement_id into v_other from economy.units u join economy.crew c on c.unit_id = u.id join economy.sites x on x.id = c.site_id where u.character_id = v_lord;
  end if;
  for v_i in select distinct v from unnest(array[p_id, v_other]) v where v is not null order by v loop
    if not economy.sync(v_i) then perform economy.fail('closed'); end if;
  end loop;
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

  if p_action in ('build', 'repair', 'resume', 'raze') then -- in person: the lord of the settlement stands on the hex
    if v_x is null or v_y is null or (p_action = 'build' and b.code is null) then perform economy.fail('bad_request'); end if;
    perform 1 from public.pawns p where p.character_id = v_lord and p.x = v_x and p.y = v_y and not private.pawn_walks(p) for update; -- one work at a time
    if not found then perform economy.fail('not_here'); end if;
    select * into v_plot from economy.plots g where g.x = v_x and g.y = v_y and g.settlement_id = p_id;
    if not found then perform economy.fail('not_domain'); end if;
    select * into v_place from economy.places q where q.x = v_x and q.y = v_y and q.settlement_id = p_id;
  end if;

  case p_action
  when 'build', 'repair' then
    if private.pawn_works(v_lord) then perform economy.fail('busy'); end if;
    if p_action = 'repair' then
      if v_place.id is null then perform economy.fail('gone'); end if;
      if v_place.site_id is not null then perform economy.fail('taken'); end if;
      v_lack := 10000 - economy.worn(v_place, economy.day_at(now()));
      if v_lack <= 0 then perform economy.fail('no_repair'); end if;
      select * into b from economy.building_types where code = v_place.type;
      v_op := 'repair'; v_recipe := economy.repair_recipe(v_place.made, v_lack);
    else
      if v_place.site_id is not null or (v_place.id is not null and v_place.type is distinct from b.base) then perform economy.fail('taken'); end if;
      if not economy.fits(v_plot, b) then perform economy.fail('bad_hex'); end if;
      if (a ? 'version') and a->>'version' is distinct from b.version::text then perform economy.fail('stale'); end if;
      if b.land is not null and (t.land->>b.land)::bigint < (select coalesce(sum(w.count * x.cells), 0) from economy.works w join economy.building_types x on x.code = w.type where w.settlement_id = p_id and x.land = b.land)
        + (select coalesce(sum(case when w.land = x.land then greatest(0, x.cells - w.cells) else x.cells end), 0) from economy.sites s join economy.building_types x on x.code = s.type left join economy.building_types w on w.code = s.was where s.settlement_id = p_id and s.op <> 'repair' and x.land = b.land)
        + greatest(0, b.cells - coalesce((select x.cells from economy.building_types x where x.code = b.base and x.land = b.land), 0)) then
        perform economy.fail('no_land');
      end if;
      v_op := case when v_place.id is null then 'build' else 'upgrade' end; v_recipe := economy.recipe(economy.swapped(b.jobs, a->'swap'));
    end if;
    insert into economy.sites(settlement_id, type, was, lord_id, op, lack) values (p_id, b.code, case when v_op <> 'build' then v_place.type end, v_lord, v_op, coalesce(v_lack, 0)) returning * into v_site;
    if v_op = 'build' then insert into economy.places(x, y, settlement_id, type, site_id) values (v_x, v_y, p_id, b.code, v_site.id);
    else update economy.places q set site_id = v_site.id, condition = economy.worn(q, economy.day_at(now())), condition_day = economy.day_at(now()) where q.id = v_place.id; end if; -- the old stage stands and serves meanwhile
    insert into economy.jobs(site_id, seq, job, work, level, min, hands, tool)
      select v_site.id, e.n, j->>'job', (j->>'work')::numeric::bigint, (j->>'level')::numeric, (j->>'min')::int, (j->>'hands')::int, (j->>'tool')::boolean from jsonb_array_elements(v_recipe) with ordinality e(j, n);
    insert into economy.job_goods(site_id, seq, resource, need)
      select v_site.id, e.n, g.id, v.value::numeric::bigint from jsonb_array_elements(v_recipe) with ordinality e(j, n) cross join lateral jsonb_each_text(j->'need') v join economy.resources g on g.code = v.key;
    for v_need in select g.resource, sum(g.need)::bigint need from economy.job_goods g where g.site_id = v_site.id group by 1 order by 1 loop perform economy.hold(p_id, v_need.resource, v_need.need, 'site', v_site.id); end loop;
    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (v_x, v_y, case when v_op = 'repair' then 'repair' else 'build' end, v_lord, p_id, b.code);
  when 'pause' then -- the lord is free; the materials stay set aside
    select * into v_site from economy.sites where id = v_n and settlement_id = p_id and not legacy;
    if not found then perform economy.fail('gone'); end if;
    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_site.id;
    delete from economy.crew c where c.site_id = v_site.id;
    perform economy.plan(v_site.id);
  when 'resume' then
    select * into v_site from economy.sites where id = v_place.site_id and not legacy;
    if not found then perform economy.fail('gone'); end if;
    if v_site.ends_at is not null then perform economy.fail('busy'); end if;
    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_site.id and u.character_id = v_lord; -- stood here without a tool
    delete from economy.crew c using economy.units u where u.id = c.unit_id and c.site_id = v_site.id and u.character_id = v_lord;
    update economy.sites set at = now(), lord_id = v_lord where id = v_site.id;
    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
  when 'cancel_build' then -- the materials not used yet are free again; the stage that was being replaced or mended stays
    select * into v_site from economy.sites where id = v_n and settlement_id = p_id;
    if not found then perform economy.fail('gone'); end if;
    if v_site.legacy then -- begun by the old rules: a share of the materials by the time left
      select * into b from economy.building_types where code = v_site.type;
      for v_need in select d.resource, floor(d.qty * greatest(0, least(1, extract(epoch from v_site.ends_at - now()) / extract(epoch from v_site.ends_at - v_site.starts_at))))::bigint qty from economy.needs(b.jobs) d loop
        perform economy.stow(p_id, v_need.resource, v_need.qty, 5000, 'cancelled', true);
      end loop;
    end if;
    perform economy.release('site', v_n);
    perform economy.note(v_n, false, now(), null);
    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_n;
    if v_site.op = 'build' then delete from economy.places where site_id = v_n; else update economy.places set site_id = null where site_id = v_n; end if; -- first: a place without a site is a finished building
    delete from economy.sites where id = v_n;
    delete from economy.events where settlement_id = p_id and kind = 'built' and ref = v_n;
  when 'tool', 'equip' then -- one more tool into the hands of the lord: from the merchant or from the stock; two at most
    v_unit := economy.unit_of(v_lord);
    if cardinality(v_unit.tools) >= 2 then perform economy.fail('hands_full'); end if;
    if p_action = 'equip' then
      begin perform economy.take(p_id, 9::smallint, 1000); exception when sqlstate '22023' then perform economy.fail('no_tools'); end;
    else
      if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
      select x.price * 5 / 4 into v_money from economy.resources x where x.id = 9;
      if v_to < v_money then perform economy.fail('stale'); end if; -- `to`: the most the player agreed to pay
      perform economy.spend(p_id, 'merchant', v_money, 9::smallint, 1000);
    end if;
    update economy.units set tools = tools || 300000 where id = v_unit.id;
    for v_site in select x.* from economy.crew c join economy.sites x on x.id = c.site_id where c.unit_id = v_unit.id loop
      if v_site.settlement_id <> p_id and v_site.settlement_id is distinct from v_other then perform economy.fail('stale'); end if; -- went there this very moment: that settlement is not locked
      perform economy.plan(v_site.id);
    end loop;
  when 'supply' then -- the missing materials of a building or a repair, from the travelling merchant, in whole units: all or nothing
    if b.code is not null then v_recipe := economy.swapped(b.jobs, a->'swap');
    elsif v_x is null then perform economy.fail('bad_request');
    else
      select * into v_place from economy.places q where q.x = v_x and q.y = v_y and q.settlement_id = p_id and q.site_id is null;
      if not found then perform economy.fail('gone'); end if;
      v_recipe := economy.repair_recipe(v_place.made, 10000 - economy.worn(v_place, economy.day_at(now())));
    end if;
    if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
    v_money := 0;
    for v_need in select d.resource, x.price, ceil((d.qty - k.qty) / 1000.0)::bigint as units
      from economy.needs(v_recipe) d join economy.resources x on x.id = d.resource join economy.stocks k on k.settlement_id = p_id and k.resource = d.resource
     where d.qty > k.qty order by d.resource
    loop
      v_i := v_need.units * v_need.price * 5 / 4; v_money := v_money + v_i;
      if v_to < v_money then perform economy.fail('stale'); end if;
      perform economy.spend(p_id, 'merchant', v_i, v_need.resource, v_need.units * 1000);
      perform economy.stow(p_id, v_need.resource, v_need.units * 1000, 5000, 'merchant');
    end loop;
  when 'buy' then -- n units of one good: from the offer `offer` of another lord or, without it, from the travelling merchant; `to` — the most to pay
    begin v_i := (a->>'offer')::bigint; exception when others then perform economy.fail('bad_request'); end;
    if r.id is null or v_to is null or v_n is null or v_n not between 1 and 1000000 then perform economy.fail('bad_request'); end if;
    if v_i is not null then perform economy.buy(p_id, v_i, r.id, v_n, v_to); perform economy.sync(p_id);
    else
      if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
      v_money := v_n * r.price * 5 / 4;
      if v_to < v_money then perform economy.fail('stale'); end if;
      perform economy.spend(p_id, 'merchant', v_money, r.id, v_n * 1000);
      perform economy.stow(p_id, r.id, v_n * 1000, 5000, 'merchant');
    end if;
  when 'stow' then -- from one storage to the others: n — from, to — into (none: wherever it fits), units — how many
    begin v_i := (a->>'units')::bigint; exception when others then perform economy.fail('bad_request'); end;
    if v_i is not null and (v_i < 1 or v_i > 1000000 or r.id is null) then perform economy.fail('bad_request'); end if;
    if not exists (select 1 from economy.storages s where s.id = v_n and s.settlement_id = p_id) then perform economy.fail('gone'); end if;
    if not economy.shift(p_id, v_n, v_to, r.id, v_i * 1000) then perform economy.fail('no_space'); end if;
  when 'gifts' then
    if v_n is null or v_n not in (0, 1) then perform economy.fail('bad_request'); end if;
    update economy.towns set gifts = v_n = 1 where settlement_id = p_id;
  when 'raze' then
    if v_plot.centre then perform economy.fail('square'); end if;
    if exists (select 1 from economy.storages s where s.place_id = v_place.id and (exists (select 1 from economy.batches g where g.storage_id = s.id) or exists (select 1 from economy.inbound i where i.storage_id = s.id))) then perform economy.fail('not_empty'); end if;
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
    perform economy.release('order', o.id, o.open_units * 1000); perform economy.unexpect(p_id, 'order', o.id, o.open_units * 1000);
    perform economy.pay(p_id, 'refund', o.escrow, o.resource);
    perform economy.sync(p_id);
  when 'ship' then -- to another settlement, one's own or a stranger's
    if r.id is null or v_n is null or v_n not between 1 and 1000000 or v_to is null or v_to = p_id then perform economy.fail('bad_request'); end if;
    if not exists (select 1 from economy.towns where settlement_id = v_to) then perform economy.fail('closed'); end if;
    if not (select w.gifts from economy.towns w where w.settlement_id = v_to) and (select s.character_id from public.settlements s where s.id = v_to) <> v_lord then perform economy.fail('no_gifts'); end if;
    v_road := economy.road(p_id, v_to);
    v_money := v_n * v_road * 300 * r.bulk;
    v_lack := economy.draw(p_id, r.id, v_n * 1000); -- their quality
    perform economy.spend(p_id, 'freight', v_money, r.id, v_n * 1000);
    perform economy.send(p_id, v_to, r.id, v_n * 1000, v_money, v_road, v_lack, null);
  else perform economy.fail('bad_request');
  end case;

  v_res := economy.page(p_id, true);
  update economy.commands set result = v_res where user_id = v_user and id = p_command;
  return v_res;
end $$;

-- As in `places_map`; new: a building under repair is not one that is being built.
create or replace function public.places_map(p_x int default null, p_y int default null, p_r int default null)
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, s.id is not null and s.op <> 'repair') order by q.y, q.x), '[]'::jsonb)
    from economy.places q left join economy.sites s on s.id = q.site_id
   where p_x is null or p_y is null or p_r is null
      or (q.x between p_x - p_r and p_x + p_r and private.cell_distance(q.x, q.y, p_x, p_y) <= p_r);
$$;
-- For the author and the tests: what does not add up; empty — everything is in order.
create function economy.audit() returns setof text language sql stable set search_path = '' as $$
  select 'batch ' || b.id || ': set aside ' || b.reserved || ', in holds ' || coalesce(h.q, 0) from economy.batches b left join (select batch_id, sum(qty) q from economy.holds group by 1) h on h.batch_id = b.id where b.reserved <> coalesce(h.q, 0)
  union all select 'construction ' || s.id || ': materials' from economy.sites s where not s.legacy and coalesce((select sum(need - used) from economy.job_goods where site_id = s.id), 0) <> coalesce((select sum(qty) from economy.holds where kind = 'site' and ref = s.id), 0)
  union all select 'hold ' || h.id || ' of nothing' from economy.holds h where h.kind = 'site' and not exists (select 1 from economy.sites s where s.id = h.ref)
  union all select 'order ' || o.id || ': goods' from economy.orders o where o.side = 'sell' and o.status = 'open' and o.open_units * 1000 > coalesce((select sum(qty) from economy.holds where kind = 'order' and ref = o.id), 0)
  union all select 'storage ' || s.id || ' is over its limit' from economy.storages s where s.kind <> 'reserve' and economy.filled(s.id) > s.capacity
  union all select 'construction ' || s.id || ': no hex or not one end' from economy.sites s where not exists (select 1 from economy.places q where q.site_id = s.id) or (select count(*) from economy.events e where e.kind = 'built' and e.ref = s.id) <> case when s.ends_at is null then 0 else 1 end
  union all select 'buildings of ' || settlement_id || ', ' || type from (select q.settlement_id, coalesce(s.was, q.type) type, count(*) n from economy.places q left join economy.sites s on s.id = q.site_id where q.site_id is null or s.was is not null group by 1, 2) p
    full join (select * from economy.works where count > 0) w using (settlement_id, type) where coalesce(p.n, 0) <> coalesce(w.count, 0)
  union all select * from economy.catalog_faults();
$$;

-- ---------- access ----------
do $$ declare t text; begin
  foreach t in array array['storages', 'batches', 'holds', 'inbound', 'units', 'crew', 'jobs', 'job_goods', 'history'] loop execute format('alter table economy.%I enable row level security', t); end loop; -- no policies: only through the functions
end $$;
revoke all on all tables in schema economy from public, anon, authenticated;
revoke all on all functions in schema economy from public, anon, authenticated;
revoke all on function private.site_event(), private.pawn_works(bigint) from public, anon, authenticated;
revoke all on function public.economy_open(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.economy_open(bigint, jsonb) to service_role;
revoke all on function public.economy_offers(bigint, text), public.lord_work(), public.economy_settlement(bigint), public.economy_catalog(), public.economy_hex(int, int), public.economy_do(bigint, text, jsonb, uuid) from public, anon;
grant execute on function public.economy_offers(bigint, text), public.lord_work(), public.economy_settlement(bigint), public.economy_catalog(), public.economy_hex(int, int), public.economy_do(bigint, text, jsonb, uuid) to authenticated;

do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'construction: %', v; end if;
end $$;
