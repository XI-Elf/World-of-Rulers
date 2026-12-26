-- World of Rulers: settlements of different players with the same name (letter case does not matter) are namesakes
-- with a nominal title, «brother city» or «frenemy city», rolled at random 50/50 when the second one gets the name
-- (founding or renaming). Rule of the author of the game, 24.12.2026. The title will raise or lower the mood
-- of the people once the game has mood; for now it is only shown on the settlement's page.

create table if not exists public.settlement_twins (
  a bigint not null references public.settlements(id) on delete cascade, -- the smaller id of the pair
  b bigint not null references public.settlements(id) on delete cascade,
  kind text not null check (kind in ('brother', 'frenemy')),
  made_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index if not exists settlement_twins_b on public.settlement_twins (b);
alter table public.settlement_twins enable row level security; -- no policies: read through settlements_map
revoke all on public.settlement_twins from anon, authenticated;

create index if not exists settlements_name_lower on public.settlements (lower(name));

-- A new name: the old pairs of this settlement end, new ones are rolled with namesakes of other players.
create or replace function private.settlement_twins_roll()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if tg_op = 'UPDATE' and lower(old.name) = lower(new.name) then return new; end if;
  delete from public.settlement_twins where a = new.id or b = new.id;
  select c.user_id into v_user from public.characters c where c.id = new.character_id;
  insert into public.settlement_twins(a, b, kind)
  select least(new.id, s.id), greatest(new.id, s.id), case when random() < 0.5 then 'brother' else 'frenemy' end
    from public.settlements s join public.characters c on c.id = s.character_id
   where lower(s.name) = lower(new.name) and s.id <> new.id and c.user_id is distinct from v_user
  on conflict do nothing;
  return new;
end $$;
revoke all on function private.settlement_twins_roll() from public, anon, authenticated;

drop trigger if exists settlements_twins on public.settlements;
create trigger settlements_twins after insert or update of name on public.settlements
  for each row execute function private.settlement_twins_roll();

-- settlements_map of 0006 with the namesakes of each settlement: [{ id, name, x, y, kind, house }].
create or replace function public.settlements_map(p_x int default null, p_y int default null, p_r int default null)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'total', (select count(*) from public.settlements),
    'settlements', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'x', s.x, 'y', s.y, 'level', s.level, 'founded_at', s.founded_at, 'land', s.land, 'runs', s.runs,
        'lord_id', c.id, 'lord', c.name, 'house', c.house, 'mine', coalesce(c.user_id = auth.uid(), false),
        'twins', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'x', o.x, 'y', o.y, 'kind', t.kind, 'house', oc.house) order by o.id), '[]'::jsonb)
                    from public.settlement_twins t
                    join public.settlements o on o.id = case when t.a = s.id then t.b else t.a end
                    join public.characters oc on oc.id = o.character_id
                   where t.a = s.id or t.b = s.id)) order by s.id)
      from public.settlements s join public.characters c on c.id = s.character_id
     where p_x is null or p_y is null or p_r is null
        or (s.x between p_x - p_r and p_x + p_r and private.cell_distance(s.x, s.y, p_x, p_y) <= p_r)), '[]'::jsonb));
$$;
revoke all on function public.settlements_map(int, int, int) from public, anon;
grant execute on function public.settlements_map(int, int, int) to authenticated;
