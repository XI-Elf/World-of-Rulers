-- World of Rulers: names in Latin letters (rule of the author of the game, 24.12.2026) and renaming.
-- New names are checked by the edge functions (LATIN_NAME_RE of supabase/functions/_shared/http.ts and js/namerule.js).
-- A lord, a house or a settlement whose name was made before the rule and breaks it may be renamed by its owner,
-- once: after that the name fits the rule and renaming is refused. Errors are raised as 'rename: <code>'.

create or replace function private.name_ok(p text)
returns boolean language sql immutable set search_path = '' as $$
  select p is not null and char_length(p) between 2 and 40 and p ~ '^[A-Za-z](?:[A-Za-z]|[ ''](?=[A-Za-z]))*$';
$$;

create or replace function private.rename_fail(p_code text)
returns void language plpgsql set search_path = '' as $$
begin raise exception 'rename: %', p_code using errcode = '22023'; end $$;

-- The signed-in player's lord: a new name and/or house. null keeps that part; a part that already fits cannot change.
create or replace function public.lord_rename(p_name text default null, p_house text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.characters;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into v from public.characters c where c.user_id = auth.uid() order by c.id limit 1 for update;
  if not found then perform private.rename_fail('no_lord'); end if;
  if p_name is null and p_house is null then perform private.rename_fail('not_needed'); end if;
  if p_name is not null then
    if private.name_ok(v.name) then perform private.rename_fail('not_needed'); end if;
    if not private.name_ok(p_name) then perform private.rename_fail('bad_char_name'); end if;
  end if;
  if p_house is not null then
    if private.name_ok(v.house) then perform private.rename_fail('not_needed'); end if;
    if not private.name_ok(p_house) then perform private.rename_fail('bad_house'); end if;
  end if;
  update public.characters set name = coalesce(p_name, name), house = coalesce(p_house, house) where id = v.id;
end $$;

-- A settlement of the signed-in player's lord: a new name.
create or replace function public.settlement_rename(p_id bigint, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select s.name into v_name from public.settlements s join public.characters c on c.id = s.character_id
   where s.id = p_id and c.user_id = auth.uid() for update of s;
  if not found then perform private.rename_fail('gone'); end if;
  if private.name_ok(v_name) then perform private.rename_fail('not_needed'); end if;
  if not private.name_ok(p_name) then perform private.rename_fail('bad_name'); end if;
  update public.settlements set name = p_name where id = p_id;
end $$;

revoke all on function private.name_ok(text), private.rename_fail(text) from public, anon, authenticated;
revoke all on function public.lord_rename(text, text), public.settlement_rename(bigint, text) from public, anon;
grant execute on function public.lord_rename(text, text), public.settlement_rename(bigint, text) to authenticated;
