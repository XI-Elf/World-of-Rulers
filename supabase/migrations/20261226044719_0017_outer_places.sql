-- World of Rulers: a pawn may stand in any of the 19 places of a cell (author of the game, 25.12.2026): 0 the centre,
-- 1-6 the inner ring, 7-18 the outer ring along the edges, each ring clockwise from the east (PAWN_SLOTS in js/pawns.js).
-- Data stay as they are: the places 0-6 keep their numbers.
alter table public.pawns drop constraint if exists pawns_slot_check;
alter table public.pawns add constraint pawns_slot_check check (slot between 0 and 18);

-- The first free place of a cell, the centre first, the outer ring last; all 19 taken: the centre.
create or replace function private.pawn_slot(p_character bigint, p_x int, p_y int)
returns int language sql stable set search_path = '' as $$
  select coalesce((select s from generate_series(0, 18) s
     where not exists (select 1 from public.pawns p where p.x = p_x and p.y = p_y and p.slot = s and p.character_id <> p_character)
     order by s limit 1), 0);
$$;
revoke all on function private.pawn_slot(bigint, int, int) from public, anon, authenticated;

-- Another place within the cell where the pawn stands (as in 0013, with the outer places).
create or replace function public.pawn_move(p_character bigint, p_x int, p_y int, p_slot int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v public.pawns;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.characters c where c.id = p_character and c.user_id = v_user) then perform private.pawn_fail('not_yours'); end if;
  if p_slot is null or p_slot not between 0 and 18 then perform private.pawn_fail('bad_slot'); end if;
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
revoke all on function public.pawn_move(bigint, int, int, int) from public, anon;
grant execute on function public.pawn_move(bigint, int, int, int) to authenticated;
