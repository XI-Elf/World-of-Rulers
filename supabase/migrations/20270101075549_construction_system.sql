-- World of Rulers: the construction system of the author's specification (World-of-Rulers-Construction-Specification.md,
-- 01.01.2027, the author's file in the project), stages 2–5: the model, the inventory, the units and the construction works.
-- What is kept of `construction` (30.12.2026): the catalogue (huts 1–6, the open storage, barns 1–4, the market square) with
-- its numbers, one hex — one building, an upgrade on the same hex, the lord builds in person. What is new:
-- * Goods are batches in storages of real volume (Іннь³). Materials of a construction are reserved in the storage when it
--   begins and are used up job by job as the work goes; a cancelled one gives back only what was not used yet.
-- * A construction is a project of jobs done one after another by units standing on the hex: the lord now, other units
--   later through the same tables. Work, stamina and the wear of tools are counted on the server by whole seconds, so the
--   result is the same however often it is asked.
-- * Buildings have an id, a quality (from materials, skill and tools) and a condition that wears by 0.1 point a game day;
--   repair brings it back. Demolition is one command and gives nothing back.
-- * A repeated command with the same id and other data is refused (bad_command); receipts are kept.
-- Old saves: stocks become batches of base quality in the service reserve of the domain (not a building, takes nothing in,
-- gives out); finished buildings keep their types, get quality 50 % (base) and condition 100 %; constructions begun before
-- this file finish as they were begun (engine 1: `economy.sites`). Nothing of the players is deleted.
-- Texts for the browser: js/economystrings.js. Rules and what is an assumption: docs/construction-system.md.
-- Contains ALTER TABLE … ADD CONSTRAINT and UPDATE of all stocks, so the SQL editor may ask to confirm.

-- Everything up to now, as it was: constructions that are over by time become buildings before anything changes.
do $$ declare v bigint; begin for v in select t.settlement_id from economy.towns t order by 1 loop perform economy.sync(v); end loop; end $$;

-- ---------- goods: step, volume, classes of storage ----------
-- Whole numbers: quantity in thousandths of a unit, volume in micro-Іннь³ for one unit (nano-Іннь³ for a thousandth).
alter table economy.resources
  add column step int not null default 1 check (step in (1, 1000)),          -- 1000: counted in whole pieces
  add column volume bigint not null default 0 check (volume >= 0),            -- micro-Іннь³ for one unit
  add column category text not null default 'bulk',
  add column classes text[] not null default '{general}',                    -- storages that take it
  add column quality int not null default 5000 check (quality between 0 and 10000); -- of a new batch of unknown quality
update economy.resources r set step = v.step, volume = v.volume, category = v.category, classes = v.classes from (values
  ('wheat', 1, 10000, 'grain', '{barn,general}'::text[]), ('flour', 1, 10000, 'grain', '{barn,general}'),
  ('bread', 1, 2000, 'food', '{pantry,general}'), ('meat', 1, 10000, 'food', '{pantry,general}'), ('fish', 1, 10000, 'food', '{pantry,general}'),
  ('timber', 1, 1000000, 'bulk', '{yard,general}'), ('stone', 1, 1000000, 'bulk', '{yard,general}'), ('ore', 1, 1000000, 'bulk', '{yard,general}'),
  ('tools', 1000, 5000, 'equipment', '{yard,barn,pantry,general}'),
  ('nails', 1000, 100, 'hardware', '{yard,pantry,general}'), ('screws', 1000, 100, 'hardware', '{yard,pantry,general}')) v(code, step, volume, category, classes)
 where r.code = v.code;

-- ---------- storages and batches ----------
-- A storage is a room of one building (x, y), or the service reserve of the domain (class legacy, no building): it keeps the
-- starting grant and what was there before this file, gives out and takes nothing new except what it already owes the domain.
create table economy.storages (
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  x int, y int,
  class text not null check (class in ('pantry', 'barn', 'yard', 'general', 'legacy')),
  capacity bigint not null default 0 check (capacity >= 0), -- nano-Іннь³ (1 Іннь³ = 1 000 000 000)
  intake boolean not null default true,
  version int not null default 1,
  check ((class = 'legacy') = (x is null) and (x is null) = (y is null))
);
create unique index storages_legacy on economy.storages (settlement_id) where class = 'legacy';
create unique index storages_place on economy.storages (x, y, class) where x is not null;
create index storages_settlement on economy.storages (settlement_id);
-- Goods on the way in, with room kept for them (carts and orders: the next stage of the specification).
create table economy.inbound (
  id bigint generated always as identity primary key,
  storage_id bigint not null references economy.storages(id) on delete cascade,
  ref text not null,
  volume bigint not null check (volume >= 0)
);
create index inbound_storage on economy.inbound (storage_id);
create table economy.batches (
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  storage_id bigint not null references economy.storages(id) on delete cascade,
  resource smallint not null references economy.resources(id),
  qty bigint not null check (qty >= 0),                                  -- there physically, thousandths
  reserved bigint not null default 0 check (reserved >= 0 and reserved <= qty), -- for constructions
  quality int not null default 5000 check (quality between 0 and 10000),
  baseline boolean not null default true,                                -- quality unknown: shown as the base
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  source text not null,
  fraction boolean not null default false                                -- old saves: a part of a piece
);
create index batches_pick on economy.batches (settlement_id, resource, expires_at, created_at, id);
create index batches_storage on economy.batches (storage_id);

-- economy.stocks is now what is available of the batches (qty − reserved), kept by this trigger only.
create function economy.batch_stock() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update economy.stocks set qty = qty - (old.qty - old.reserved) where settlement_id = old.settlement_id and resource = old.resource;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    insert into economy.stocks as k(settlement_id, resource, qty) values (new.settlement_id, new.resource, new.qty - new.reserved)
      on conflict (settlement_id, resource) do update set qty = k.qty + excluded.qty;
  end if;
  return null;
end $$;
create trigger batches_stock after insert or update or delete on economy.batches for each row execute function economy.batch_stock();

-- nano-Іннь³ taken in a storage: goods that are there (reserved ones too) and room kept for goods on the way
create function economy.used(p_storage bigint) returns bigint language sql stable set search_path = '' as $$
  select coalesce((select sum(b.qty * r.volume) from economy.batches b join economy.resources r on r.id = b.resource where b.storage_id = p_storage), 0)::bigint
    + coalesce((select sum(i.volume) from economy.inbound i where i.storage_id = p_storage), 0)::bigint;
$$;
create function economy.legacy(p_id bigint) returns bigint language plpgsql set search_path = '' as $$
declare v bigint;
begin
  select id into v from economy.storages where settlement_id = p_id and class = 'legacy';
  if v is null then insert into economy.storages(settlement_id, class, intake) values (p_id, 'legacy', false) returning id into v; end if;
  return v;
end $$;
-- One batch more, or more of the same batch: same storage, good, quality and origin, no date, nothing reserved.
create function economy.add_batch(p_id bigint, p_storage bigint, p_resource smallint, p_qty bigint, p_quality int, p_baseline boolean, p_source text, p_fraction boolean default false)
returns void language plpgsql set search_path = '' as $$
begin
  if p_qty <= 0 then return; end if;
  update economy.batches b set qty = b.qty + p_qty where b.id = (select x.id from economy.batches x where x.storage_id = p_storage and x.resource = p_resource
    and x.quality = p_quality and x.baseline = p_baseline and x.source = p_source and x.expires_at is null and x.reserved = 0 and x.fraction = p_fraction order by x.id limit 1);
  if not found then
    insert into economy.batches(settlement_id, storage_id, resource, qty, quality, baseline, source, fraction) values (p_id, p_storage, p_resource, p_qty, p_quality, p_baseline, p_source, p_fraction);
  end if;
end $$;
-- Goods come in: into the storages that take them (the specialised ones first, then general, then by id), as much as there is
-- room for, whole pieces. p_strict: all or nothing ('no_space'); otherwise what does not fit is kept in the service reserve of
-- the domain: goods the domain is owed (a cart, an order given back) are never lost.
create function economy.put(p_id bigint, p_resource smallint, p_qty bigint, p_source text, p_strict boolean, p_quality int default null, p_baseline boolean default true)
returns void language plpgsql set search_path = '' as $$
declare r economy.resources; s record; v_left bigint := p_qty; v_fit bigint;
begin
  if p_qty <= 0 then return; end if;
  select * into r from economy.resources where id = p_resource;
  for s in select st.id, st.capacity - economy.used(st.id) room from economy.storages st
    where st.settlement_id = p_id and st.class <> 'legacy' and st.intake and st.class = any (r.classes) order by st.class = 'general', st.id
  loop
    v_fit := case when r.volume = 0 then v_left else least(v_left, greatest(0, s.room) / r.volume) end;
    if v_fit < v_left then v_fit := v_fit / r.step * r.step; end if;
    if v_fit > 0 then
      perform economy.add_batch(p_id, s.id, p_resource, v_fit, coalesce(p_quality, r.quality), p_baseline, p_source);
      v_left := v_left - v_fit;
    end if;
    exit when v_left = 0;
  end loop;
  if v_left > 0 then
    if p_strict then perform economy.fail('no_space'); end if;
    perform economy.add_batch(p_id, economy.legacy(p_id), p_resource, v_left, coalesce(p_quality, r.quality), p_baseline, p_source);
  end if;
end $$;
-- Goods go out: only what is available, the batch that ends soonest first, then the oldest, then by id.
create or replace function economy.take(p_id bigint, p_resource smallint, p_qty bigint) returns void language plpgsql set search_path = '' as $$
declare b record; v_left bigint := p_qty; v_n bigint;
begin
  if p_qty <= 0 then return; end if;
  if coalesce((select k.qty from economy.stocks k where k.settlement_id = p_id and k.resource = p_resource), 0) < p_qty then perform economy.fail('no_goods'); end if;
  for b in select x.id, x.qty - x.reserved av from economy.batches x where x.settlement_id = p_id and x.resource = p_resource and x.qty > x.reserved
    order by x.expires_at nulls last, x.created_at, x.id for update
  loop
    v_n := least(v_left, b.av);
    update economy.batches set qty = qty - v_n where id = b.id;
    v_left := v_left - v_n;
    exit when v_left = 0;
  end loop;
  if v_left > 0 then perform economy.fail('no_goods'); end if;
  delete from economy.batches x where x.settlement_id = p_id and x.resource = p_resource and x.qty = 0
    and not exists (select 1 from economy.allocations a where a.batch_id = x.id and a.reserved > a.consumed + a.released);
end $$;
-- For an administrator and the checks: make the available quantity of a good p_qty (the service reserve takes the difference).
create function economy.stock_set(p_id bigint, p_resource smallint, p_qty bigint) returns void language plpgsql set search_path = '' as $$
declare v bigint := coalesce((select k.qty from economy.stocks k where k.settlement_id = p_id and k.resource = p_resource), 0);
begin
  if p_qty > v then perform economy.add_batch(p_id, economy.legacy(p_id), p_resource, p_qty - v, 5000, true, 'admin');
  elsif p_qty < v then perform economy.take(p_id, p_resource, v - p_qty); end if;
end $$;

