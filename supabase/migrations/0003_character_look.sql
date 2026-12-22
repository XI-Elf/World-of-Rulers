-- World of Rulers: looks of a character (lord). The player chooses only the sex; the rest is a random roll,
-- repeated as often as they like. The looks are a short code (js/lordlook.js): version, then one sign per trait.
-- The check is LOOK_RE of js/lordlook.js; the 19th sign is the beard, always 0 for a woman.
alter table public.characters add column if not exists look text;
alter table public.characters drop constraint if exists characters_look_check;
alter table public.characters add constraint characters_look_check check (
  look is null or (look ~ '^1[0-7][0-9a-z]{4}[0-6][0-9a-z]{9}[0-7][0-8][0-5][0-6]$' and (sex = 'm' or substr(look, 19, 1) = '0')));

-- One more parameter: the old version is dropped, otherwise both would match a call without p_look.
drop function if exists public.character_create(uuid, text, text, text);
create or replace function public.character_create(p_user uuid, p_name text, p_house text, p_sex text, p_look text default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  insert into public.characters(user_id, name, house, sex, look)
    values (p_user, btrim(p_name), btrim(p_house), p_sex, p_look) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.character_create(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.character_create(uuid, text, text, text, text) to service_role;

-- The signed-in player's characters, now with looks (a changed result needs drop and create).
drop function if exists public.my_characters();
create function public.my_characters()
returns table(id bigint, name text, house text, sex text, look text, created_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select c.id, c.name, c.house, c.sex, c.look, c.created_at from public.characters c where c.user_id = auth.uid() order by c.id;
$$;
revoke all on function public.my_characters() from public, anon;
grant execute on function public.my_characters() to authenticated;
