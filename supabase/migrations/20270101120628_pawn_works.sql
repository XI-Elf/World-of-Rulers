-- The pawn of a lord who is building carries a turning hourglass (the author of the game, 2027-01-01), docs/pawn-works.md.
-- pawns_map and my_pawns get `works`: seconds of work left, null while the lord is free. `next` now also counts
-- the nearest end of a construction, so the open pages take the hourglass off in time. Nothing stored changes.
create function private.pawn_works_left(p_character bigint) returns int language sql stable security definer set search_path = '' as $$
  select ceil(extract(epoch from max(x.ends_at) - now()))::int from economy.sites x where x.lord_id = p_character and x.ends_at > now();
$$;
revoke all on function private.pawn_works_left(bigint) from public, anon, authenticated;

create or replace function public.pawns_map(p_x int default null, p_y int default null, p_r int default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'seq', coalesce((select max(a.id) from public.world_actions a), 0),
    'next', (select extract(epoch from min(q.at) - now()) from (
        select p.arrives_at as at from public.pawns p where p.arrives_at > now()
        union all select s.ends_at from economy.sites s where s.lord_id is not null and s.ends_at > now()) q),
    'pawns', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
        'x', p.x, 'y', p.y, 'slot', p.slot, 'works', private.pawn_works_left(c.id), 'mine', coalesce(c.user_id = auth.uid(), false)) order by c.id)
      from public.pawns p join public.characters c on c.id = p.character_id
     where not private.pawn_walks(p) and (p_x is null or p_y is null or p_r is null
        or (p.x between p_x - p_r and p_x + p_r and p.y between p_y - p_r and p_y + p_r))), '[]'::jsonb));
$$;

create or replace function public.my_pawns() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
      'x', p.x, 'y', p.y, 'slot', p.slot, 'walk', private.pawn_walk(p), 'works', private.pawn_works_left(c.id), 'mine', true) order by c.id), '[]'::jsonb)
    from public.characters c left join public.pawns p on p.character_id = c.id
   where c.user_id = auth.uid();
$$;

-- A start, a cancel and a new end go to the shared log, so every open page asks for the pawns again. The end itself needs no entry (`next`).
-- It is only news: if the log refuses it (names_gate), the construction itself must not fail.
create function private.site_news() returns trigger language plpgsql security definer set search_path = '' as $$
declare v economy.sites := case when tg_op = 'DELETE' then old else new end; v_user uuid;
begin
  if tg_op = 'UPDATE' and v.lord_id is not distinct from old.lord_id and v.ends_at is not distinct from old.ends_at then return null; end if;
  if v.lord_id is null or v.ends_at <= now() then return null; end if;
  select c.user_id into v_user from public.characters c where c.id = v.lord_id;
  if v_user is null then return null; end if;
  begin
    insert into public.world_actions(user_id, kind, payload) values (v_user, 'pawn.move', jsonb_build_object('c', v.lord_id));
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function private.site_news() from public, anon, authenticated;
create trigger site_news after insert or delete or update of lord_id, ends_at on economy.sites for each row execute function private.site_news();
