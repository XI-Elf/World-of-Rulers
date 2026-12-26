-- World of Rulers: characters as pawns on the map (request of the author of the game, 24.12.2026).
-- A pawn stands on one cell, in one of the 7 places of its inner hex (slot 0 — centre, 1…6 — around it,
-- js/pawns.js). The player moves their own pawns: to another place in the same cell or to another cell.
-- Travel time, speed and cost are not game rules yet: a move happens at once. A character that has never
-- been moved is not on the map (no row). Every move is written to the shared log `world_actions`
-- (kind 'pawn.move'), so all players see the same positions (js/account.js syncActions).

create table if not exists public.pawns (
  character_id bigint primary key references public.characters(id) on delete cascade,
  x int not null check (x between 0 and 5801),
  y int not null check (y between 0 and 2385),
  slot smallint not null default 0 check (slot between 0 and 6),
  moved_at timestamptz not null default now()
);
create index if not exists pawns_cell on public.pawns (y, x);

alter table public.pawns enable row level security; -- no policies: only through the functions below
revoke all on public.pawns from anon, authenticated;

-- Move one of the signed-in player's characters. p_slot null: the first free place in the cell
-- (centre first); all 7 taken — the centre (pawns may share a place). Returns the new position.
create or replace function public.pawn_move(p_character bigint, p_x int, p_y int, p_slot int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_slot int := p_slot; v_from public.pawns;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.characters c where c.id = p_character and c.user_id = v_user) then
    raise exception 'pawn: not_yours' using errcode = '22023';
  end if;
  if p_x is null or p_y is null or p_x not between 0 and 5801 or p_y not between 0 and 2385 then
    raise exception 'pawn: outside' using errcode = '22023';
  end if;
  if v_slot is not null and v_slot not between 0 and 6 then raise exception 'pawn: bad_slot' using errcode = '22023'; end if;
  if not private.rate_hit('pawn:' || v_user::text, 60, 60) then raise exception 'too many moves' using errcode = '54000'; end if;
  select * into v_from from public.pawns p where p.character_id = p_character;
  if v_slot is null then
    select s into v_slot from generate_series(0, 6) s
     where not exists (select 1 from public.pawns p where p.x = p_x and p.y = p_y and p.slot = s and p.character_id <> p_character)
     order by s limit 1;
    v_slot := coalesce(v_slot, 0);
  end if;
  insert into public.pawns(character_id, x, y, slot, moved_at) values (p_character, p_x, p_y, v_slot, now())
    on conflict (character_id) do update set x = excluded.x, y = excluded.y, slot = excluded.slot, moved_at = excluded.moved_at;
  insert into public.players(user_id) values (v_user) on conflict (user_id) do nothing;
  insert into public.world_actions(user_id, kind, payload) values (v_user, 'pawn.move', jsonb_build_object(
    'c', p_character, 'x', p_x, 'y', p_y, 's', v_slot, 'fx', v_from.x, 'fy', v_from.y));
  return jsonb_build_object('x', p_x, 'y', p_y, 'slot', v_slot);
end $$;
revoke all on function public.pawn_move(bigint, int, int, int) from public, anon;
grant execute on function public.pawn_move(bigint, int, int, int) to authenticated;

-- Pawns on the map: all, or only near a cell (within p_r cells by x and y). With them `seq` — the last
-- number of the shared log, to follow later moves from there. Account ids are never returned.
create or replace function public.pawns_map(p_x int default null, p_y int default null, p_r int default null)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'seq', coalesce((select max(a.id) from public.world_actions a), 0),
    'pawns', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
        'x', p.x, 'y', p.y, 'slot', p.slot, 'moved_at', p.moved_at, 'mine', coalesce(c.user_id = auth.uid(), false)) order by c.id)
      from public.pawns p join public.characters c on c.id = p.character_id
     where p_x is null or p_y is null or p_r is null
        or (p.x between p_x - p_r and p_x + p_r and p.y between p_y - p_r and p_y + p_r)), '[]'::jsonb));
$$;

-- The signed-in player's characters and where each stands (x, y, slot null: not on the map yet).
create or replace function public.my_pawns()
returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
      'x', p.x, 'y', p.y, 'slot', p.slot, 'mine', true) order by c.id), '[]'::jsonb)
    from public.characters c left join public.pawns p on p.character_id = c.id
   where c.user_id = auth.uid();
$$;

revoke all on function public.pawns_map(int, int, int), public.my_pawns() from public, anon;
grant execute on function public.pawns_map(int, int, int), public.my_pawns() to authenticated;
