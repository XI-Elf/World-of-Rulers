-- World of Rulers: settlements and their domains (rules of the author of the game, 23.12.2026).
-- A signed-in player's lord founds a settlement on a cell; the starting domain is 0.4 square mile of land
-- in a random shape. The edge function `settle` checks the terrain and rolls the shape; everything about
-- people and other settlements is checked here, in one locked transaction. A cell has at most one owner.
-- Errors for the browser are raised as 'settle: <code>' (texts: js/settlestrings.js).

create table if not exists public.settlements (
  id bigint generated always as identity primary key,
  character_id bigint not null references public.characters(id) on delete cascade, -- the lord who holds it now
  founder_id bigint references public.characters(id) on delete set null,           -- who founded it: counts for "24 hours"
  name text not null check (char_length(name) between 2 and 40),
  x int not null,
  y int not null,
  level smallint not null default 1 check (level between 1 and 4), -- hamlet, village, town, city
  founded_at timestamptz not null default now(),
  land int not null,    -- land cells of the domain
  runs jsonb not null,  -- the domain for the map: [[row, first x, last x, water 0/1], …]; the truth is domain_cells
  unique (x, y)
);
create index if not exists settlements_lord on public.settlements (character_id);
create index if not exists settlements_founder on public.settlements (founder_id, founded_at desc);

create table if not exists public.domain_cells (
  x int not null,
  y int not null,
  settlement_id bigint not null references public.settlements(id) on delete cascade,
  water boolean not null default false, -- river, lake or coastal sea: part of the domain, not counted in its size
  primary key (y, x)
);
create index if not exists domain_cells_settlement on public.domain_cells (settlement_id);

alter table public.settlements enable row level security; -- no policies: only through the functions below
alter table public.domain_cells enable row level security;
revoke all on public.settlements, public.domain_cells from anon, authenticated;

-- ---------- helpers ----------
create or replace function private.settle_fail(p_code text)
returns void language plpgsql set search_path = '' as $$
begin raise exception 'settle: %', p_code using errcode = '22023'; end $$;

-- Distance between the centres of two cells, yin (js/coords.js straightDistance).
create or replace function private.cell_distance(ax int, ay int, bx int, by_ int)
returns double precision language sql immutable set search_path = '' as $$
  select sqrt(power(ax + 0.5 * (ay & 1) - bx - 0.5 * (by_ & 1), 2) + 0.75 * power(ay - by_, 2));
$$;

-- How many settlements a lord may hold. Without a title: 5. The more significant the title, the fewer,
-- the highest title holds 1; titles do not exist in the game yet.
create or replace function private.settlement_limit(p_character bigint)
returns int language sql immutable set search_path = '' as $$ select 5; $$;

-- The player's lord: the first character of the account (as on the forum).
create or replace function private.settle_lord(p_user uuid)
returns bigint language sql security definer set search_path = '' stable as $$
  select c.id from public.characters c where c.user_id = p_user order by c.id limit 1;
$$;

-- Everything that does not depend on the terrain. Returns the lord.
create or replace function private.settle_check(p_user uuid, p_x int, p_y int)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_lord bigint := private.settle_lord(p_user);
begin
  if v_lord is null then perform private.settle_fail('no_lord'); end if;
  if (select count(*) from public.settlements s where s.character_id = v_lord) >= private.settlement_limit(v_lord) then
    perform private.settle_fail('limit');
  end if;
  if exists (select 1 from public.settlements s where s.founder_id = v_lord and s.founded_at > now() - interval '24 hours') then
    perform private.settle_fail('wait');
  end if;
  if exists (select 1 from public.settlements s
              where s.x between p_x - 49 and p_x + 49 and s.y between p_y - 56 and p_y + 56
                and private.cell_distance(s.x, s.y, p_x, p_y) < 48) then
    perform private.settle_fail('near');
  end if;
  if exists (select 1 from public.domain_cells d where d.x = p_x and d.y = p_y) then
    perform private.settle_fail('taken');
  end if;
  return v_lord;
end $$;

