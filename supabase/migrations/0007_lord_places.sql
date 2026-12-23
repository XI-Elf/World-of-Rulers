-- World of Rulers: where a lord is on the map and how they walk.
-- A lord stands on a cell or walks along a road that starts there: the place at any moment follows from the road and
-- the start time, so nothing runs in the background. The edge function `march` checks the terrain; numbers of the walk
-- (24 seconds a cell, rough ground twice, water four times as long) are those of supabase/functions/_shared/march.js.
-- Errors for the browser are raised as 'march: <code>' (texts: js/unitstrings.js).

create table if not exists public.lord_places (
  character_id bigint primary key references public.characters(id) on delete cascade,
  x int not null, -- where the lord stands, or where the road starts
  y int not null,
  -- one letter per step: direction 0-5 (E, NE, NW, W, SW, SE) + 0 even ground, 6 rough, 12 water; empty: stands
  path text not null default '' check (path ~ '^[a-r]*$' and length(path) <= 2000),
  started_at timestamptz not null default now()
);
alter table public.lord_places enable row level security; -- no policies: only through the functions below
revoke all on public.lord_places from anon, authenticated;

-- A lord without a place appears in the centre of their first settlement.
create or replace function private.lord_place_at_settlement()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.lord_places(character_id, x, y) values (new.character_id, new.x, new.y) on conflict (character_id) do nothing;
  return new;
end $$;
drop trigger if exists settlements_place_lord on public.settlements;
create trigger settlements_place_lord after insert on public.settlements
  for each row execute function private.lord_place_at_settlement();
insert into public.lord_places(character_id, x, y)
  select distinct on (s.character_id) s.character_id, s.x, s.y from public.settlements s order by s.character_id, s.founded_at, s.id
  on conflict (character_id) do nothing;

create or replace function private.march_fail(p_code text)
returns void language plpgsql set search_path = '' as $$
begin raise exception 'march: %', p_code using errcode = '22023'; end $$;

-- The cell a lord has reached after p_sec seconds on the road (marchAt in _shared/march.js).
create or replace function private.lord_cell(p_x int, p_y int, p_path text, p_sec double precision, out x int, out y int)
language plpgsql immutable set search_path = '' as $$
declare v_left double precision := greatest(p_sec, 0) / 24; v_code int; v_cost int; v_dir int; v_odd int;
begin
  x := p_x; y := p_y;
  for i in 1 .. length(p_path) loop
    v_code := ascii(substr(p_path, i, 1)) - 97;
    v_cost := case v_code / 6 when 0 then 1 when 1 then 2 else 4 end;
    exit when v_left < v_cost;
    v_left := v_left - v_cost;
    v_dir := v_code % 6;
    v_odd := y & 1;
    x := x + case v_dir when 0 then 1 when 3 then -1 when 1 then v_odd when 5 then v_odd else v_odd - 1 end;
    y := y + case when v_dir in (1, 2) then 1 when v_dir in (4, 5) then -1 else 0 end;
  end loop;
end $$;

revoke all on function private.lord_place_at_settlement(), private.march_fail(text),
  private.lord_cell(int, int, text, double precision) from public, anon, authenticated;

-- ---------- only the edge function `march` ----------
-- A lord who is not on the map yet appears on a cell chosen by the player.
create or replace function public.lord_appear(p_user uuid, p_x int, p_y int)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lord bigint := private.settle_lord(p_user);
begin
  if v_lord is null then perform private.march_fail('no_lord'); end if;
  insert into public.lord_places(character_id, x, y) values (v_lord, p_x, p_y) on conflict (character_id) do nothing;
  if not found then perform private.march_fail('placed'); end if;
end $$;

