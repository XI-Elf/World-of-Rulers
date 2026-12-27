-- World of Rulers: the registration form also makes the player's first character (name, house, sex),
-- and a player may sign in with their player name instead of email (the email never leaves the server).
-- Player and character names: 2 to 40 characters, like the fields of the registration form.

alter table public.players drop constraint if exists players_name_check;
alter table public.players add constraint players_name_check check (name is null or char_length(name) between 2 and 40);

-- Characters belong to accounts. The house is the name the player gives it; nothing is made in advance.
create table if not exists public.characters (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  house text not null check (char_length(house) between 2 and 40),
  sex text not null check (sex in ('m', 'f')),
  created_at timestamptz not null default now()
);
create index if not exists characters_user on public.characters (user_id);
alter table public.characters enable row level security;
drop policy if exists characters_select_own on public.characters;
create policy characters_select_own on public.characters for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.characters from anon, authenticated;

-- Called by the signup edge function: the first character of a new account.
create or replace function public.character_create(p_user uuid, p_name text, p_house text, p_sex text)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  insert into public.characters(user_id, name, house, sex) values (p_user, btrim(p_name), btrim(p_house), p_sex) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.character_create(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.character_create(uuid, text, text, text) to service_role;

-- The signed-in player's characters.
create or replace function public.my_characters()
returns table(id bigint, name text, house text, sex text, created_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select c.id, c.name, c.house, c.sex, c.created_at from public.characters c where c.user_id = auth.uid() order by c.id;
$$;
revoke all on function public.my_characters() from public, anon;
grant execute on function public.my_characters() to authenticated;

-- Sign-in by player name: the signin edge function (service role only) finds the email here.
create or replace function public.login_email(p_name text)
returns text
language sql security definer set search_path = '' stable as $$
  select u.email from public.players p join auth.users u on u.id = p.user_id
   where lower(p.name) = lower(btrim(p_name)) limit 1;
$$;
revoke all on function public.login_email(text) from public, anon, authenticated;
grant execute on function public.login_email(text) to service_role;

-- Sign-in attempts through the signin edge function: 20 per minute per IP.
create or replace function public.login_rate(p_ip text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  return private.rate_hit('login-ip:' || coalesce(p_ip, '?'), 60, 20);
end $$;
revoke all on function public.login_rate(text) from public, anon, authenticated;
grant execute on function public.login_rate(text) to service_role;
