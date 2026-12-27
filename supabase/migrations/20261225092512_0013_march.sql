-- World of Rulers: pawns walk (rules of the author of the game, 24.12.2026, sample — Lands of Lords).
-- A move to another cell takes time and has no limit of length; while walking a pawn is not on the map (only its own
-- player sees the road); a cancelled walk leaves it on the way. Within a cell a pawn still changes places at once.
-- Nothing runs in the background: x, y, slot of a walking pawn are already those of its goal, and it is there from
-- `arrives_at` on. The edge function `march` finds the times and checks the terrain (supabase/functions/_shared/march.js:
-- 3 seconds a cell (author, 25.12.2026), rough ground twice, water four times as long).
-- Errors for the browser are raised as 'pawn: <code>' (texts: js/pawnstrings.js).
-- Also the page of a lord, the player's own lord with the settlements, and the lord's number in the rating.

alter table public.pawns
  add column if not exists from_x int,
  add column if not exists from_y int,
  -- one letter per step: direction 0-5 (E, NE, NW, W, SW, SE) + 0 even ground, 6 rough, 12 water; empty: never walked or stopped
  add column if not exists path text not null default '',
  add column if not exists started_at timestamptz,
  add column if not exists arrives_at timestamptz;
alter table public.pawns drop constraint if exists pawns_path_check;
alter table public.pawns add constraint pawns_path_check
  check (path ~ '^[a-r]*$' and (path = '' or (from_x is not null and from_y is not null and started_at is not null and arrives_at is not null)));
create index if not exists pawns_arrives on public.pawns (arrives_at);

-- Lords who founded a settlement before pawns existed stand in its centre.
insert into public.pawns(character_id, x, y)
  select distinct on (s.character_id) s.character_id, s.x, s.y from public.settlements s
   where s.character_id is not null order by s.character_id, s.founded_at, s.id
  on conflict (character_id) do nothing;

create or replace function private.pawn_fail(p_code text)
returns void language plpgsql set search_path = '' as $$
begin raise exception 'pawn: %', p_code using errcode = '22023'; end $$;

create or replace function private.pawn_walks(p public.pawns)
returns boolean language sql stable set search_path = '' as $$ select p.path <> '' and p.arrives_at > now() $$;

-- The road of a walking pawn for its own player, null: the pawn stands. sec: on the way so far, by the server's clock.
create or replace function private.pawn_walk(p public.pawns)
returns jsonb language sql stable set search_path = '' as $$
  select case when p.path <> '' and p.arrives_at > now() then jsonb_build_object('x', p.from_x, 'y', p.from_y, 'path', p.path,
    'sec', extract(epoch from now() - p.started_at)) end;
$$;

-- The first free place of a cell, the centre first; all 7 taken: the centre.
create or replace function private.pawn_slot(p_character bigint, p_x int, p_y int)
returns int language sql stable set search_path = '' as $$
  select coalesce((select s from generate_series(0, 6) s
     where not exists (select 1 from public.pawns p where p.x = p_x and p.y = p_y and p.slot = s and p.character_id <> p_character)
     order by s limit 1), 0);
$$;

-- Where a walk stops after p_sec seconds: the last cell on land that was reached (nobody stands on water).
create or replace function private.march_stop(p_x int, p_y int, p_path text, p_sec double precision, out x int, out y int)
language plpgsql immutable set search_path = '' as $$
declare v_left double precision := greatest(p_sec, 0) / 3; v_x int := p_x; v_y int := p_y; v_code int; v_cost int; v_dir int; v_odd int;
begin
  x := p_x; y := p_y;
  foreach v_code in array coalesce((select array_agg(ascii(c) - 97 order by n) from regexp_split_to_table(p_path, '') with ordinality as t(c, n) where c <> ''), '{}') loop
    v_cost := case v_code / 6 when 0 then 1 when 1 then 2 else 4 end;
    exit when v_left < v_cost;
    v_left := v_left - v_cost;
    v_dir := v_code % 6;
    v_odd := v_y & 1;
    v_x := v_x + case v_dir when 0 then 1 when 3 then -1 when 1 then v_odd when 5 then v_odd else v_odd - 1 end;
    v_y := v_y + case when v_dir in (1, 2) then 1 when v_dir in (4, 5) then -1 else 0 end;
    if v_code < 12 then x := v_x; y := v_y; end if;
  end loop;