-- A new road from the cell where the lord is now. 'moved': the lord has walked on since the browser looked.
create or replace function public.lord_march(p_user uuid, p_x int, p_y int, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lord bigint := private.settle_lord(p_user); v_place public.lord_places; v_cell record;
begin
  if v_lord is null then perform private.march_fail('no_lord'); end if;
  if not private.rate_hit('march:' || p_user::text, 60, 20) then perform private.march_fail('rate'); end if;
  select * into v_place from public.lord_places p where p.character_id = v_lord for update;
  if not found then perform private.march_fail('no_place'); end if;
  v_cell := private.lord_cell(v_place.x, v_place.y, v_place.path, extract(epoch from now() - v_place.started_at));
  if v_cell.x <> p_x or v_cell.y <> p_y then perform private.march_fail('moved'); end if;
  update public.lord_places set x = p_x, y = p_y, path = p_path, started_at = now() where character_id = v_lord;
end $$;

revoke all on function public.lord_appear(uuid, int, int), public.lord_march(uuid, int, int, text) from public, anon, authenticated;
grant execute on function public.lord_appear(uuid, int, int), public.lord_march(uuid, int, int, text) to service_role;

-- ---------- signed-in players ----------
-- The player's lord: who they are, where they are, what they hold. null: the account has no lord.
-- sec: seconds on the road by the server's clock, so a wrong clock of the browser does not matter.
create or replace function public.lord_me()
returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return (select jsonb_build_object('id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look, 'created_at', c.created_at,
      'place', (select jsonb_build_object('x', p.x, 'y', p.y, 'path', p.path, 'sec', extract(epoch from now() - p.started_at))
                  from public.lord_places p where p.character_id = c.id),
      'settlements', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'x', s.x, 'y', s.y, 'level', s.level, 'land', s.land,
                                 'founded_at', s.founded_at, 'founder', s.founder_id = c.id) order by s.founded_at, s.id)
                                 from public.settlements s where s.character_id = c.id), '[]'::jsonb))
    from public.characters c where c.id = private.settle_lord(auth.uid()));
end $$;

-- Lords who are on a cell right now (at most 19: the places of the cell's field), one's own first.
create or replace function public.lords_here(p_x int, p_y int)
returns table(id bigint, name text, house text, sex text, look text, mine boolean)
language sql security definer set search_path = '' stable as $$
  select c.id, c.name, c.house, c.sex, c.look, c.user_id = auth.uid()
    from public.lord_places p join public.characters c on c.id = p.character_id
    cross join lateral private.lord_cell(p.x, p.y, p.path, extract(epoch from now() - p.started_at)) as here
   where abs(p.x - p_x) <= length(p.path) and abs(p.y - p_y) <= length(p.path) and here.x = p_x and here.y = p_y
   order by c.user_id = auth.uid() desc, c.id limit 19;
$$;

-- Stop on the cell where the lord is now.
create or replace function public.lord_stop()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  update public.lord_places p set (x, y) = (select h.x, h.y from private.lord_cell(p.x, p.y, p.path, extract(epoch from now() - p.started_at)) h),
    path = '', started_at = now() where p.character_id = private.settle_lord(auth.uid()) and p.path <> '';
end $$;

revoke all on function public.lord_me(), public.lords_here(int, int), public.lord_stop() from public, anon;
grant execute on function public.lord_me(), public.lords_here(int, int), public.lord_stop() to authenticated;

-- ---------- the page of any lord: open to everyone, like the rating ----------
-- Settlements only for signed-in players, like the map; where the lord is now is never shown here.
-- No exact time of birth, as in the rating. null: no such lord.
create or replace function public.lord_page(p_id bigint)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
      'created_at', (c.created_at at time zone 'utc')::date, 'mine', coalesce(c.user_id = auth.uid(), false),
      'settlements', case when auth.uid() is not null then coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'x', s.x, 'y', s.y,
                         'level', s.level, 'land', s.land, 'founded_at', s.founded_at, 'founder', s.founder_id = c.id) order by s.founded_at, s.id)
                         from public.settlements s where s.character_id = c.id), '[]'::jsonb) end)
    from public.characters c where c.id = p_id;
$$;
revoke all on function public.lord_page(bigint) from public;
grant execute on function public.lord_page(bigint) to anon, authenticated, service_role;

-- The rating of 0005 with the lord's number, for the link to that page (a changed result needs drop and create).
drop function if exists public.rating_age(int);
create function public.rating_age(p_limit int default 100)
returns table(place bigint, id bigint, name text, house text, sex text, look text, days int, mine boolean)
language sql security definer set search_path = '' stable as $$
  with lords as (
    select row_number() over (order by c.created_at, c.id) as place, c.id, c.name, c.house, c.sex, c.look,
           floor(extract(epoch from now() - c.created_at) / 86400)::int as days,
           coalesce(c.user_id = auth.uid(), false) as mine
      from public.characters c join public.players p on p.user_id = c.user_id
     where p.last_seen > now() - interval '30 days'
  )
  select l.place, l.id, l.name, l.house, l.sex, l.look, l.days, l.mine from lords l
   where l.place <= least(greatest(coalesce(p_limit, 100), 1), 100) or l.mine
   order by l.place;
$$;
revoke all on function public.rating_age(int) from public;
grant execute on function public.rating_age(int) to anon, authenticated, service_role;
