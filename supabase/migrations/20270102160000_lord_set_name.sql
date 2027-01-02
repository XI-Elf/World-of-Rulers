-- World of Rulers: the player changes their lord's first name at will (author, 02.01.2027: the pencil in the lord menu,
-- js/usermenu.js). Same rule as for new names (Latin letters, spaces and apostrophes between them, 2–40 characters),
-- banned names refused; first names may repeat between players (author, 24.12.2026), so no uniqueness check.
-- The house (surname) is not changed here. Errors 'rename: <code>' (js/account.js).
create or replace function public.lord_set_name(p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.characters;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into v from public.characters c where c.user_id = auth.uid() order by c.id limit 1 for update;
  if not found then perform private.rename_fail('no_lord'); end if;
  if private.name_banned(p_name) then perform private.rename_fail('banned_name'); end if;
  if not private.name_ok(p_name) then perform private.rename_fail('bad_char_name'); end if;
  if p_name = v.name then return; end if;
  update public.characters set name = p_name where id = v.id;
end $$;
revoke all on function public.lord_set_name(text) from public, anon;
grant execute on function public.lord_set_name(text) to authenticated;
