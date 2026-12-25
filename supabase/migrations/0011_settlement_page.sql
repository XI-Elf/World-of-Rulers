-- World of Rulers: the page of a settlement (24.12.2026, layout after the author's Lands of Lords screenshots).
-- A motto next to the name; the owner edits the name and the motto. Errors are raised as 'edit: <code>'
-- (texts: js/settlementstrings.js). Names: Latin letters A–Z with single spaces and apostrophes between them
-- (author's rule, 24.12.2026), 2 to 45 characters (a first domain is the house name + "stead", see 0008).

alter table public.settlements add column if not exists motto text not null default '';
do $$ begin
  alter table public.settlements add constraint settlements_motto_check check (char_length(motto) <= 80 and motto !~ '[[:cntrl:]]');
exception when duplicate_object then null; end $$;

create or replace function private.edit_fail(p_code text)
returns void language plpgsql set search_path = '' as $$
begin raise exception 'edit: %', p_code using errcode = '22023'; end $$;
revoke all on function private.edit_fail(text) from public, anon, authenticated;

-- One settlement for its page, or null. Signed-in players read it, like the map. Account ids are never returned.
create or replace function public.settlement_get(p_id bigint)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'id', s.id, 'name', s.name, 'motto', s.motto, 'x', s.x, 'y', s.y, 'level', s.level, 'founded_at', s.founded_at,
    'land', s.land, 'runs', s.runs, 'lord_id', c.id, 'lord', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
    'mine', coalesce(c.user_id = auth.uid(), false))
  from public.settlements s join public.characters c on c.id = s.character_id where s.id = p_id;
$$;

-- The owner changes the name and the motto of their settlement. An unchanged name is kept as it is.
create or replace function public.settlement_edit(p_id bigint, p_name text, p_motto text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text; v_new text := btrim(coalesce(p_name, '')); v_motto text := btrim(coalesce(p_motto, ''));
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select s.name into v_name from public.settlements s join public.characters c on c.id = s.character_id
   where s.id = p_id and c.user_id = auth.uid() for update of s;
  if not found then perform private.edit_fail('gone'); end if;
  if not private.rate_hit('edit:' || auth.uid()::text, 60, 10) then raise exception 'too many' using errcode = '22023'; end if;
  if v_new <> v_name and not (char_length(v_new) between 2 and 45 and v_new ~ '^[A-Za-z](?:[A-Za-z]|[ ''](?=[A-Za-z]))*$') then
    perform private.edit_fail('bad_name');
  end if;
  if char_length(v_motto) > 80 or v_motto ~ '[[:cntrl:]]' then perform private.edit_fail('bad_motto'); end if;
  update public.settlements set name = v_new, motto = v_motto where id = p_id;
end $$;

revoke all on function public.settlement_get(bigint), public.settlement_edit(bigint, text, text) from public, anon;
grant execute on function public.settlement_get(bigint), public.settlement_edit(bigint, text, text) to authenticated;