-- ---------- units: who can work ----------
-- The lord of a settlement is the only unit of the game for now; a unit row is made for a character when it first works.
-- Skills 0…100 by kind of work (no row: 0); a lord of the old saves gets 50 for the kinds of work the game has.
-- Stamina and the wear of tools are kept as bp × 60, so the rates per minute are whole per second.
create table economy.units (
  id bigint generated always as identity primary key,
  character_id bigint unique references public.characters(id) on delete cascade,
  health int not null default 10000 check (health between 0 and 10000),
  energy bigint not null default 600000 check (energy between 0 and 600000), -- 10000 bp × 60
  resting boolean not null default false,
  free_at timestamptz,                       -- when it left its last work: it gets its breath back meanwhile (+20 bp a minute)
  skills jsonb not null default '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50}',
  created_at timestamptz not null default now()
);
-- A tool is a thing a unit carries (it leaves the stock when taken); worn out, it is broken and does nothing.
create table economy.tool_items (
  id bigint generated always as identity primary key,
  unit_id bigint not null references economy.units(id) on delete cascade,
  resource smallint not null default 9 references economy.resources(id),
  quality int not null default 5000 check (quality between 0 and 10000),
  wear bigint not null default 600000 check (wear between 0 and 600000), -- durability, bp × 60; 0: broken
  taken_at timestamptz not null default now()
);
create index tool_items_unit on economy.tool_items (unit_id);
-- The unit of a character, with the breath it got back while it did not work (an assumption: the specification counts rest
-- only for units on a project).
create function economy.unit_of(p_character bigint) returns economy.units language plpgsql set search_path = '' as $$
declare u economy.units;
begin
  insert into economy.units(character_id) values (p_character) on conflict (character_id) do nothing;
  update economy.units x set energy = least(600000, x.energy + 20 * floor(extract(epoch from now() - x.free_at))::bigint),
    resting = x.resting and x.energy + 20 * floor(extract(epoch from now() - x.free_at))::bigint < 480000, free_at = null
   where x.character_id = p_character and x.free_at is not null and x.free_at < now();
  select * into u from economy.units where character_id = p_character for update;
  return u;
end $$;
-- The units of a project go free at p_at.
create function economy.free(p_project bigint, p_at timestamptz) returns void language plpgsql set search_path = '' as $$
begin
  with f as (update economy.assignments set released_at = p_at where project_id = p_project and released_at is null returning unit_id)
  update economy.units u set free_at = p_at from f where u.id = f.unit_id;
end $$;

-- ---------- the catalogue ----------
-- jobs of a type, as before: [{ job, n, need: { good: thousandths } }]; each may also have work (base seconds), min_skill,
-- max_workers, tools (pieces for a worker) and slots [{ slot, required, alts: { good: thousandths } }] instead of need.
-- Defaults (specification 2.3): work — n × 10 minutes (earthworks 5.5), min_skill 0, max_workers 4, a tool for every kind
-- of work but surveying, every material of the old recipe required and without alternatives.
alter table economy.building_types
  add column version int not null default 1,
  add column store_class text check (store_class in ('pantry', 'barn', 'yard', 'general')),
  add column wears boolean not null default true,       -- loses condition day by day
  add column repairable boolean not null default true,
  add column strength_base int, add column security_base int, -- not made up: none yet
  add column min_level int not null default 1;          -- of the settlement
update economy.building_types set store_class = case when code like 'hut%' then 'pantry' when code like 'barn%' then 'barn' when code = 'yard' then 'yard' end;
update economy.building_types set wears = false, repairable = false where code = 'market';

-- Minutes of work of a lord of skill 50 (labour of the type): the base seconds of its jobs (work, or n × 10 minutes, earthworks 5.5).
create or replace function economy.minutes(p_jobs jsonb) returns bigint language sql immutable set search_path = '' as $$
  select ceil(coalesce(sum(coalesce((j->>'work')::numeric / 60, (j->>'n')::numeric * case j->>'job' when 'earthworks' then 5.5 else 10 end)), 0))::bigint from jsonb_array_elements(p_jobs) j;
$$;
create function economy.recipe(p_jobs jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('seq', o, 'job', j->>'job',
      'work', coalesce((j->>'work')::bigint, ceil((j->>'n')::numeric * case j->>'job' when 'earthworks' then 330 else 600 end)::bigint),
      'min_skill', coalesce((j->>'min_skill')::int, 0), 'max_workers', coalesce((j->>'max_workers')::int, 4),
      'tools', coalesce((j->>'tools')::int, case j->>'job' when 'surveying' then 0 else 1 end),
      'slots', coalesce(j->'slots', (select coalesce(jsonb_agg(jsonb_build_object('slot', n.key, 'required', true, 'alts', jsonb_build_object(n.key, n.value)) order by n.key), '[]')
        from jsonb_each(coalesce(j->'need', '{}')) n where n.value::bigint > 0))) order by o), '[]')
  from jsonb_array_elements(p_jobs) with ordinality x(j, o);
$$;
-- null, or what is wrong with the recipe of a type (the catalogue refuses it).
create function economy.recipe_fault(p_code text, p_base text, p_jobs jsonb) returns text language plpgsql stable set search_path = '' as $$
declare j jsonb; s jsonb; a record; v_code text := p_base; n int := 0;
begin
  if jsonb_typeof(p_jobs) <> 'array' then return 'jobs'; end if;
  for j in select value from jsonb_array_elements(economy.recipe(p_jobs)) loop
    if j->>'job' is null or (j->>'work')::bigint <= 0 then return 'work'; end if;
    if (j->>'max_workers')::int < 1 or (j->>'min_skill')::int not between 0 and 100 or (j->>'tools')::int < 0 then return 'workers'; end if;
    for s in select value from jsonb_array_elements(j->'slots') loop
      if jsonb_typeof(s->'alts') <> 'object' or s->'alts' = '{}' then return 'slot'; end if;
      for a in select e.key, e.value from jsonb_each(s->'alts') e loop
        if not exists (select 1 from economy.resources r where r.code = a.key and (a.value)::bigint > 0 and (a.value)::bigint % r.step = 0) then return 'material ' || a.key; end if;
      end loop;
    end loop;
  end loop;
  while v_code is not null loop -- the stages go back to a first one
    if v_code = p_code or n > 50 then return 'cycle'; end if;
    select base into v_code from economy.building_types where code = v_code; n := n + 1;
  end loop;
  return null;
end $$;
create function economy.type_check() returns trigger language plpgsql set search_path = '' as $$
declare v text := economy.recipe_fault(new.code, new.base, new.jobs);
begin
  if v is not null then perform economy.fail('bad_recipe'); end if;
  if tg_op = 'UPDATE' and (new.jobs, new.base, new.store, new.housing, new.store_class) is distinct from (old.jobs, old.base, old.store, old.housing, old.store_class) then new.version := old.version + 1; end if;
  if new.jobs <> '[]' then new.labour := economy.minutes(new.jobs); end if;
  return new;
end $$;
create trigger building_types_check before insert or update on economy.building_types for each row execute function economy.type_check();

-- ---------- buildings ----------
-- economy.places was one building on a hex; now also its id, quality, condition and what it is made of.
alter table economy.places
  add column id bigint generated always as identity,
  add column built boolean not null default true,           -- false: a new one under construction
  add column quality int not null default 5000 check (quality between 0 and 10000),
  add column baseline boolean not null default true,         -- quality of the old saves: the base, not measured
  add column condition int not null default 10000 check (condition between 1 and 10000),
  add column condition_day bigint,                          -- the game day the wear is counted to
  add column work_total bigint not null default 0,          -- base seconds of work of all its stages
  add column history jsonb not null default '[]',           -- the stages it went through: [{ type, jobs: [{ job, work, use }] , fallback }]
  add column project_id bigint;
alter table economy.places add constraint places_id unique (id);
update economy.places q set built = false where q.site_id is not null and not exists (select 1 from economy.sites s where s.id = q.site_id and s.was is not null);
-- A place written with a construction begun before this file (economy_ground, 0016) is a new building under construction.
create function economy.place_built() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.site_id is not null and not exists (select 1 from economy.sites s where s.id = new.site_id and s.was is not null) then new.built := false; end if;
  if new.condition_day is null then new.condition_day := economy.day_at(now()); end if;
  return new;
end $$;
create trigger places_built before insert on economy.places for each row execute function economy.place_built();

-- ---------- projects ----------
-- A construction, an upgrade or a repair on one hex: its recipe frozen when it began, jobs one after another, the materials
-- reserved in batches, the units at work. running and paused are active; completed and cancelled never change again.
create table economy.projects (
  id bigint generated always as identity primary key,
  settlement_id bigint not null references economy.towns(settlement_id) on delete cascade,
  x int not null, y int not null,
  kind text not null check (kind in ('new', 'upgrade', 'repair')),
  status text not null check (status in ('running', 'paused', 'completed', 'cancelled')),
  why text,                                  -- of a pause: manual, rest, no_tool, skill, away, nobody
  source_type text references economy.building_types(code),
  target_type text not null references economy.building_types(code),
  version int not null,                      -- of the type when it began
  recipe jsonb not null,                     -- economy.recipe with the chosen material of every slot
  deficit int,                               -- repair: condition to bring back, bp
  lord_id bigint references public.characters(id) on delete set null, -- who began it
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(), -- worked out up to
  completed_at timestamptz, cancelled_at timestamptz,
  quality int
);
create unique index projects_hex on economy.projects (x, y) where status in ('running', 'paused');
create index projects_active on economy.projects (settlement_id) where status in ('running', 'paused');
create table economy.project_jobs (
  project_id bigint not null references economy.projects(id) on delete cascade,
  seq int not null,
  job text not null,
  min_skill int not null, max_workers int not null, tools int not null,
  work bigint not null check (work > 0),     -- micro-work: base seconds × 1 000 000
  done bigint not null default 0,
  skill_work numeric not null default 0,     -- Σ work done × skill of who did it
  primary key (project_id, seq),
  check (done between 0 and work)
);
create table economy.allocations (
  id bigint generated always as identity primary key,
  project_id bigint not null references economy.projects(id) on delete cascade,
  seq int not null,
  slot text not null,
  resource smallint not null references economy.resources(id),
  batch_id bigint references economy.batches(id) on delete set null,
  quality int not null,
  reserved bigint not null check (reserved > 0),
  consumed bigint not null default 0,
  released bigint not null default 0,
  check (consumed >= 0 and released >= 0 and consumed + released <= reserved)
);
create index allocations_project on economy.allocations (project_id, seq);
create index allocations_batch on economy.allocations (batch_id);
create table economy.assignments (
  id bigint generated always as identity primary key,
  project_id bigint not null references economy.projects(id) on delete cascade,
  unit_id bigint not null references economy.units(id) on delete cascade,
  at timestamptz not null default now(),
  released_at timestamptz,
  work bigint not null default 0             -- micro-work this unit did here
);
create unique index assignments_unit on economy.assignments (unit_id) where released_at is null;
create index assignments_project on economy.assignments (project_id) where released_at is null;
alter table economy.places add constraint places_project foreign key (project_id) references economy.projects(id) on delete set null;

-- Receipts of commands: the digest of the request; a repeat with other data is refused. Kept (answers of a week and older
-- are dropped, the receipt stays), so an id is never used twice.
alter table economy.commands add column digest text;
alter table economy.events drop constraint events_kind_check;
alter table economy.events add constraint events_kind_check check (kind in ('goods', 'money', 'expire', 'built', 'done'));

do $$ declare t text; begin
  foreach t in array array['storages', 'inbound', 'batches', 'units', 'tool_items', 'projects', 'project_jobs', 'allocations', 'assignments'] loop
    execute format('alter table economy.%I enable row level security', t); -- no policies: only through the functions
  end loop;