revoke all on function private.settle_fail(text), private.cell_distance(int, int, int, int), private.settlement_limit(bigint),
  private.settle_lord(uuid), private.settle_check(uuid, int, int) from public, anon, authenticated;

-- ---------- founding: only the edge function `settle` ----------
-- Step 1: may this lord found here, and which cells around are taken ([x, y] pairs).
create or replace function public.settlement_site(p_user uuid, p_x int, p_y int)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not private.rate_hit('settle:' || p_user::text, 60, 10) then perform private.settle_fail('rate'); end if;
  perform private.settle_check(p_user, p_x, p_y);
  return coalesce((select jsonb_agg(jsonb_build_array(d.x, d.y)) from public.domain_cells d
                    where d.y between p_y - 32 and p_y + 32 and d.x between p_x - 32 and p_x + 32), '[]'::jsonb);
end $$;

-- Step 2: found it with the rolled domain. 'busy': someone took one of the cells a moment ago, roll again.
create or replace function public.settlement_found(p_user uuid, p_x int, p_y int, p_name text, p_runs jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_lord bigint; v_id bigint; v_land int;
begin
  perform pg_advisory_xact_lock(hashtext('settlements')); -- foundings go one by one: limits and distances stay true
  v_lord := private.settle_check(p_user, p_x, p_y);
  select sum((r->>2)::int - (r->>1)::int + 1) into v_land from jsonb_array_elements(p_runs) r where (r->>3)::int = 0;
  if v_land is null or v_land > 2000 or not exists (
    select 1 from jsonb_array_elements(p_runs) r where (r->>0)::int = p_y and (r->>3)::int = 0 and p_x between (r->>1)::int and (r->>2)::int) then
    raise exception 'bad domain' using errcode = '22023';
  end if;
  insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
    values (v_lord, v_lord, btrim(p_name), p_x, p_y, v_land, p_runs) returning id into v_id;
  begin
    insert into public.domain_cells(x, y, settlement_id, water)
      select gx, (r->>0)::int, v_id, (r->>3)::int = 1
        from jsonb_array_elements(p_runs) r, generate_series((r->>1)::int, (r->>2)::int) gx;
  exception when unique_violation then perform private.settle_fail('busy');
  end;
  return v_id;
end $$;

revoke all on function public.settlement_site(uuid, int, int), public.settlement_found(uuid, int, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.settlement_site(uuid, int, int), public.settlement_found(uuid, int, int, text, jsonb) to service_role;

-- ---------- reading: signed-in players, like the map itself ----------
-- Settlements with their domains; with a cell and a radius, only those whose centre is near. One JSON value, so
-- the row limit of the API does not cut it. Account ids are never returned.
create or replace function public.settlements_map(p_x int default null, p_y int default null, p_r int default null)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'total', (select count(*) from public.settlements),
    'settlements', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'x', s.x, 'y', s.y, 'level', s.level, 'founded_at', s.founded_at, 'land', s.land, 'runs', s.runs,
        'lord_id', c.id, 'lord', c.name, 'house', c.house, 'mine', coalesce(c.user_id = auth.uid(), false)) order by s.id)
      from public.settlements s join public.characters c on c.id = s.character_id
     where p_x is null or p_y is null or p_r is null
        or (s.x between p_x - p_r and p_x + p_r and private.cell_distance(s.x, s.y, p_x, p_y) <= p_r)), '[]'::jsonb));
$$;

-- What the signed-in player's lord may do: how many settlements, the limit, when the next one is allowed.
create or replace function public.settlement_me()
returns jsonb language plpgsql security definer set search_path = '' stable as $$
declare v_lord bigint;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  v_lord := private.settle_lord(auth.uid());
  return jsonb_build_object('lord', v_lord is not null,
    'count', (select count(*) from public.settlements s where s.character_id = v_lord),
    'limit', private.settlement_limit(v_lord),
    'next_at', (select max(s.founded_at) + interval '24 hours' from public.settlements s where s.founder_id = v_lord));
end $$;

revoke all on function public.settlements_map(int, int, int), public.settlement_me() from public, anon;
grant execute on function public.settlements_map(int, int, int), public.settlement_me() to authenticated;
