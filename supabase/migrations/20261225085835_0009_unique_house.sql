-- World of Rulers: house names (the lord's surname) are unique between players; lords' first names may repeat
-- (rule of the author of the game, 24.12.2026). Letter case does not matter: "Stark" and "stark" are one house.
-- Several characters of the same player may share their house. Existing houses are all different already.

create index if not exists characters_house_lower on public.characters (lower(house));

-- Is the house held by another player? Takes a lock on the name until the end of the transaction,
-- so two players cannot take the same new house at the same moment.
create or replace function private.house_taken(p_house text, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('house:' || lower(btrim(p_house))));
  return exists (select 1 from public.characters c where lower(c.house) = lower(btrim(p_house)) and c.user_id is distinct from p_user);
end $$;
revoke all on function private.house_taken(text, uuid) from public, anon, authenticated;

-- For the signup function: a quick answer before the account is made.
create or replace function public.house_free(p_house text)
returns boolean language sql security definer set search_path = '' stable as $$
  select not exists (select 1 from public.characters c where lower(c.house) = lower(btrim(p_house)));
$$;
revoke all on function public.house_free(text) from public, anon, authenticated;
grant execute on function public.house_free(text) to service_role;

create or replace function public.character_create(p_user uuid, p_name text, p_house text, p_sex text, p_look text default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  if private.house_taken(p_house, p_user) then raise exception 'house_taken' using errcode = '23505'; end if;
  insert into public.characters(user_id, name, house, sex, look)
    values (p_user, btrim(p_name), btrim(p_house), p_sex, p_look) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.character_create(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.character_create(uuid, text, text, text, text) to service_role;

-- Renaming (0007) also keeps houses unique.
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
    if private.house_taken(p_house, auth.uid()) then perform private.rename_fail('house_taken'); end if;
  end if;
  update public.characters set name = coalesce(p_name, name), house = coalesce(p_house, house) where id = v.id;
end $$;