end $$;

-- ---------- condition ----------
-- 0.1 point (10 bp) for every finished game day in the usual state, not below 1 bp; the market square does not wear. A
-- building under a running upgrade or repair does not wear: the work moves its condition_day on (economy.advance).
create function economy.wear(p_id bigint, p_day bigint, p_x int default null, p_y int default null) returns void language sql set search_path = '' as $$
  update economy.places q set condition = case when b.wears then greatest(1, q.condition - 10 * (p_day - q.condition_day))::int else q.condition end, condition_day = p_day
    from economy.building_types b where q.settlement_id = p_id and (p_x is null or (q.x = p_x and q.y = p_y)) and q.built and b.code = q.type and q.condition_day < p_day;
$$;

-- ---------- storages of buildings ----------
-- A building with `store` has one room of its class: as many Іннь³ as the catalogue says (shown as m³ before). An upgrade
-- changes the room in place and never below what is in it.
create function economy.room_fits(p_id bigint, p_x int, p_y int, b economy.building_types) returns boolean language sql stable set search_path = '' as $$
  select not exists (select 1 from economy.storages s where s.x = p_x and s.y = p_y and s.settlement_id = p_id
    and (b.store_class is null or s.class <> b.store_class or economy.used(s.id) > b.store * 1000000000::bigint) and economy.used(s.id) > 0);
$$;
create function economy.room_set(p_id bigint, p_x int, p_y int, b economy.building_types) returns void language plpgsql set search_path = '' as $$
begin
  delete from economy.storages s where s.x = p_x and s.y = p_y and s.settlement_id = p_id and (b.store_class is null or b.store <= 0 or s.class <> b.store_class) and economy.used(s.id) = 0;
  if b.store > 0 and b.store_class is not null then
    update economy.storages s set capacity = b.store * 1000000000::bigint, version = s.version + 1 where s.x = p_x and s.y = p_y and s.class = b.store_class;
    if not found then insert into economy.storages(settlement_id, x, y, class, capacity) values (p_id, p_x, p_y, b.store_class, b.store * 1000000000::bigint); end if;
  end if;
end $$;

-- ---------- materials of a project ----------
-- Reserve p_qty of a good for a slot of a job: in batches, the one that ends soonest first, then the oldest, then by id.
create function economy.reserve(p_id bigint, p_project bigint, p_seq int, p_slot text, p_resource smallint, p_qty bigint) returns void language plpgsql set search_path = '' as $$
declare b record; v_left bigint := p_qty; v_n bigint;
begin
  if p_qty <= 0 then return; end if;
  for b in select x.id, x.qty - x.reserved av, x.quality from economy.batches x where x.settlement_id = p_id and x.resource = p_resource and x.qty > x.reserved
    order by x.expires_at nulls last, x.created_at, x.id for update
  loop
    v_n := least(v_left, b.av);
    update economy.batches set reserved = reserved + v_n where id = b.id;
    insert into economy.allocations(project_id, seq, slot, resource, batch_id, quality, reserved) values (p_project, p_seq, p_slot, p_resource, b.id, b.quality, v_n);
    v_left := v_left - v_n;
    exit when v_left = 0;
  end loop;
  if v_left > 0 then perform economy.fail('no_goods'); end if;
end $$;
-- Use up the materials of a job as far as its work is done: of the reserve of a slot, the share of the work, in whole steps of
-- the good (pieces); all of it when the job is done. Only what the target adds is taken, from the batches in a fixed order.
create function economy.use_up(p_project bigint, p_seq int) returns void language plpgsql set search_path = '' as $$
declare j economy.project_jobs; s record; a record; v_delta bigint; v_n bigint;
begin
  select * into j from economy.project_jobs where project_id = p_project and seq = p_seq;
  for s in select al.slot, al.resource, sum(al.reserved)::bigint res, sum(al.consumed)::bigint con, r.step from economy.allocations al join economy.resources r on r.id = al.resource
    where al.project_id = p_project and al.seq = p_seq group by al.slot, al.resource, r.step
  loop
    v_delta := case when j.done >= j.work then s.res else floor(s.res::numeric * j.done / j.work / s.step)::bigint * s.step end - s.con;
    for a in select al.id, al.batch_id, al.reserved - al.consumed - al.released av from economy.allocations al
      where al.project_id = p_project and al.seq = p_seq and al.slot = s.slot and al.resource = s.resource and al.reserved > al.consumed + al.released order by al.id for update
    loop
      exit when v_delta <= 0;
      v_n := least(v_delta, a.av);
      update economy.allocations set consumed = consumed + v_n where id = a.id;
      update economy.batches set qty = qty - v_n, reserved = reserved - v_n where id = a.batch_id;
      v_delta := v_delta - v_n;
    end loop;
  end loop;
  delete from economy.batches x where x.qty = 0 and x.id in (select al.batch_id from economy.allocations al where al.project_id = p_project and al.seq = p_seq);
end $$;
-- What is reserved and not used yet becomes available again; what was used is gone.
create function economy.release(p_project bigint) returns void language plpgsql set search_path = '' as $$
declare a record;
begin
  for a in select al.id, al.batch_id, al.reserved - al.consumed - al.released left_ from economy.allocations al
    where al.project_id = p_project and al.reserved > al.consumed + al.released order by al.id for update
  loop
    update economy.allocations set released = released + a.left_ where id = a.id;
    update economy.batches set reserved = reserved - a.left_ where id = a.batch_id;
  end loop;
end $$;

-- ---------- the work ----------
-- Work a project out from last_at up to p_until, by whole seconds (the rest of a second waits for the next call), so the
-- result does not depend on how often it is called. One job at a time, in order. A unit works while it stands on the hex,
-- is not resting, has the skill of the job and, where the job needs one, a tool that is not broken; the first max_workers
-- of them by the time they were put on it. A second of a unit: rate × 100 micro-work, rate = (5000 + 100 × skill) × health
-- / 10000 (skill 50, full health: 10000, one base second a second); stamina −5 bp a minute, at 2000 the unit rests until
-- 8000 (+20 bp a minute, as everyone on the project who does not work, up to 10000); a tool wears 2 bp a minute.
-- The time is cut where something changes: a job is done, a unit goes to rest or comes back, a tool breaks.
create function economy.advance(p_project bigint, p_until timestamptz) returns void language plpgsql set search_path = '' as $$
declare
  p economy.projects; j economy.project_jobs; v_secs bigint; k bigint; v_t timestamptz; v_sum bigint; v_got bigint; v_spare bigint;
  v_aids bigint[]; v_uids bigint[]; v_rates bigint[]; v_skills int[]; v_tools bigint[]; v_credit bigint[]; v_rems bigint[]; v_order int[];
  v_rest bigint; v_why text; v_x bigint; i int;
begin
  select * into p from economy.projects where id = p_project for update;
  if p.status not in ('running', 'paused') or p.why = 'done' then return; end if;
  v_secs := floor(extract(epoch from p_until - p.last_at))::bigint;
  if v_secs <= 0 then return; end if;
  v_t := p.last_at;
  loop
    select * into j from economy.project_jobs x where x.project_id = p.id and x.done < x.work order by x.seq limit 1;
    if not found then v_why := 'done'; exit; end if;
    select array_agg(w.aid order by w.o), array_agg(w.uid order by w.o), array_agg(w.rate order by w.o), array_agg(w.skill order by w.o), array_agg(w.tool order by w.o)
      into v_aids, v_uids, v_rates, v_skills, v_tools
      from (select c.*, row_number() over (order by c.at, c.uid) o from (
        select a.id aid, a.at, u.id uid, coalesce((u.skills->>j.job)::int, 0) skill, (5000 + coalesce((u.skills->>j.job)::int, 0) * 100)::bigint * u.health / 10000 rate,
          (select ti.id from economy.tool_items ti where ti.unit_id = u.id and ti.wear > 0 order by ti.id limit 1) tool
          from economy.assignments a join economy.units u on u.id = a.unit_id
         where a.project_id = p.id and a.released_at is null and not u.resting and u.health > 0 and coalesce((u.skills->>j.job)::int, 0) >= j.min_skill
           and exists (select 1 from public.pawns pw where pw.character_id = u.character_id and pw.x = p.x and pw.y = p.y and not private.pawn_walks(pw))) c
        where j.tools = 0 or c.tool is not null) w
     where w.o <= j.max_workers;
    select min((480000 - u.energy + 19) / 20) into v_rest from economy.assignments a join economy.units u on u.id = a.unit_id
     where a.project_id = p.id and a.released_at is null and u.resting;
    if v_aids is null then -- nobody works: those who rest rest, the others get their breath back
      v_why := case when not exists (select 1 from economy.assignments a where a.project_id = p.id and a.released_at is null) then coalesce(nullif(p.why, 'done'), 'nobody')
        when v_rest is not null then 'rest'
        when exists (select 1 from economy.assignments a join economy.units u on u.id = a.unit_id where a.project_id = p.id and a.released_at is null
          and not exists (select 1 from public.pawns pw where pw.character_id = u.character_id and pw.x = p.x and pw.y = p.y)) then 'away'
        when exists (select 1 from economy.assignments a join economy.units u on u.id = a.unit_id where a.project_id = p.id and a.released_at is null
          and coalesce((u.skills->>j.job)::int, 0) >= j.min_skill) then 'no_tool' else 'skill' end;
    else v_why := null;
    end if;
    exit when v_secs <= 0; -- the state now is known
    if v_aids is null then
      k := least(v_secs, coalesce(v_rest, v_secs));
      update economy.units u set energy = least(600000, u.energy + 20 * k), resting = u.resting and u.energy + 20 * k < 480000
        from economy.assignments a where a.unit_id = u.id and a.project_id = p.id and a.released_at is null;
    else
      v_sum := 0; foreach v_x in array v_rates loop v_sum := v_sum + v_x * 100; end loop;
      k := least(v_secs, (j.work - j.done + v_sum - 1) / v_sum);
      k := least(k, (select min((u.energy - 120000 + 4) / 5) from economy.units u where u.id = any (v_uids)));
      if j.tools > 0 then k := least(k, (select min((t.wear + 1) / 2) from economy.tool_items t where t.id = any (v_tools))); end if;
      if v_rest is not null then k := least(k, v_rest); end if;
      -- the work of these k seconds; what goes past the end of the job is shared by the largest remainder (ties: unit id)
      v_got := least(j.work - j.done, v_sum * k);
      v_credit := array[]::bigint[]; v_rems := array[]::bigint[];
      for i in 1..array_length(v_aids, 1) loop
        v_credit := v_credit || floor(v_rates[i] * 100::numeric * v_got / v_sum)::bigint;
        v_rems := v_rems || ((v_rates[i] * 100::numeric * v_got) % v_sum)::bigint;
      end loop;
      v_spare := v_got; foreach v_x in array v_credit loop v_spare := v_spare - v_x; end loop;
      if v_spare > 0 then
        select array_agg(g order by v_rems[g] desc, v_uids[g]) into v_order from generate_series(1, array_length(v_aids, 1)) g;
        for i in 1..v_spare loop v_credit[v_order[i]] := v_credit[v_order[i]] + 1; end loop;
      end if;
      update economy.project_jobs x set done = x.done + v_got,
        skill_work = x.skill_work + (select coalesce(sum(v_credit[g]::numeric * v_skills[g]), 0) from generate_series(1, array_length(v_aids, 1)) g)
       where x.project_id = p.id and x.seq = j.seq;
      for i in 1..array_length(v_aids, 1) loop update economy.assignments set work = work + v_credit[i] where id = v_aids[i]; end loop;
      update economy.units u set energy = u.energy - 5 * k, resting = u.energy - 5 * k <= 120000 where u.id = any (v_uids);
      if j.tools > 0 then update economy.tool_items t set wear = greatest(0, t.wear - 2 * k) where t.id = any (v_tools); end if;
      update economy.units u set energy = least(600000, u.energy + 20 * k), resting = u.resting and u.energy + 20 * k < 480000
        from economy.assignments a where a.unit_id = u.id and a.project_id = p.id and a.released_at is null and u.id <> all (v_uids);
      perform economy.use_up(p.id, j.seq);
      if p.kind <> 'new' then -- a running upgrade or repair keeps the old building from wearing
        perform economy.wear(p.settlement_id, economy.day_at(v_t), p.x, p.y);
        update economy.places q set condition_day = greatest(q.condition_day, economy.day_at(v_t + make_interval(secs => k))) where q.x = p.x and q.y = p.y and q.built;
      end if;
    end if;
    v_t := v_t + make_interval(secs => k);
    v_secs := v_secs - k;
  end loop;
  if v_why = 'done' and not exists (select 1 from economy.events e where e.kind = 'done' and e.ref = p.id) then
    insert into economy.events(settlement_id, due_at, kind, reason, ref) values (p.settlement_id, v_t, 'done', 'build', p.id);
  end if;
  update economy.projects set last_at = v_t, why = v_why, status = case when v_why is null or v_why = 'done' then 'running' else 'paused' end where id = p.id;
