-- World of Rulers: the log of a hex shows everything that happened there in the last week (author of the game, 31.12.2026:
-- «"Здание построено" должно отображаться в журнале клетки, как и все события происходящие там, включая перемещения,
-- прибытие, отбытие. За неделю»). New kinds: `depart` — a character left the hex, `built` — a construction on the hex is
-- finished. As with arrivals, a finish is written when the work begins, with the time it will come true, and cell_log shows
-- only what has already happened; a cancelled construction takes its finish away.

alter table public.cell_events add column if not exists site_id bigint; -- `built`: the construction it finishes
alter table public.cell_events drop constraint if exists cell_events_kind_check;
alter table public.cell_events add constraint cell_events_kind_check check (kind in ('arrive', 'depart', 'found', 'build', 'built', 'raze'));
create index if not exists cell_events_site on public.cell_events (site_id) where site_id is not null;

-- Pawns: as in 0014, and a walk also leaves its starting hex. A walk changed on the way, or cancelled before the pawn left
-- the hex, is no departure.
create or replace function private.pawn_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_at timestamptz := now();
begin
  if tg_op = 'UPDATE' then
    if new.arrives_at is not distinct from old.arrives_at then return null; end if; -- another place in the same cell
    if private.pawn_walks(old) then
      delete from public.cell_events e where e.character_id = new.character_id and e.kind = 'arrive' and e.at > now();
    end if;
    if new.path <> '' then
      v_at := new.arrives_at;
      if not private.pawn_walks(old) then
        insert into public.cell_events(x, y, at, kind, character_id) values (new.from_x, new.from_y, coalesce(new.started_at, now()), 'depart', new.character_id);
      end if;
    elsif not private.pawn_walks(old) then return null;
    elsif new.x = old.from_x and new.y = old.from_y then -- turned back before leaving the cell
      delete from public.cell_events e where e.character_id = new.character_id and e.kind = 'depart' and e.x = old.from_x and e.y = old.from_y and e.at >= old.started_at;
      return null;
    end if;
  end if;
  insert into public.cell_events(x, y, at, kind, character_id) values (new.x, new.y, v_at, 'arrive', new.character_id);
  return null;
end $$;
revoke all on function private.pawn_event() from public, anon, authenticated;

-- Constructions: the finish is written when the place of the construction appears (economy_do `build`), with the lord who
-- builds; a construction deleted before its end (cancelled) takes the finish away. A finished one is deleted by economy.sync
-- after its end, and its finish stays.
create or replace function private.site_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v economy.sites;
begin
  if tg_op = 'DELETE' then
    delete from public.cell_events e where e.site_id = old.id and e.kind = 'built' and e.at > now();
    return null;
  end if;
  if new.site_id is null or new.site_id is not distinct from (case when tg_op = 'UPDATE' then old.site_id end) then return null; end if;
  select * into v from economy.sites x where x.id = new.site_id;
  if not found then return null; end if;
  insert into public.cell_events(x, y, at, kind, character_id, settlement_id, building, site_id)
    select new.x, new.y, v.ends_at, 'built', coalesce(v.lord_id, s.character_id), new.settlement_id, v.type, v.id
      from public.settlements s where s.id = new.settlement_id;
  return null;
end $$;
revoke all on function private.site_event() from public, anon, authenticated;
drop trigger if exists places_event on economy.places;
create trigger places_event after insert or update of site_id on economy.places for each row execute function private.site_event();
drop trigger if exists sites_event on economy.sites;
create trigger sites_event after delete on economy.sites for each row execute function private.site_event();

-- What is known about the week before: constructions under way (their finish), and buildings that are standing where a
-- construction of the same type was begun (its begin plus the work of the type).
insert into public.cell_events(x, y, at, kind, character_id, settlement_id, building, site_id)
  select q.x, q.y, x.ends_at, 'built', coalesce(x.lord_id, s.character_id), q.settlement_id, x.type, x.id
    from economy.places q join economy.sites x on x.id = q.site_id join public.settlements s on s.id = q.settlement_id
   where not exists (select 1 from public.cell_events e where e.site_id = x.id);
insert into public.cell_events(x, y, at, kind, character_id, settlement_id, building)
  select e.x, e.y, e.at + make_interval(secs => b.labour * 60.0), 'built', e.character_id, e.settlement_id, e.building
    from (select distinct on (v.x, v.y) v.* from public.cell_events v where v.kind = 'build' order by v.x, v.y, v.at desc) e
    join economy.places q on q.x = e.x and q.y = e.y and q.type = e.building and q.site_id is null
    join economy.building_types b on b.code = e.building
   where e.at + make_interval(secs => b.labour * 60.0) <= now()
     and not exists (select 1 from public.cell_events d where d.kind = 'built' and d.x = e.x and d.y = e.y and d.at >= e.at);

-- The events of the last seven days, the newest first (at most 500). null: none of the player's characters stands there.
create or replace function public.cell_log(p_x int, p_y int)
returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.pawns p join public.characters c on c.id = p.character_id
                  where c.user_id = auth.uid() and p.x = p_x and p.y = p_y and not private.pawn_walks(p)) then
    return null;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'kind', e.kind, 'lord', c.id, 'name', c.name,
                                      'settlement', s.id, 'title', s.name, 'building', e.building) order by e.at desc, e.id desc)
    from (select * from public.cell_events v where v.x = p_x and v.y = p_y and v.at <= now() and v.at > now() - interval '7 days'
           order by v.at desc, v.id desc limit 500) e
    join public.characters c on c.id = e.character_id left join public.settlements s on s.id = e.settlement_id), '[]'::jsonb);
end $$;
revoke all on function public.cell_log(int, int) from public, anon;
grant execute on function public.cell_log(int, int) to authenticated;
