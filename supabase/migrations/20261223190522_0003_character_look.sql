-- First run of 0003 on the live database (23.12.2026, 19:05 UTC); it was run once more with comments at 19:21 (the next file).
-- Kept only so that this folder and the journal of the live database hold the same list. Safe to run twice.
alter table public.characters add column if not exists look text;
alter table public.characters drop constraint if exists characters_look_check;
alter table public.characters add constraint characters_look_check check (
  look is null or look ~ '^2[0-9a-z][0-9a-z]$');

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

drop function if exists public.my_characters();
create function public.my_characters()
returns table(id bigint, name text, house text, sex text, look text, created_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select c.id, c.name, c.house, c.sex, c.look, c.created_at from public.characters c where c.user_id = auth.uid() order by c.id;
$$;
revoke all on function public.my_characters() from public, anon;
grant execute on function public.my_characters() to authenticated;