end $$;

-- ---------- the end of a project ----------
-- Quality (specification 4.3): a job — 60 % materials (the quality of the batches used, by quantity, slot by slot; none:
-- 5000), 30 % skill of who did the work (by the work each did, skill × 100), 10 % tools (5000 until tools have a quality of
-- their own); a project — by the work of its jobs. An upgrade mixes the old quality and the new by the work of both.
create function economy.project_quality(p_project bigint) returns int language sql stable set search_path = '' as $$
  with m as (select a.seq, a.slot, sum(a.consumed * a.quality)::numeric / nullif(sum(a.consumed), 0) q from economy.allocations a where a.project_id = p_project group by a.seq, a.slot),
  jq as (select j.seq, j.work, round(0.6 * coalesce((select avg(m.q) from m where m.seq = j.seq and m.q is not null), 5000)
      + 0.3 * coalesce(j.skill_work * 100 / nullif(j.done, 0), 5000) + 0.1 * 5000) q from economy.project_jobs j where j.project_id = p_project)
  select least(10000, greatest(0, round(sum(jq.q * jq.work) / sum(jq.work))))::int from jq;
$$;
-- What a stage was made of, for repairs: [{ job, work (base seconds), use: { good: thousandths } }].
create function economy.stage_of(p_project bigint) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('type', p.target_type, 'at', p.last_at, 'jobs', (select coalesce(jsonb_agg(jsonb_build_object('job', j.job, 'work', j.work / 1000000,
      'use', (select coalesce(jsonb_object_agg(r.code, u.q), '{}') from (select a.resource, sum(a.consumed) q from economy.allocations a where a.project_id = p.id and a.seq = j.seq group by a.resource) u
        join economy.resources r on r.id = u.resource)) order by j.seq), '[]') from economy.project_jobs j where j.project_id = p.id))
  from economy.projects p where p.id = p_project;
$$;
-- The work is done: the building appears, or takes the next stage, or gets its condition back — once. Returns the type that
-- now counts one more and the one that counts one less (economy.sync keeps the numbers of buildings).
create function economy.finish(p_project bigint) returns text[] language plpgsql set search_path = '' as $$
declare p economy.projects; b economy.building_types; v_q int; v_w bigint; v_day bigint;
begin
  select * into p from economy.projects where id = p_project for update;
  if p.status not in ('running', 'paused') or exists (select 1 from economy.project_jobs j where j.project_id = p.id and j.done < j.work) then return null; end if;
  perform economy.use_up(p.id, j.seq) from economy.project_jobs j where j.project_id = p.id; -- all of it: done
  if exists (select 1 from economy.allocations a where a.project_id = p.id and a.consumed + a.released < a.reserved) then raise exception 'economy: materials of project % are not used up', p.id; end if;
  select * into b from economy.building_types where code = p.target_type;
  v_day := economy.day_at(p.last_at);
  v_q := economy.project_quality(p.id);
  select sum(j.work) / 1000000 into v_w from economy.project_jobs j where j.project_id = p.id;
  if p.kind = 'new' then
    update economy.places q set built = true, project_id = null, quality = v_q, baseline = false, condition = 10000, condition_day = v_day, work_total = v_w,
      history = jsonb_build_array(economy.stage_of(p.id)) where q.project_id = p.id;
  elsif p.kind = 'upgrade' then
    perform economy.wear(p.settlement_id, v_day, p.x, p.y);
    update economy.places q set type = p.target_type, project_id = null, quality = round((q.quality::numeric * q.work_total + v_q::numeric * v_w) / nullif(q.work_total + v_w, 0))::int,
      baseline = false, condition = 10000, condition_day = v_day, work_total = q.work_total + v_w, history = q.history || economy.stage_of(p.id) where q.project_id = p.id;
  else
    perform economy.wear(p.settlement_id, v_day, p.x, p.y);
    update economy.places q set condition = least(10000, q.condition + p.deficit), project_id = null where q.project_id = p.id;
  end if;
  if p.kind <> 'repair' then perform economy.room_set(p.settlement_id, p.x, p.y, b); end if;
  perform economy.free(p.id, p.last_at);
  update economy.projects set status = 'completed', completed_at = p.last_at, why = null, quality = case when p.kind = 'repair' then null else v_q end where id = p.id;
  if p.kind <> 'repair' then
    insert into public.cell_events(x, y, at, kind, character_id, settlement_id, building) select p.x, p.y, p.last_at, 'built', coalesce(p.lord_id, s.character_id), p.settlement_id, p.target_type
      from public.settlements s where s.id = p.settlement_id;
  end if;
  return array[case when p.kind <> 'repair' then p.target_type end, case when p.kind = 'upgrade' then p.source_type end];
end $$;
-- Cancelled: what was used is gone, the rest of the reserve is available again; a new building's hex is free again, an old
-- building stays as it was (its condition too: what it lost is lost).
create function economy.cancel(p_project bigint) returns void language plpgsql set search_path = '' as $$
declare p economy.projects;
begin
  select * into p from economy.projects where id = p_project for update;
  if p.status not in ('running', 'paused') or p.why = 'done' then perform economy.fail('gone'); end if;
  perform economy.release(p.id);
  if p.kind = 'new' then delete from economy.places where project_id = p.id and not built;
  else perform economy.wear(p.settlement_id, economy.day_at(now()), p.x, p.y); update economy.places set project_id = null where project_id = p.id; end if;
  perform economy.free(p.id, now());
  update economy.projects set status = 'cancelled', cancelled_at = now(), why = null where id = p.id;
end $$;

-- ---------- what may be begun here ----------
-- A lord works on one thing at a time: a project, or a construction begun before this file.
create or replace function private.pawn_works(p_character bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from economy.sites x where x.lord_id = p_character and x.ends_at > now())
    or exists (select 1 from economy.assignments a join economy.units u on u.id = a.unit_id where u.character_id = p_character and a.released_at is null);
$$;
-- The lord at work stays on the hex. A work that has come to its end by time frees him when it is worked out: the trigger
-- works out the settlement first, unless another request holds it (then the lord is still busy for this request).
create or replace function private.pawn_stays() returns trigger language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  for v in select p.settlement_id from economy.assignments a join economy.units u on u.id = a.unit_id join economy.projects p on p.id = a.project_id
    where u.character_id = new.character_id and a.released_at is null
  loop
    perform 1 from economy.towns t where t.settlement_id = v for update skip locked;
    if found then perform economy.sync(v); end if;
  end loop;
  if private.pawn_works(new.character_id) then perform private.pawn_fail('busy'); end if;
  return new;
end $$;
revoke all on function private.pawn_works(bigint), private.pawn_stays() from public, anon, authenticated;

-- Land of the domain a project needs (specification 3.1.6): finished buildings take all of theirs, a new one under
-- construction all of its, an upgrade only what it adds of the same land (all of it for another land); repairs take none.
create function economy.land_short(p_id bigint, b economy.building_types, p_source text) returns boolean language sql stable set search_path = '' as $$
  select b.land is not null and coalesce((t.land->>b.land)::bigint, 0) < (
      (select coalesce(sum(x.cells), 0) from economy.places q join economy.building_types x on x.code = q.type where q.settlement_id = p_id and q.built and x.land = b.land)
    + (select coalesce(sum(case when p.kind = 'new' then x.cells when y.land is distinct from x.land then x.cells else greatest(0, x.cells - y.cells) end), 0)
         from economy.projects p join economy.building_types x on x.code = p.target_type left join economy.building_types y on y.code = p.source_type
        where p.settlement_id = p_id and p.status in ('running', 'paused') and p.kind <> 'repair' and x.land = b.land)
    + (select coalesce(sum(x.cells), 0) from economy.sites s join economy.building_types x on x.code = s.type where s.settlement_id = p_id and s.was is null and x.land = b.land)
    + case when p_source is null then b.cells else (select case when y.land is distinct from b.land then b.cells else greatest(0, b.cells - y.cells) end from economy.building_types y where y.code = p_source) end)
    from economy.towns t where t.settlement_id = p_id;