end $$;

revoke all on function private.pawn_fail(text), private.pawn_walks(public.pawns), private.pawn_walk(public.pawns),
  private.pawn_slot(bigint, int, int), private.march_stop(int, int, text, double precision) from public, anon, authenticated;

-- ---------- only the edge function `march` ----------
-- A character who is not on the map yet appears on a cell chosen by the player, once.
create or replace function public.pawn_appear(p_user uuid, p_character bigint, p_x int, p_y int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.characters c where c.id = p_character and c.user_id = p_user) then perform private.pawn_fail('not_yours'); end if;
  insert into public.pawns(character_id, x, y, slot) values (p_character, p_x, p_y, private.pawn_slot(p_character, p_x, p_y)) on conflict (character_id) do nothing;
  if not found then perform private.pawn_fail('placed'); end if;
  insert into public.players(user_id) values (p_user) on conflict (user_id) do nothing;
  insert into public.world_actions(user_id, kind, payload) values (p_user, 'pawn.move', jsonb_build_object('c', p_character));
end $$;

-- A walk from (p_x, p_y), where the pawn must stand, to (p_to_x, p_to_y) in p_sec seconds. The shared log only says that
-- this pawn left: nobody learns from it where the pawn goes.
create or replace function public.pawn_march(p_user uuid, p_character bigint, p_x int, p_y int, p_path text, p_to_x int, p_to_y int, p_sec int)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.pawns;
begin
  if not exists (select 1 from public.characters c where c.id = p_character and c.user_id = p_user) then perform private.pawn_fail('not_yours'); end if;
  if not private.rate_hit('pawn:' || p_user::text, 60, 60) then perform private.pawn_fail('rate'); end if;
  select * into v from public.pawns p where p.character_id = p_character for update;
  if not found then perform private.pawn_fail('no_place'); end if;
  if private.pawn_walks(v) then perform private.pawn_fail('walking'); end if;
  if v.x <> p_x or v.y <> p_y then perform private.pawn_fail('moved'); end if;
  update public.pawns set from_x = p_x, from_y = p_y, path = p_path, x = p_to_x, y = p_to_y, slot = private.pawn_slot(p_character, p_to_x, p_to_y),
    started_at = now(), arrives_at = now() + make_interval(secs => p_sec), moved_at = now() where character_id = p_character;
  insert into public.players(user_id) values (p_user) on conflict (user_id) do nothing;
  insert into public.world_actions(user_id, kind, payload) values (p_user, 'pawn.move', jsonb_build_object('c', p_character));
end $$;

revoke all on function public.pawn_appear(uuid, bigint, int, int), public.pawn_march(uuid, bigint, int, int, text, int, int, int) from public, anon, authenticated;
grant execute on function public.pawn_appear(uuid, bigint, int, int), public.pawn_march(uuid, bigint, int, int, text, int, int, int) to service_role;

-- ---------- signed-in players ----------
-- Another place within the cell where the pawn stands (0009 allowed any cell; that is a walk now).
create or replace function public.pawn_move(p_character bigint, p_x int, p_y int, p_slot int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v public.pawns;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.characters c where c.id = p_character and c.user_id = v_user) then perform private.pawn_fail('not_yours'); end if;
  if p_slot is null or p_slot not between 0 and 6 then perform private.pawn_fail('bad_slot'); end if;
  if not private.rate_hit('pawn:' || v_user::text, 60, 60) then raise exception 'too many moves' using errcode = '54000'; end if;
  select * into v from public.pawns p where p.character_id = p_character for update;
  if not found then perform private.pawn_fail('no_place'); end if;
  if private.pawn_walks(v) then perform private.pawn_fail('walking'); end if;
  if v.x is distinct from p_x or v.y is distinct from p_y then perform private.pawn_fail('moved'); end if;
  update public.pawns set slot = p_slot, moved_at = now() where character_id = p_character;
  insert into public.players(user_id) values (v_user) on conflict (user_id) do nothing;
  insert into public.world_actions(user_id, kind, payload) values (v_user, 'pawn.move', jsonb_build_object('c', p_character));
  return jsonb_build_object('x', v.x, 'y', v.y, 'slot', p_slot);
end $$;

