-- World of Rulers: player accounts, registration limits, online counter, shared action log.
-- Same principle as Amber Tails: Supabase Auth keeps email and password; the game keeps a public
-- `players` row per account; new accounts are made only by the `signup` edge function (service role),
-- never by the browser directly. Nothing here creates players, houses or game content.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- rate limits (fixed window, as in Amber Tails 0003) ----------
create table if not exists private.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits int not null
);

create or replace function private.rate_hit(p_key text, p_window_sec int, p_max int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits int;
begin
  insert into private.rate_limits as r(key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_sec) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_sec) then now() else r.window_start end
  returning hits into v_hits;
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_max;
end $$;
revoke all on function private.rate_hit(text, int, int) from public, anon, authenticated;

-- Signup (edge function, service role only): 3 accounts per IP per hour, 60 per hour in total.
create or replace function public.signup_rate(p_ip text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.rate_hit('signup-ip:' || coalesce(p_ip, '?'), 3600, 3) then return false; end if;
  return private.rate_hit('signup-all', 3600, 60);
end $$;
revoke all on function public.signup_rate(text) from public, anon, authenticated;
grant execute on function public.signup_rate(text) to service_role;

-- ---------- players ----------
-- One row per account. `name` is the public player name (unique, case-insensitive); email stays in auth.users.
create table if not exists public.players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text check (name is null or char_length(name) between 2 and 24),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create unique index if not exists players_name_key on public.players (lower(name)) where name is not null;
create index if not exists players_last_seen on public.players (last_seen);
alter table public.players enable row level security;
-- A player reads only their own row through the API; public lists go through security definer functions.
drop policy if exists players_select_own on public.players;
create policy players_select_own on public.players for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.players from anon, authenticated;

-- Called by the signup edge function after the account is made.
create or replace function public.player_create(p_user uuid, p_name text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.players(user_id, name) values (p_user, nullif(btrim(p_name), '')) on conflict (user_id) do nothing;
  return found;
end $$;
revoke all on function public.player_create(uuid, text) from public, anon, authenticated;
grant execute on function public.player_create(uuid, text) to service_role;

-- Is this player name still free? (registration form; case-insensitive)
create or replace function public.player_name_free(p_name text)
returns boolean
language sql security definer set search_path = '' stable as $$
  select not exists (select 1 from public.players where lower(name) = lower(btrim(p_name)));
$$;
revoke all on function public.player_name_free(text) from public;
grant execute on function public.player_name_free(text) to anon, authenticated, service_role;

-- The signed-in player: "I am here". Creates the row if the account has none (account made before this table).
-- Writes at most once a minute per player.
create or replace function public.player_touch()
returns table(name text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.players(user_id) values (v_user) on conflict (user_id) do nothing;
  update public.players p set last_seen = now() where p.user_id = v_user and p.last_seen < now() - interval '60 seconds';
  return query select p.name, p.created_at from public.players p where p.user_id = v_user;
end $$;
revoke all on function public.player_touch() from public, anon;
grant execute on function public.player_touch() to authenticated;

-- Public counters for the start page: players in the game, players online (seen in the last 5 minutes).
create or replace function public.world_stats()
returns table(players bigint, online bigint)
language sql security definer set search_path = '' stable as $$
  select count(*), count(*) filter (where last_seen > now() - interval '5 minutes') from public.players;
$$;
revoke all on function public.world_stats() from public;
grant execute on function public.world_stats() to anon, authenticated, service_role;

-- ---------- shared action log ----------
-- Every player action that changes the world is one row here, in order (`id`). Every client reads the same
-- log from its last seen id, so all players see the same world. Which actions exist is decided by the game
-- design: `private.action_kinds` starts empty and an action of an unknown kind is refused.
create table if not exists private.action_kinds (
  kind text primary key check (kind ~ '^[a-z][a-z0-9_.]{1,39}$')
);

create table if not exists public.world_actions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.world_actions enable row level security; -- no policies: read and write only through the functions below
revoke all on public.world_actions from anon, authenticated;

-- A signed-in player makes an action. Validated on the server: known kind, payload object up to 2 KB,
-- 30 actions per minute per player. Returns the action id.
create or replace function public.world_act(p_kind text, p_payload jsonb default '{}'::jsonb)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_id bigint;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from private.action_kinds k where k.kind = p_kind) then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text) > 2048 then
    raise exception 'bad payload' using errcode = '22023';
  end if;
  if not private.rate_hit('act:' || v_user::text, 60, 30) then
    raise exception 'too many actions' using errcode = '54000';
  end if;
  insert into public.players(user_id) values (v_user) on conflict (user_id) do nothing;
  insert into public.world_actions(user_id, kind, payload) values (v_user, p_kind, p_payload) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.world_act(text, jsonb) from public, anon;
grant execute on function public.world_act(text, jsonb) to authenticated;

-- Everyone reads the log after a given id (up to 500 at a time). The author is shown by player name, never by account id.
create or replace function public.world_actions_since(p_after bigint default 0, p_limit int default 200)
returns table(id bigint, player text, kind text, payload jsonb, created_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select a.id, p.name, a.kind, a.payload, a.created_at
    from public.world_actions a left join public.players p on p.user_id = a.user_id
   where a.id > coalesce(p_after, 0)
   order by a.id
   limit least(greatest(coalesce(p_limit, 200), 1), 500);
$$;
revoke all on function public.world_actions_since(bigint, int) from public;
grant execute on function public.world_actions_since(bigint, int) to anon, authenticated, service_role;

-- The player deletes their own account (and with it their row and actions).
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from auth.users where id = v_user;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