$$;
-- The recipe with the material of every slot: the one chosen in p_picks ({ "seq:slot": good }), or the only one there is; an
-- optional slot only when chosen. null: a required slot has more than one material and none was chosen.
create function economy.picked(p_recipe jsonb, p_picks jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare j jsonb; s jsonb; v_jobs jsonb := '[]'; v_slots jsonb; v_pick text;
begin
  for j in select value from jsonb_array_elements(p_recipe) loop
    v_slots := '[]';
    for s in select value from jsonb_array_elements(j->'slots') loop
      v_pick := coalesce(p_picks, '{}')->>((j->>'seq') || ':' || (s->>'slot'));
      if v_pick is null and (s->>'required')::boolean then
        if (select count(*) from jsonb_object_keys(s->'alts')) > 1 then return null; end if;
        select k into v_pick from jsonb_object_keys(s->'alts') k;
      end if;
      if v_pick is not null then
        if not s->'alts' ? v_pick then return null; end if;
        v_slots := v_slots || jsonb_build_object('slot', s->>'slot', 'good', v_pick, 'qty', (s->'alts'->>v_pick)::bigint);
      end if;
    end loop;
    v_jobs := v_jobs || (j || jsonb_build_object('use', v_slots));
  end loop;
  return v_jobs;
end $$;
-- Why this cannot be begun on this hex by this lord now, or null (specification 3.1; codes: js/economystrings.js).
-- p_recipe: the picked recipe (economy.picked) of a new building, an upgrade or a repair.
create function economy.obstacle(p_id bigint, g economy.plots, b economy.building_types, p_kind text, p_lord bigint, p_recipe jsonb) returns text language plpgsql stable set search_path = '' as $$
declare q economy.places; v_level int; u economy.units; v_pawn public.pawns; v_tools boolean;
begin
  if exists (select 1 from economy.projects p where p.x = g.x and p.y = g.y and p.status in ('running', 'paused'))
    or exists (select 1 from economy.places x where x.x = g.x and x.y = g.y and (x.site_id is not null or not x.built)) then return 'active'; end if;
  select * into q from economy.places x where x.x = g.x and x.y = g.y;
  if p_kind = 'repair' then
    if q.x is null or not b.repairable or q.condition >= 10000 or q.type <> b.code then return 'no_repair'; end if;
  elsif q.x is null then
    if b.base is not null then return 'wrong_base'; end if;
    if not economy.suits(g, b) then return 'bad_hex'; end if;
    if economy.crowded(g, b) then return 'too_close'; end if;
  elsif b.base is null then return 'taken';
  elsif b.base <> q.type then return 'wrong_base';
  end if;
  select s.level into v_level from public.settlements s where s.id = p_id;
  if v_level < b.min_level then return 'domain_level'; end if;
  if p_kind <> 'repair' and economy.land_short(p_id, b, case when q.x is null then null else q.type end) then return 'no_land'; end if;
  if p_recipe is null then return 'choose'; end if;
  if jsonb_array_length(p_recipe) = 0 then return 'bad_recipe'; end if;
  select * into v_pawn from public.pawns pw where pw.character_id = p_lord;
  if v_pawn.x is distinct from g.x or v_pawn.y is distinct from g.y or private.pawn_walks(v_pawn) then return 'not_here'; end if;
  if private.pawn_works(p_lord) then return 'busy'; end if;
  select * into u from economy.units where character_id = p_lord;
  if exists (select 1 from jsonb_array_elements(p_recipe) j where coalesce((coalesce(u.skills, '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50}')->>(j->>'job'))::int, 0) < (j->>'min_skill')::int) then return 'skill'; end if;
  if exists (select 1 from jsonb_array_elements(p_recipe) j where (j->>'tools')::int > 0) and not exists (select 1 from economy.tool_items t where t.unit_id = u.id and t.wear > 0)
    and coalesce((select k.qty from economy.stocks k where k.settlement_id = p_id and k.resource = 9), 0) < 1000 then return 'no_tools'; end if;
  if exists (select 1 from (select (s->>'good') good, sum((s->>'qty')::bigint) qty from jsonb_array_elements(p_recipe) j, jsonb_array_elements(j->'use') s group by 1) n
    join economy.resources r on r.code = n.good left join economy.stocks k on k.settlement_id = p_id and k.resource = r.id where coalesce(k.qty, 0) < n.qty) then return 'no_goods'; end if;
  return null;
end $$;

-- Repair (specification 4.4): the recipes of all the stages the building went through, by kind of work in the order of their
-- first appearance; D = what the condition lacks. Every good: ceil(all of it × D) in its steps, shared among the kinds of
-- work by the largest remainder (ties: the order); the work of a kind: ceil(its work × D) base seconds, at least 1; the
-- whole at least 60 seconds (the rest goes to the last one).
create function economy.repair_recipe(q economy.places) returns jsonb language plpgsql stable set search_path = '' as $$
declare v_d bigint := 10000 - q.condition; v jsonb;
begin
  with st as (select so * 1000 + jo o, jv->>'job' job, (jv->>'work')::bigint work, coalesce(jv->'use', '{}') use
      from jsonb_array_elements(q.history) with ordinality s(h, so), jsonb_array_elements(s.h->'jobs') with ordinality j(jv, jo)),
    grp as (select job, min(o) first, ceil(sum(work)::numeric * v_d / 10000)::bigint work from st group by job),
    ord as (select g.*, row_number() over (order by g.first) seq, count(*) over () n from grp g),
    mat as (select st.job, u.key good, sum(u.value::bigint) qty from st, jsonb_each_text(st.use) u group by st.job, u.key),
    tot as (select m.good, sum(m.qty) total, r.step, ceil(sum(m.qty)::numeric * v_d / 10000 / r.step)::bigint steps from mat m join economy.resources r on r.code = m.good group by m.good, r.step),
    share as (select m.job, m.good, t.step, floor(m.qty::numeric * t.steps / t.total)::bigint base, (m.qty::numeric * t.steps) % t.total rem, t.steps, o.first
      from mat m join tot t using (good) join ord o using (job) where t.total > 0),
    dealt as (select s.*, row_number() over (partition by s.good order by s.rem desc, s.first) rn, s.steps - sum(s.base) over (partition by s.good) spare from share s),
    fin as (select d.job, d.good, (d.base + case when d.rn <= d.spare then 1 else 0 end) * d.step qty from dealt d),
    tot_work as (select sum(greatest(1, work)) w from ord)
  select coalesce(jsonb_agg(jsonb_build_object('seq', o.seq, 'job', o.job,
      'work', greatest(1, o.work) + case when o.seq = o.n then greatest(0, 60 - (select w from tot_work)) else 0 end,
      'min_skill', 0, 'max_workers', 4, 'tools', case o.job when 'surveying' then 0 else 1 end,
      'slots', (select coalesce(jsonb_agg(jsonb_build_object('slot', f.good, 'required', true, 'alts', jsonb_build_object(f.good, f.qty)) order by f.good), '[]') from fin f where f.job = o.job and f.qty > 0))
      order by o.seq), '[]') into v from ord o;
  return v;
end $$;

-- What a lord would begin here now: kind, the picked recipe, the reason it cannot be begun, time, what is missing.
create function economy.quote(p_id bigint, p_x int, p_y int, b economy.building_types, p_kind text, p_lord bigint, p_picks jsonb default null) returns jsonb language plpgsql stable set search_path = '' as $$
declare g economy.plots; q economy.places; v_recipe jsonb; v_why text; u economy.units;
begin
  select * into g from economy.plots where x = p_x and y = p_y and settlement_id = p_id;
  select * into q from economy.places where x = p_x and y = p_y;
  v_recipe := economy.picked(case when p_kind = 'repair' then economy.repair_recipe(q) else economy.recipe(b.jobs) end, p_picks);
  v_why := economy.obstacle(p_id, g, b, p_kind, p_lord, v_recipe);
  select * into u from economy.units where character_id = p_lord;
  return jsonb_build_object('type', b.code, 'kind', p_kind, 'version', b.version, 'why', v_why, 'deficit', case when p_kind = 'repair' then 10000 - q.condition end,
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('job', j->>'job', 'work', (j->>'work')::bigint, 'min_skill', (j->>'min_skill')::int, 'tools', (j->>'tools')::int,
        'use', (select coalesce(jsonb_object_agg(s->>'good', (s->>'qty')::bigint), '{}') from jsonb_array_elements(j->'use') s)) order by (j->>'seq')::int) from jsonb_array_elements(v_recipe) j), '[]'),
    'alts', case when v_recipe is null then (case when p_kind = 'repair' then economy.repair_recipe(q) else economy.recipe(b.jobs) end) end,
    'skill', coalesce(u.skills, '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50}'),
    'need', (select coalesce(jsonb_object_agg(n.good, jsonb_build_array(n.qty, coalesce(k.qty, 0))), '{}')
      from (select (s->>'good') good, sum((s->>'qty')::bigint) qty from jsonb_array_elements(coalesce(v_recipe, '[]')) j, jsonb_array_elements(j->'use') s group by 1) n
      join economy.resources r on r.code = n.good left join economy.stocks k on k.settlement_id = p_id and k.resource = r.id));
end $$;

-- Begin a project (specification 3.3): everything or nothing — the materials of all the jobs reserved, the hex taken, the
-- lord put on it with a tool (taken from the stock if he has none that works). Returns the id.
create function economy.begin(p_id bigint, p_lord bigint, p_x int, p_y int, b economy.building_types, p_kind text, p_picks jsonb) returns bigint language plpgsql set search_path = '' as $$
declare g economy.plots; q economy.places; v_recipe jsonb; v_why text; v_pid bigint; j jsonb; s jsonb; u economy.units;
begin
  select * into g from economy.plots where x = p_x and y = p_y and settlement_id = p_id;
  select * into q from economy.places where x = p_x and y = p_y for update;
  v_recipe := economy.picked(case when p_kind = 'repair' then economy.repair_recipe(q) else economy.recipe(b.jobs) end, p_picks);
  v_why := economy.obstacle(p_id, g, b, p_kind, p_lord, v_recipe);
  if v_why is not null then perform economy.fail(v_why); end if;
  insert into economy.projects(settlement_id, x, y, kind, status, source_type, target_type, version, recipe, deficit, lord_id)
    values (p_id, p_x, p_y, p_kind, 'running', q.type, b.code, b.version, v_recipe, case when p_kind = 'repair' then 10000 - q.condition end, p_lord) returning id into v_pid;
  for j in select value from jsonb_array_elements(v_recipe) loop
    insert into economy.project_jobs(project_id, seq, job, min_skill, max_workers, tools, work)
      values (v_pid, (j->>'seq')::int, j->>'job', (j->>'min_skill')::int, (j->>'max_workers')::int, (j->>'tools')::int, (j->>'work')::bigint * 1000000);
    for s in select value from jsonb_array_elements(j->'use') loop
      perform economy.reserve(p_id, v_pid, (j->>'seq')::int, s->>'slot', (select r.id from economy.resources r where r.code = s->>'good'), (s->>'qty')::bigint);
    end loop;
  end loop;
  u := economy.unit_of(p_lord);
  if exists (select 1 from jsonb_array_elements(v_recipe) x where (x->>'tools')::int > 0) and not exists (select 1 from economy.tool_items t where t.unit_id = u.id and t.wear > 0) then
    perform economy.take(p_id, 9::smallint, 1000);
    insert into economy.tool_items(unit_id) values (u.id);
  end if;
  insert into economy.assignments(project_id, unit_id) values (v_pid, u.id);
  if q.x is null then insert into economy.places(x, y, settlement_id, type, built, project_id, condition_day) values (p_x, p_y, p_id, b.code, false, v_pid, economy.day_at(now()));
  else update economy.places set project_id = v_pid where x = p_x and y = p_y; end if;
  insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (p_x, p_y, 'build', p_lord, p_id, b.code);
  return v_pid;
end $$;
-- Put the lord back on a paused project (specification 3.5: resuming is putting able units on it again).
create function economy.resume(p_project bigint, p_lord bigint) returns void language plpgsql set search_path = '' as $$
declare p economy.projects; j economy.project_jobs; u economy.units; v_pawn public.pawns;
begin
  select * into p from economy.projects where id = p_project for update;
  if p.status not in ('running', 'paused') or p.why = 'done' then perform economy.fail('gone'); end if;
  select * into v_pawn from public.pawns pw where pw.character_id = p_lord for update;
  if v_pawn.x is distinct from p.x or v_pawn.y is distinct from p.y or private.pawn_walks(v_pawn) then perform economy.fail('not_here'); end if;
  u := economy.unit_of(p_lord);
  if exists (select 1 from economy.assignments a where a.project_id = p.id and a.unit_id = u.id and a.released_at is null) then perform economy.fail('gone'); end if;
  if private.pawn_works(p_lord) then perform economy.fail('busy'); end if;
  select * into j from economy.project_jobs x where x.project_id = p.id and x.done < x.work order by x.seq limit 1;
  if coalesce((u.skills->>j.job)::int, 0) < j.min_skill then perform economy.fail('skill'); end if;
  if exists (select 1 from economy.project_jobs x where x.project_id = p.id and x.done < x.work and x.tools > 0) and not exists (select 1 from economy.tool_items t where t.unit_id = u.id and t.wear > 0) then
    if coalesce((select k.qty from economy.stocks k where k.settlement_id = p.settlement_id and k.resource = 9), 0) < 1000 then perform economy.fail('no_tools'); end if;
    perform economy.take(p.settlement_id, 9::smallint, 1000);
    insert into economy.tool_items(unit_id) values (u.id);
  end if;
  insert into economy.assignments(project_id, unit_id) values (p.id, u.id);
  update economy.projects set status = 'running', why = null, last_at = greatest(last_at, now() - interval '1 second') where id = p.id;
