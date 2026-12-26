-- World of Rulers: banned names (rule of the author of the game, 25.12.2026): Putin in any spelling (Putyn, Puttin,
-- Pootin, Pooteen, Poutine, Poetin and the like), also inside a name, for lords, houses and settlements.
-- The spelling is reduced to a key: letters only, look-alike pairs replaced (oo/ou/oe/w -> u, ee/ea/ie/y -> i,
-- ph -> p, th -> t), repeated letters collapsed. Same as banKey and BANNED_RE of js/namerule.js and
-- supabase/functions/_shared/http.ts (change together). Errors: 'rename: banned_name'.

create or replace function private.name_banned(p text)
returns boolean language plpgsql immutable set search_path = '' as $$
declare k text := regexp_replace(lower(coalesce(p, '')), '[^a-z]', '', 'g');
begin
  k := replace(replace(k, 'ph', 'p'), 'th', 't');
  k := regexp_replace(k, 'o{2,}|ou|oe|w', 'u', 'g');
  k := regexp_replace(k, 'e{2,}|ea|ie|y', 'i', 'g');
  k := regexp_replace(k, '(.)\1+', '\1', 'g');
  return k ~ 'p[uo]t[ie]?n';
end $$;
revoke all on function private.name_banned(text) from public, anon, authenticated;

-- The name rule of 0007 now also refuses banned names (founding a settlement uses it too, 0008).
create or replace function private.name_ok(p text)
returns boolean language sql immutable set search_path = '' as $$
  select p is not null and char_length(p) between 2 and 40 and p ~ '^[A-Za-z](?:[A-Za-z]|[ ''](?=[A-Za-z]))*$'
     and not private.name_banned(p);
$$;

-- Renaming (0007, 0009): a banned new name gets its own error; a banned old name may be renamed.
create or replace function public.lord_rename(p_name text default null, p_house text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.characters;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into v from public.characters c where c.user_id = auth.uid() order by c.id limit 1 for update;
  if not found then perform private.rename_fail('no_lord'); end if;
  if p_name is null and p_house is null then perform private.rename_fail('not_needed'); end if;
  if private.name_banned(p_name) or private.name_banned(p_house) then perform private.rename_fail('banned_name'); end if;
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

create or replace function public.settlement_rename(p_id bigint, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select s.name into v_name from public.settlements s join public.characters c on c.id = s.character_id
   where s.id = p_id and c.user_id = auth.uid() for update of s;
  if not found then perform private.rename_fail('gone'); end if;
  if private.name_ok(v_name) then perform private.rename_fail('not_needed'); end if;
  if private.name_banned(p_name) then perform private.rename_fail('banned_name'); end if;
  if not private.name_ok(p_name) then perform private.rename_fail('bad_name'); end if;
  update public.settlements set name = p_name where id = p_id;
end $$;

-- The settlement page (0011_settlement_page) lets the owner rename a settlement: banned names are refused there too.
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
  if v_new <> v_name and private.name_banned(v_new) then perform private.edit_fail('banned_name'); end if;
  if char_length(v_motto) > 80 or v_motto ~ '[[:cntrl:]]' then perform private.edit_fail('bad_motto'); end if;
  update public.settlements set name = v_new, motto = v_motto where id = p_id;
end $$;
