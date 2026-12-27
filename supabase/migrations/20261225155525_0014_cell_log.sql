-- World of Rulers: the log of a cell (request of the author of the game, 25.12.2026, sample — Lands of Lords).
-- What happened on the cell, the newest first: who arrived, who founded a settlement. A player reads it only while one of
-- their own characters stands on the cell.
-- Nothing runs in the background: the arrival of a walking pawn is written at once with the time it will come true, and
-- cell_log shows only what has already happened. Triggers write the log, so the functions of 0006 and 0013 stay as they are.

create table if not exists public.cell_events (
  id bigint generated always as identity primary key,
  x int not null,
  y int not null,
  at timestamptz not null default now(),
  kind text not null check (kind in ('arrive', 'found')),
  character_id bigint not null references public.characters(id) on delete cascade,
  settlement_id bigint references public.settlements(id) on delete cascade
);
create index if not exists cell_events_cell on public.cell_events (y, x, at desc);
create index if not exists cell_events_character on public.cell_events (character_id, at);
create index if not exists cell_events_settlement on public.cell_events (settlement_id);

alter table public.cell_events enable row level security; -- no policies: only through cell_log
revoke all on public.cell_events from anon, authenticated;

-- Pawns: the first appearance, a walk (its arrival, ahead of time) and a cancelled walk (the arrival is where it stopped).
create or replace function private.pawn_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_at timestamptz := now();
begin
  if tg_op = 'UPDATE' then
    if new.arrives_at is not distinct from old.arrives_at then return null; end if; -- another place in the same cell
    if private.pawn_walks(old) then
      delete from public.cell_events e where e.character_id = new.character_id and e.kind = 'arrive' and e.at > now();
    end if;
    if new.path <> '' then v_at := new.arrives_at;
    elsif not private.pawn_walks(old) or (new.x = old.from_x and new.y = old.from_y) then return null; end if; -- has not left the cell
  end if;
  insert into public.cell_events(x, y, at, kind, character_id) values (new.x, new.y, v_at, 'arrive', new.character_id);
  return null;
end $$;
create or replace trigger pawns_event after insert or update on public.pawns for each row execute function private.pawn_event();

create or replace function private.settlement_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.founder_id is not null then
    insert into public.cell_events(x, y, at, kind, character_id, settlement_id) values (new.x, new.y, new.founded_at, 'found', new.founder_id, new.id);
  end if;
  return null;
end $$;
create or replace trigger settlements_event after insert on public.settlements for each row execute function private.settlement_event();
revoke all on function private.pawn_event(), private.settlement_event() from public, anon, authenticated;

-- What is known about the time before this log: foundings and the last walk of every pawn.
insert into public.cell_events(x, y, at, kind, character_id, settlement_id)
  select s.x, s.y, s.founded_at, 'found', s.founder_id, s.id from public.settlements s
   where s.founder_id is not null and not exists (select 1 from public.cell_events e where e.settlement_id = s.id);
insert into public.cell_events(x, y, at, kind, character_id)
  select p.x, p.y, p.arrives_at, 'arrive', p.character_id from public.pawns p
   where p.path <> '' and not exists (select 1 from public.cell_events e where e.character_id = p.character_id and e.kind = 'arrive');

-- The last 50 events of a cell. null: none of the player's characters stands there.
create or replace function public.cell_log(p_x int, p_y int)
returns jsonb language plpgsql security definer set search_path = '' stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.pawns p join public.characters c on c.id = p.character_id
                  where c.user_id = auth.uid() and p.x = p_x and p.y = p_y and not private.pawn_walks(p)) then
    return null;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', e.at, 'kind', e.kind, 'lord', c.id, 'name', c.name,
                                      'settlement', s.id, 'title', s.name) order by e.at desc, e.id desc)
    from (select * from public.cell_events v where v.x = p_x and v.y = p_y and v.at <= now() order by v.at desc, v.id desc limit 50) e
    join public.characters c on c.id = e.character_id left join public.settlements s on s.id = e.settlement_id), '[]'::jsonb);
end $$;
revoke all on function public.cell_log(int, int) from public, anon;
grant execute on function public.cell_log(int, int) to authenticated;