-- Cancel a walk: the pawn stands on the last cell on land it has reached.
create or replace function public.pawn_stop(p_character bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v public.pawns; v_cell record; v_slot int;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.characters c where c.id = p_character and c.user_id = v_user) then perform private.pawn_fail('not_yours'); end if;
  select * into v from public.pawns p where p.character_id = p_character for update;
  if not found then perform private.pawn_fail('no_place'); end if;
  if not private.pawn_walks(v) then return jsonb_build_object('x', v.x, 'y', v.y, 'slot', v.slot); end if; -- has just arrived
  v_cell := private.march_stop(v.from_x, v.from_y, v.path, extract(epoch from now() - v.started_at));
  v_slot := private.pawn_slot(p_character, v_cell.x, v_cell.y);
  update public.pawns set x = v_cell.x, y = v_cell.y, slot = v_slot, path = '', from_x = null, from_y = null, started_at = null, arrives_at = null,
    moved_at = now() where character_id = p_character;
  insert into public.world_actions(user_id, kind, payload) values (v_user, 'pawn.move', jsonb_build_object('c', p_character));
  return jsonb_build_object('x', v_cell.x, 'y', v_cell.y, 'slot', v_slot);
end $$;

-- Pawns that stand on the map: all, or only near a cell. Walking pawns are not in the list, one's own are in my_pawns.
-- `next`: seconds until somebody arrives (arrivals are not written to the shared log).
create or replace function public.pawns_map(p_x int default null, p_y int default null, p_r int default null)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'seq', coalesce((select max(a.id) from public.world_actions a), 0),
    'next', (select extract(epoch from min(p.arrives_at) - now()) from public.pawns p where p.arrives_at > now()),
    'pawns', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
        'x', p.x, 'y', p.y, 'slot', p.slot, 'mine', coalesce(c.user_id = auth.uid(), false)) order by c.id)
      from public.pawns p join public.characters c on c.id = p.character_id
     where not private.pawn_walks(p) and (p_x is null or p_y is null or p_r is null
        or (p.x between p_x - p_r and p_x + p_r and p.y between p_y - p_r and p_y + p_r))), '[]'::jsonb));
$$;

-- The signed-in player's characters: where each stands (x, y, slot null: not on the map yet) or, with `walk`, goes.
create or replace function public.my_pawns()
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
      'x', p.x, 'y', p.y, 'slot', p.slot, 'walk', private.pawn_walk(p), 'mine', true) order by c.id), '[]'::jsonb)
    from public.characters c left join public.pawns p on p.character_id = c.id
   where c.user_id = auth.uid();
$$;

-- The player's lord with the settlements, for the pages /lord and /lord/unit. null: the account has no lord.
create or replace function public.lord_me()
returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return (select jsonb_build_object('id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look, 'created_at', c.created_at,
      'x', p.x, 'y', p.y, 'walk', private.pawn_walk(p),
      'settlements', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'x', s.x, 'y', s.y, 'level', s.level, 'land', s.land,
                                 'founded_at', s.founded_at, 'founder', s.founder_id = c.id) order by s.founded_at, s.id)
                                 from public.settlements s where s.character_id = c.id), '[]'::jsonb))
    from public.characters c left join public.pawns p on p.character_id = c.id where c.id = private.settle_lord(auth.uid()));
end $$;

revoke all on function public.pawn_move(bigint, int, int, int), public.pawn_stop(bigint), public.pawns_map(int, int, int),
  public.my_pawns(), public.lord_me() from public, anon;
grant execute on function public.pawn_move(bigint, int, int, int), public.pawn_stop(bigint), public.pawns_map(int, int, int),
  public.my_pawns(), public.lord_me() to authenticated;

-- A settlement is founded only where the lord's pawn stands (0010); a pawn on its way there does not count.
create or replace function private.settle_check(p_user uuid, p_x int, p_y int)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_lord bigint := private.settle_lord(p_user);
begin
  if v_lord is null then perform private.settle_fail('no_lord'); end if;
  if not exists (select 1 from public.pawns p where p.character_id = v_lord and p.x = p_x and p.y = p_y and not private.pawn_walks(p)) then
    perform private.settle_fail('away');
  end if;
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
revoke all on function private.settle_check(uuid, int, int) from public, anon, authenticated;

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