end $$;
-- A unit on a project whose tool broke takes another one from the stock (by hand: nothing is bought by itself).
create function economy.equip(p_project bigint, p_lord bigint) returns void language plpgsql set search_path = '' as $$
declare p economy.projects; u economy.units;
begin
  select * into p from economy.projects where id = p_project for update;
  select * into u from economy.units where character_id = p_lord;
  if p.status not in ('running', 'paused') or not exists (select 1 from economy.assignments a where a.project_id = p.id and a.unit_id = u.id and a.released_at is null) then perform economy.fail('gone'); end if;
  if exists (select 1 from economy.tool_items t where t.unit_id = u.id and t.wear > 0) then return; end if;
  if coalesce((select k.qty from economy.stocks k where k.settlement_id = p.settlement_id and k.resource = 9), 0) < 1000 then perform economy.fail('no_tools'); end if;
  perform economy.take(p.settlement_id, 9::smallint, 1000);
  insert into economy.tool_items(unit_id) values (u.id);
end $$;
-- A pause by hand: the units go free, the hex and the materials stay with the project.
create function economy.pause(p_project bigint) returns void language plpgsql set search_path = '' as $$
begin
  perform economy.free(p_project, now());
  update economy.projects set status = 'paused', why = 'manual' where id = p_project and status in ('running', 'paused') and why is distinct from 'done';
  if not found then perform economy.fail('gone'); end if;
end $$;

-- ---------- what the old saves were made of ----------
-- A stage of the catalogue as a building's history (fallback: rebuilt from the catalogue, not recorded as it was built).
create function economy.chain_stage(p_type text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('type', b.code, 'fallback', true, 'jobs', (select coalesce(jsonb_agg(jsonb_build_object('job', j->>'job', 'work', (j->>'work')::bigint,
      'use', (select coalesce(jsonb_object_agg(s->>'slot', (select v.value from jsonb_each(s->'alts') v limit 1)), '{}') from jsonb_array_elements(j->'slots') s where (s->>'required')::boolean))
      order by (j->>'seq')::int), '[]') from jsonb_array_elements(economy.recipe(b.jobs)) j))
  from economy.building_types b where b.code = p_type;
$$;
-- All the stages of a type from the first one.
create function economy.chain(p_type text) returns jsonb language sql stable set search_path = '' as $$
  with recursive c(code, base, n) as (select b.code, b.base, 0 from economy.building_types b where b.code = p_type
    union all select b.code, b.base, c.n + 1 from c join economy.building_types b on b.code = c.base where c.n < 50)
  select coalesce(jsonb_agg(economy.chain_stage(c.code) order by c.n desc), '[]') from c;
$$;
-- As in `construction`, and: projects are worked out first (economy.advance) and a finished one takes effect at its hour
-- (event `done`); goods used or come by the days go out of and into the batches; buildings wear by the days.
create or replace function economy.sync(p_id bigint) returns boolean language plpgsql set search_path = '' as $$
declare
  t economy.towns; e economy.events; o economy.orders; b economy.building_types; v_types economy.building_types[]; v_goal bigint := economy.day_at(now());
  q bigint[]; v_spoil int[]; v_count int[]; v_crew int[]; v_made bigint[]; v_used bigint[]; n int; i int;
  v_site economy.sites; -- a construction that is over
  v_wages bigint := 0; v_tax bigint := 0; v_food bigint := 0; v_upkeep bigint := 0; -- of the current month
  v_left bigint; v_labour bigint; v_wu bigint; v_total bigint; v_out bigint; v_bonus bigint; v_house bigint; v_keep bigint;
  v_paid bigint; v_levy bigint; v_need bigint; v_eaten bigint; v_bite bigint; v_pay bigint; v_mood bigint; v_ratio bigint; v_grow bigint; v_new bigint;
  v_eday bigint; v_flow record; q0 bigint[]; v_pr bigint; v_px int; v_py int; v_done text[];
begin
  select * into t from economy.towns where settlement_id = p_id for update;
  if not found then return false; end if;
  for v_pr in select p.id from economy.projects p where p.settlement_id = p_id and p.status in ('running', 'paused') order by p.id loop
    perform economy.advance(v_pr, now()); -- the work up to now; a finished one leaves an event `done` at its hour
  end loop;
  if t.day >= v_goal and not exists (select 1 from economy.events v where v.settlement_id = p_id and v.due_at <= now()) then return true; end if;

  select array_agg(bt order by bt.sort) into v_types from economy.building_types bt;
  n := array_length(v_types, 1);
  select array_agg(coalesce(k.qty, 0) order by r.id), array_agg(r.spoil order by r.id) into q, v_spoil
    from economy.resources r left join economy.stocks k on k.resource = r.id and k.settlement_id = p_id;
  q0 := q;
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
        select x.x, x.y into v_px, v_py from economy.places x where x.site_id = v_site.id;
        update economy.places q set type = v_site.type, site_id = null, built = true, condition = 10000, condition_day = economy.day_at(e.due_at),
          work_total = q.work_total + bt.labour * 60, history = q.history || economy.chain_stage(v_site.type)
          from economy.building_types bt where q.site_id = v_site.id and bt.code = v_site.type;
        perform economy.room_set(p_id, v_px, v_py, bt) from economy.building_types bt where bt.code = v_site.type and v_px is not null;
        delete from economy.sites x where x.id = v_site.id;
      end if;
    elsif e.kind = 'done' then -- a project is done (economy.advance): once, at its hour
      v_done := economy.finish(e.ref);
      if v_done[1] is not null then
        select bt.sort into i from economy.building_types bt where bt.code = v_done[1];
        v_count[i] := v_count[i] + 1; v_crew[i] := v_crew[i] + v_types[i].workers;
      end if;
      if v_done[2] is not null then
        select bt.sort into i from economy.building_types bt where bt.code = v_done[2];
        v_count[i] := greatest(0, v_count[i] - 1); v_crew[i] := least(v_crew[i], v_count[i] * v_types[i].workers);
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
  -- goods: what the days used goes out of the batches, what came comes into the storages (or the service reserve: owed goods
  -- are not lost). economy.stocks follows the batches.
  for i in 1..array_length(q, 1) loop
    if q[i] < q0[i] then perform economy.take(p_id, i::smallint, q0[i] - q[i]);
    elsif q[i] > q0[i] then perform economy.put(p_id, i::smallint, q[i] - q0[i], 'economy', false); end if;
  end loop;
  perform economy.wear(p_id, v_goal);
  insert into economy.works(settlement_id, type, count, crew) select p_id, v_types[g].code, v_count[g], v_crew[g] from generate_series(1, n) g
    where v_count[g] > 0 or exists (select 1 from economy.works w where w.settlement_id = p_id and w.type = v_types[g].code)
    on conflict (settlement_id, type) do update set count = excluded.count, crew = excluded.crew;
  -- a village has housing for 250, a town for 1500 (numbers of the author, 23.12.2026); a settlement does not go down
  select coalesce(sum(w.count * bt.housing), 0) into v_house from economy.works w join economy.building_types bt on bt.code = w.type where w.settlement_id = p_id;
  update public.settlements x set level = case when v_house >= 1500 then 3 else 2 end
    where x.id = p_id and v_house >= 250 and x.level < case when v_house >= 1500 then 3 else 2 end;
  return true;
end $$;
-- ---------- the old saves ----------
-- Stocks: batches of base quality in the service reserve of the domain, then as much as fits into the storages of the
-- finished buildings (the good by id, the storages as economy.put chooses them); the rest stays in the reserve. Nothing is
-- rounded: a part of a piece stays as it was (fraction).
insert into economy.storages(settlement_id, class, intake) select t.settlement_id, 'legacy', false from economy.towns t;
create temp table old_stocks on commit drop as select * from economy.stocks where qty > 0;
update economy.stocks set qty = 0;
insert into economy.batches(settlement_id, storage_id, resource, qty, quality, baseline, source, fraction)
  select o.settlement_id, s.id, o.resource, o.qty, 5000, true, 'migration', o.qty % r.step <> 0
    from old_stocks o join economy.storages s on s.settlement_id = o.settlement_id and s.class = 'legacy' join economy.resources r on r.id = o.resource;
-- Buildings: base quality, full condition from today, their stages rebuilt from the catalogue, a room for those with `store`.
update economy.places q set condition_day = economy.day_at(now()), history = case when q.built then economy.chain(q.type) else '[]' end,
  work_total = case when q.built then (select coalesce(sum((j->>'work')::bigint), 0) from jsonb_array_elements(economy.chain(q.type)) h, jsonb_array_elements(h->'jobs') j) else 0 end;
select economy.room_set(q.settlement_id, q.x, q.y, b) from economy.places q join economy.building_types b on b.code = q.type where q.built;
do $$
declare b record;
begin
  for b in select x.* from economy.batches x join economy.storages s on s.id = x.storage_id where s.class = 'legacy' and not x.fraction order by x.settlement_id, x.resource, x.id loop
    delete from economy.batches where id = b.id;
    perform economy.put(b.settlement_id, b.resource, b.qty, 'migration', false);
  end loop;
  -- the check of the migration: the same goods, the same buildings
  if exists (select 1 from (select settlement_id, resource, sum(qty) q from old_stocks group by 1, 2) o
      full join (select settlement_id, resource, sum(qty - reserved) q from economy.batches group by 1, 2) n using (settlement_id, resource) where coalesce(o.q, 0) <> coalesce(n.q, 0))
    or exists (select 1 from economy.stocks k where k.qty <> coalesce((select sum(x.qty - x.reserved) from economy.batches x where x.settlement_id = k.settlement_id and x.resource = k.resource), 0)) then
    raise exception 'economy: the goods of the migration do not add up';
  end if;
end $$;

-- ---------- a new settlement ----------
-- As in `construction`: the starting grant is in the service reserve of the domain; there is no storage before one is built.
create or replace function public.economy_open(p_settlement bigint, p_land jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_people bigint; v_store bigint;
begin
  if not exists (select 1 from public.settlements s where s.id = p_settlement) then perform economy.fail('gone'); end if;
  v_people := least(100, greatest(20, (coalesce((p_land->>'water')::bigint / 20 * 9000, 0) + coalesce((p_land->>'forest')::bigint / 40 * 8000, 0)
    + coalesce((p_land->>'rough')::bigint / 60 * 5000, 0) + coalesce((p_land->>'arable')::bigint / 40 * 12000, 0))::numeric * 7 / 10000));
  insert into economy.towns(settlement_id, day, land, cash, wealth, persons, purse, builders)
    values (p_settlement, economy.day_at(now()), p_land, 1500000000, 500000000, v_people * 1000, 60000000, 4) on conflict (settlement_id) do nothing;
  if not found then return; end if;
  insert into economy.ledger(settlement_id, reason, delta) values (p_settlement, 'grant', 1500000000);
  insert into economy.stocks(settlement_id, resource, qty) select p_settlement, r.id, 0 from economy.resources r;
  v_store := economy.legacy(p_settlement);
  perform economy.add_batch(p_settlement, v_store, r.id, case r.code when 'bread' then v_people * 15000
      when 'timber' then 400000 when 'stone' then 100000 when 'tools' then 10000 when 'nails' then 100000 when 'screws' then 12000 else 0 end, 5000, true, 'grant')
    from economy.resources r order by r.id;
end $$;
revoke all on function public.economy_open(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.economy_open(bigint, jsonb) to service_role;

-- ---------- the page ----------
-- As in `construction`, and: reserved goods, the storages (capacity, used, on the way, free; the service reserve apart).
create or replace function economy.view(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('open', true, 'mine', p_mine, 'day', t.day, 'persons', t.persons, 'mood', t.mood,
      'housing', (select coalesce(sum(w.count * b.housing), 0) from economy.works w join economy.building_types b on b.code = w.type where w.settlement_id = p_id),
      'works', (select coalesce(jsonb_object_agg(w.type, case when p_mine then jsonb_build_array(w.count, w.crew) else jsonb_build_array(w.count) end), '{}') from economy.works w where w.settlement_id = p_id and w.count > 0))
    || case when not p_mine then '{}'::jsonb else jsonb_build_object(
      'land', t.land, 'cash', t.cash, 'wealth', t.wealth, 'fed', t.fed, 'purse', t.purse, 'tax_bp', t.tax_bp, 'ration_bp', t.ration_bp, 'builders', t.builders, 'last', t.last,
      'next', extract(epoch from w.at0 - now()) + (t.day + 1 - w.day0) * 86400.0 / w.days_per_day,
      'stocks', (select jsonb_object_agg(r.code, s.qty) from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = p_id),
      'reserved', (select coalesce(jsonb_object_agg(r.code, x.q), '{}') from (select b.resource, sum(b.reserved) q from economy.batches b where b.settlement_id = p_id group by 1 having sum(b.reserved) > 0) x
        join economy.resources r on r.id = x.resource),
      'storages', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'x', s.x, 'y', s.y, 'class', s.class, 'capacity', s.capacity,
          'used', (select coalesce(sum(b.qty * r.volume), 0) from economy.batches b join economy.resources r on r.id = b.resource where b.storage_id = s.id),
          'inbound', (select coalesce(sum(i.volume), 0) from economy.inbound i where i.storage_id = s.id),
          'goods', (select coalesce(jsonb_object_agg(r.code, jsonb_build_array(g.q, g.res)), '{}') from (select b.resource, sum(b.qty) q, sum(b.reserved) res from economy.batches b where b.storage_id = s.id group by 1) g
            join economy.resources r on r.id = g.resource)) order by s.class = 'legacy', s.id), '[]')
        from economy.storages s where s.settlement_id = p_id and (s.class <> 'legacy' or exists (select 1 from economy.batches b where b.storage_id = s.id))),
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
-- A project for the page: jobs and their progress, materials reserved and used, who works, the rate of work now.
create function economy.project_view(p economy.projects) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'x', p.x, 'y', p.y, 'kind', p.kind, 'status', p.status, 'why', p.why, 'type', p.target_type, 'was', p.source_type, 'deficit', p.deficit,
    'created_at', p.created_at, 'last_at', p.last_at,
    'jobs', (select jsonb_agg(jsonb_build_object('seq', j.seq, 'job', j.job, 'work', j.work / 1000000, 'done', j.done / 1000000.0, 'tools', j.tools, 'min_skill', j.min_skill) order by j.seq)
      from economy.project_jobs j where j.project_id = p.id),
    'goods', (select coalesce(jsonb_object_agg(r.code, jsonb_build_array(a.res, a.con)), '{}') from (select x.resource, sum(x.reserved) res, sum(x.consumed) con from economy.allocations x where x.project_id = p.id group by 1) a
      join economy.resources r on r.id = a.resource),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('unit', u.id, 'lord', u.character_id, 'work', a.work / 1000000.0, 'energy', u.energy / 60, 'resting', u.resting,
        'tool', (select t.wear / 60 from economy.tool_items t where t.unit_id = u.id and t.wear > 0 order by t.id limit 1)) order by a.at, u.id), '[]')
      from economy.assignments a join economy.units u on u.id = a.unit_id where a.project_id = p.id and a.released_at is null),
    'rate', case when p.status = 'running' and p.why is null then (select coalesce(sum((5000 + coalesce((u.skills->>j.job)::int, 0) * 100)::bigint * u.health / 10000), 0)
      from economy.assignments a join economy.units u on u.id = a.unit_id, lateral (select x.job from economy.project_jobs x where x.project_id = p.id and x.done < x.work order by x.seq limit 1) j
      where a.project_id = p.id and a.released_at is null and not u.resting) else 0 end);
$$;
-- As in `quick_spots`, and: projects, buildings (quality, condition, the project on them) and the lord as a worker.
create or replace function economy.page(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select economy.view(p_id, p_mine) || jsonb_build_object('ground', exists (select 1 from economy.plots g where g.settlement_id = p_id),
      'places', (select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, coalesce(q.site_id, case when not q.built then q.project_id end)) order by q.y, q.x), '[]') from economy.places q where q.settlement_id = p_id),
      'staff', (select coalesce(jsonb_object_agg(w.type, w.crew), '{}') from economy.works w where w.settlement_id = p_id and w.crew > 0),
      'selling', (select coalesce(jsonb_agg(distinct r.code), '[]') from economy.orders o join economy.resources r on r.id = o.resource
                   where o.settlement_id = p_id and o.side = 'sell' and o.status = 'open' and o.open_units > 0 and o.expires_at > now()))
    || case when p_mine then jsonb_build_object(
      -- constructions begun before `construction_system`, as they were: done — minutes of work
      'sites', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'type', x.type, 'was', x.was, 'lord', x.lord_id, 'starts_at', x.starts_at, 'ends_at', x.ends_at, 'left', greatest(0, extract(epoch from x.ends_at - now())),
          'done', round(b.labour * least(1, extract(epoch from now() - x.starts_at) / extract(epoch from x.ends_at - x.starts_at)))) order by x.id), '[]')
        from economy.sites x join economy.building_types b on b.code = x.type where x.settlement_id = p_id),
      'projects', (select coalesce(jsonb_agg(economy.project_view(p) order by p.id), '[]') from economy.projects p where p.settlement_id = p_id and p.status in ('running', 'paused')),
      'buildings', (select coalesce(jsonb_agg(jsonb_build_object('x', q.x, 'y', q.y, 'type', q.type, 'id', q.id, 'quality', q.quality, 'baseline', q.baseline, 'condition', q.condition,
          'project', q.project_id) order by q.y, q.x), '[]') from economy.places q where q.settlement_id = p_id and q.built),
      'worker', (select jsonb_build_object('unit', u.id, 'energy', u.energy / 60, 'resting', u.resting, 'skills', u.skills,
          'tools', (select coalesce(jsonb_agg(t.wear / 60 order by t.id), '[]') from economy.tool_items t where t.unit_id = u.id))
        from public.settlements s join economy.units u on u.character_id = s.character_id where s.id = p_id),
      'spots', economy.spots(p_id)) else '{}' end;
$$;

-- As in `construction`: the types that may stand on this hex (`fits`: geometry — a free hex: the first stages its ground
-- takes; a building: its next stage), and for the lord of the domain `options`: what each would take and why it cannot be
-- begun now (economy.quote), with the repair of the building when it lacks condition; `project`: the work on the hex.
create or replace function public.economy_hex(p_x int, p_y int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; j jsonb; q economy.places; g economy.plots; v_lord bigint; v_fits jsonb; v_opts jsonb := '[]'; b economy.building_types;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select d.settlement_id into v_id from public.domain_cells d where d.x = p_x and d.y = p_y;
  if v_id is null then return null; end if;
  j := public.economy_settlement(v_id) || jsonb_build_object('id', v_id); -- works the settlement out
  select * into g from economy.plots where x = p_x and y = p_y;
  select * into q from economy.places where x = p_x and y = p_y;
  select coalesce(jsonb_agg(t.code order by t.sort), '[]') into v_fits from economy.building_types t
   where g.x is not null and case when q.x is null then t.base is null and economy.suits(g, t) else q.built and q.project_id is null and q.site_id is null and t.base = q.type end;
  j := j || jsonb_build_object('fits', v_fits);
  if not coalesce((j->>'mine')::boolean, false) or g.x is null then return j; end if;
  select s.character_id into v_lord from public.settlements s where s.id = v_id;
  for b in select t.* from economy.building_types t where v_fits ? t.code order by t.sort loop
    v_opts := v_opts || economy.quote(v_id, p_x, p_y, b, case when q.x is null then 'new' else 'upgrade' end, v_lord);
  end loop;
  if q.built and q.condition < 10000 then
    select * into b from economy.building_types t where t.code = q.type;
    if b.repairable then v_opts := v_opts || economy.quote(v_id, p_x, p_y, b, 'repair', v_lord); end if;
  end if;
  return j || jsonb_build_object('options', v_opts, 'project', (select economy.project_view(p) from economy.projects p where p.x = p_x and p.y = p_y and p.status in ('running', 'paused')));
end $$;

-- As in `build_anywhere`, with the recipe as projects see it, the class of storage, condition and repair, and the goods'
-- steps, volumes and storages.
create or replace function public.economy_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('days_per_day', (select days_per_day from economy.world), 'food_price', 400000, 'fee_bp', 300, 'freight', 300, 'purse', 60000000, 'supply_bp', 12500,
    'resources', (select jsonb_agg(jsonb_build_object('code', r.code, 'price', r.price, 'bulk', r.bulk, 'spoil', r.spoil, 'food', r.food, 'step', r.step, 'volume', r.volume,
        'category', r.category, 'classes', r.classes) order by r.id) from economy.resources r),
    'buildings', (select jsonb_agg(jsonb_build_object('code', b.code, 'land', b.land, 'cells', b.cells, 'workers', b.workers, 'housing', b.housing,
        'in', (select coalesce(jsonb_object_agg(r.code, case r.id when b.in1 then b.in1_qty else b.in2_qty end), '{}') from economy.resources r where r.id in (b.in1, b.in2)),
        'out', o.code, 'out_qty', b.out_qty, 'timber', b.timber, 'stone', b.stone, 'labour', b.labour, 'jobs', b.jobs, 'recipe', economy.recipe(b.jobs), 'base', b.base, 'store', b.store,
        'store_class', b.store_class, 'upkeep', b.upkeep, 'apart', b.apart, 'version', b.version, 'wears', b.wears, 'repairable', b.repairable, 'min_level', b.min_level) order by b.sort)
      from economy.building_types b left join economy.resources o on o.id = b.out));
$$;

-- A finished building is one with no construction on it (as `site_id is null` before).
create or replace function economy.fits(g economy.plots, b economy.building_types) returns boolean language sql stable set search_path = '' as $$
  select case when b.base is not null then exists (select 1 from economy.places q where q.x = g.x and q.y = g.y and q.type = b.base and q.built and q.site_id is null and q.project_id is null)
    else economy.suits(g, b) and not exists (select 1 from economy.places q where q.x = g.x and q.y = g.y) and not economy.crowded(g, b) end;
$$;
create or replace function economy.spot(p_id bigint, b economy.building_types) returns economy.plots language plpgsql stable set search_path = '' as $$
declare s public.settlements; r economy.plots;
begin
  select * into s from public.settlements v where v.id = p_id;
  if b.base is not null then
    select g.* into r from economy.places q join economy.plots g on g.x = q.x and g.y = q.y where q.settlement_id = p_id and q.type = b.base and q.built and q.site_id is null and q.project_id is null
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
create or replace function economy.spots(p_id bigint) returns jsonb language plpgsql stable set search_path = '' as $$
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
    else
      for g.x, g.y in select p.x, p.y from economy.places p where p.settlement_id = p_id and p.type = b.base and p.built and p.site_id is null and p.project_id is null
        order by private.cell_distance(s.x, s.y, p.x, p.y), p.y, p.x limit 1
      loop v_out := v_out || jsonb_build_object(b.code, jsonb_build_array(g.x, g.y)); end loop;
    end if;
  end loop;
  return v_out;
end $$;
-- As in places_map: `building` — a construction site (a new one, an upgrade; not a repair).
create or replace function public.places_map(p_x int default null, p_y int default null, p_r int default null)
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, q.site_id is not null or not q.built
      or exists (select 1 from economy.projects p where p.id = q.project_id and p.kind = 'upgrade')) order by q.y, q.x), '[]'::jsonb)
    from economy.places q
   where p_x is null or p_y is null or p_r is null
      or (q.x between p_x - p_r and p_x + p_r and private.cell_distance(q.x, q.y, p_x, p_y) <= p_r);
$$;
revoke all on function public.places_map(int, int, int) from public, anon;
grant execute on function public.places_map(int, int, int) to authenticated;

-- ---------- the one door for actions ----------
-- As in `construction`, and:
-- * a command is kept with the digest of its request: the same id with other data is refused (bad_command);
-- * build: begins a project (a new building or the next stage), picks: { "seq:slot": good }, version: of the type shown to
--   the player (stale_quote when the catalogue changed since); repair: x, y; pause, resume, equip (a tool from the stock
--   for the lord whose tool broke), cancel_build: project (n: a
--   construction begun before this file, cancelled as before); supply: buys what the project of type (or the repair at x, y)
--   lacks, into the storages, all or nothing (no_space), at most `max` micros if given (stale_quote); raze: not while the
--   building's storage holds goods (storage_busy) or there is a project on it.
create or replace function public.economy_do(p_id bigint, p_action text, p_args jsonb, p_command uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_res jsonb; a jsonb := coalesce(p_args, '{}'); t economy.towns; b economy.building_types; r economy.resources; o economy.orders;
  v_type text := a->>'type'; v_x int; v_y int; v_lord bigint; v_plot economy.plots; v_n bigint; v_site economy.sites; v_money bigint; v_left numeric; v_to bigint; v_road int;
  v_need record; v_digest text := md5(coalesce(p_id::text, '') || ':' || coalesce(p_action, '') || ':' || coalesce(p_args, '{}')::text); v_old economy.commands;
  v_pid bigint; p economy.projects; q economy.places; v_recipe jsonb; v_total bigint := 0; v_kind text;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_command is null or jsonb_typeof(a) <> 'object' or pg_column_size(a) > 2000 then perform economy.fail('bad_request'); end if;
  insert into economy.commands(user_id, id, digest) values (v_user, p_command, v_digest) on conflict do nothing; -- waits for the same command in another request
  if not found then
    select * into v_old from economy.commands c where c.user_id = v_user and c.id = p_command;
    if v_old.digest is distinct from v_digest then perform economy.fail('bad_command'); end if;
    return coalesce(v_old.result, economy.page(p_id, true));
  end if;
  if not private.rate_hit('economy:' || v_user::text, 60, 120) then raise exception 'too many' using errcode = '54000'; end if;
  if random() < 0.01 then update economy.commands set result = null where at < now() - interval '7 days' and result is not null; end if; -- the receipt stays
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
    v_n := (a->>'n')::bigint; v_to := (a->>'to')::bigint; v_x := (a->>'x')::int; v_y := (a->>'y')::int; v_pid := (a->>'project')::bigint;
    if a ? 'picks' and jsonb_typeof(a->'picks') <> 'object' then raise exception 'picks'; end if;
  exception when others then perform economy.fail('bad_request');
  end;
  select s.character_id into v_lord from public.settlements s where s.id = p_id;
  if v_pid is not null then
    select * into p from economy.projects x where x.id = v_pid and x.settlement_id = p_id for update;
    if not found then perform economy.fail('gone'); end if;
  end if;

  if p_action in ('build', 'raze', 'repair') then -- in person: the lord of the settlement stands on the hex
    if v_x is null or v_y is null or (p_action = 'build' and b.code is null) then perform economy.fail('bad_request'); end if;
    perform 1 from public.pawns w where w.character_id = v_lord and w.x = v_x and w.y = v_y and not private.pawn_walks(w) for update; -- one work at a time
    if not found then perform economy.fail('not_here'); end if;
    select * into v_plot from economy.plots g where g.x = v_x and g.y = v_y and g.settlement_id = p_id;
    if not found then perform economy.fail('not_domain'); end if;
  end if;

  case p_action
  when 'build' then
    if a ? 'version' and (a->>'version') is distinct from b.version::text then perform economy.fail('stale_quote'); end if;
    select * into q from economy.places x where x.x = v_x and x.y = v_y;
    perform economy.begin(p_id, v_lord, v_x, v_y, b, case when q.x is null then 'new' else 'upgrade' end, a->'picks');
  when 'repair' then
    select * into q from economy.places x where x.x = v_x and x.y = v_y and x.settlement_id = p_id;
    if not found then perform economy.fail('no_repair'); end if;
    select * into b from economy.building_types x where x.code = q.type;
    perform economy.begin(p_id, v_lord, v_x, v_y, b, 'repair', a->'picks');
  when 'pause' then
    if p.id is null then perform economy.fail('bad_request'); end if;
    perform economy.pause(p.id);
  when 'resume' then
    if p.id is null then perform economy.fail('bad_request'); end if;
    perform economy.resume(p.id, v_lord);
  when 'equip' then
    if p.id is null then perform economy.fail('bad_request'); end if;
    perform economy.equip(p.id, v_lord);
  when 'cancel_build' then
    if p.id is not null then perform economy.cancel(p.id);
    else -- a construction begun before this file: the materials not used yet come back, by the time left
      select * into v_site from economy.sites where id = v_n and settlement_id = p_id;
      if not found then perform economy.fail('gone'); end if;
      if v_site.was is null then delete from economy.places where site_id = v_n; end if;
      delete from economy.sites where id = v_n;
      delete from economy.events where settlement_id = p_id and kind = 'built' and ref = v_n;
      select * into b from economy.building_types where code = v_site.type;
      for v_need in select d.resource, floor(d.qty * greatest(0, least(1, extract(epoch from v_site.ends_at - now()) / extract(epoch from v_site.ends_at - v_site.starts_at))))::bigint qty
        from economy.needs(b.jobs) d loop
        perform economy.put(p_id, v_need.resource, v_need.qty, 'refund', false);
      end loop;
    end if;
  when 'supply' then -- what a project lacks, from the travelling merchant, in whole units; all or nothing
    if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
    if b.code is null then
      select * into q from economy.places x where x.x = v_x and x.y = v_y and x.settlement_id = p_id;
      if not found then perform economy.fail('bad_request'); end if;
      v_recipe := economy.picked(economy.repair_recipe(q), a->'picks');
    else v_recipe := economy.picked(economy.recipe(b.jobs), a->'picks'); end if;
    if v_recipe is null then perform economy.fail('choose'); end if;
    for v_need in select x.id resource, x.price, ceil((n.qty - coalesce(k.qty, 0)) / 1000.0)::bigint as units
      from (select (s->>'good') good, sum((s->>'qty')::bigint) qty from jsonb_array_elements(v_recipe) j, jsonb_array_elements(j->'use') s group by 1) n
      join economy.resources x on x.code = n.good left join economy.stocks k on k.settlement_id = p_id and k.resource = x.id
     where n.qty > coalesce(k.qty, 0) order by x.id
    loop
      v_money := ceil(v_need.units * v_need.price * 1.25)::bigint; v_total := v_total + v_money;
      if a ? 'max' and v_total > (a->>'max')::bigint then perform economy.fail('stale_quote'); end if;
      perform economy.spend(p_id, 'merchant', v_money, v_need.resource, v_need.units * 1000);
      perform economy.put(p_id, v_need.resource, v_need.units * 1000, 'merchant', true);
    end loop;
  when 'raze' then
    if v_plot.centre then perform economy.fail('square'); end if;
    if private.pawn_works(v_lord) then perform economy.fail('busy'); end if;
    select * into q from economy.places x where x.x = v_x and x.y = v_y and x.settlement_id = p_id and x.built and x.site_id is null;
    if not found then perform economy.fail('gone'); end if;
    if q.project_id is not null then perform economy.fail('active'); end if;
    if exists (select 1 from economy.storages s where s.x = v_x and s.y = v_y and economy.used(s.id) > 0) then perform economy.fail('storage_busy'); end if;
    delete from economy.storages s where s.x = v_x and s.y = v_y;
    delete from economy.places where x = v_x and y = v_y;
    select * into b from economy.building_types where code = q.type;
    update economy.works set count = count - 1, crew = least(crew, (count - 1) * b.workers) where settlement_id = p_id and type = b.code and count > 0;
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (v_x, v_y, 'raze', v_lord, p_id, b.code);
  when 'crew' then
    if v_n is null or v_n < 0 or b.code is null then perform economy.fail('bad_request'); end if;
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
    if o.side = 'sell' then perform economy.put(p_id, o.resource, o.open_units * 1000, 'order', false); end if;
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

-- Whether the goods add up: economy.stocks = what is available of the batches; reserves = what projects still hold.
create function economy.goods_gaps() returns table(settlement_id bigint, resource smallint, stock bigint, batches bigint) language sql stable set search_path = '' as $$
  select k.settlement_id, k.resource, k.qty, coalesce(b.q, 0)::bigint from economy.stocks k
    left join (select x.settlement_id, x.resource, sum(x.qty - x.reserved) q from economy.batches x group by 1, 2) b using (settlement_id, resource) where k.qty <> coalesce(b.q, 0)
  union all
  select x.settlement_id, x.resource, x.reserved, coalesce((select sum(a.reserved - a.consumed - a.released) from economy.allocations a where a.batch_id = x.id), 0)::bigint
    from economy.batches x where x.reserved <> coalesce((select sum(a.reserved - a.consumed - a.released) from economy.allocations a where a.batch_id = x.id), 0);
$$;

revoke all on all tables in schema economy from public, anon, authenticated;
revoke all on all functions in schema economy from public, anon, authenticated;
revoke all on function public.economy_settlement(bigint), public.economy_catalog(), public.market_view(bigint), public.economy_do(bigint, text, jsonb, uuid), public.economy_hex(int, int) from public, anon;
grant execute on function public.economy_settlement(bigint), public.economy_catalog(), public.market_view(bigint), public.economy_do(bigint, text, jsonb, uuid), public.economy_hex(int, int) to authenticated;
