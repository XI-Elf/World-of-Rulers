-- World of Rulers: the first domain of a lord is always named after the house + "stead" (rule of the author of the game,
-- 24.12.2026), e.g. house Arvel -> "Arvelstead". The player does not type it; later settlements are named by the player.
-- "First" = the lord has never founded a settlement. A house may be 40 letters long, so a settlement name may be 45.

alter table public.settlements drop constraint if exists settlements_name_check;
alter table public.settlements add constraint settlements_name_check check (char_length(name) between 2 and 45);

-- Name of the lord's first domain, or null when the lord has already founded one.
create or replace function private.first_domain_name(p_lord bigint)
returns text language sql security definer set search_path = '' stable as $$
  select c.house || 'stead' from public.characters c
   where c.id = p_lord and not exists (select 1 from public.settlements s where s.founder_id = p_lord);
$$;
revoke all on function private.first_domain_name(bigint) from public, anon, authenticated;

-- Step 2 of founding (0006), now with the first domain's name set here; other names must fit the name rule (0007).
create or replace function public.settlement_found(p_user uuid, p_x int, p_y int, p_name text, p_runs jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_lord bigint; v_id bigint; v_land int; v_name text;
begin
  perform pg_advisory_xact_lock(hashtext('settlements')); -- foundings go one by one: limits and distances stay true
  v_lord := private.settle_check(p_user, p_x, p_y);
  v_name := private.first_domain_name(v_lord);
  if v_name is null then
    v_name := btrim(coalesce(p_name, ''));
    if not private.name_ok(v_name) then perform private.settle_fail('bad_name'); end if;
  end if;
  select sum((r->>2)::int - (r->>1)::int + 1) into v_land from jsonb_array_elements(p_runs) r where (r->>3)::int = 0;
  if v_land is null or v_land > 2000 or not exists (
    select 1 from jsonb_array_elements(p_runs) r where (r->>0)::int = p_y and (r->>3)::int = 0 and p_x between (r->>1)::int and (r->>2)::int) then
    raise exception 'bad domain' using errcode = '22023';
  end if;
  insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
    values (v_lord, v_lord, v_name, p_x, p_y, v_land, p_runs) returning id into v_id;
  begin
    insert into public.domain_cells(x, y, settlement_id, water)
      select gx, (r->>0)::int, v_id, (r->>3)::int = 1
        from jsonb_array_elements(p_runs) r, generate_series((r->>1)::int, (r->>2)::int) gx;
  exception when unique_violation then perform private.settle_fail('busy');
  end;
  return v_id;
end $$;
revoke all on function public.settlement_found(uuid, int, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.settlement_found(uuid, int, int, text, jsonb) to service_role;

-- What the signed-in player's lord may do (0006) + first_name: the name the first domain will get, or null.
create or replace function public.settlement_me()
returns jsonb language plpgsql security definer set search_path = '' stable as $$
declare v_lord bigint;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  v_lord := private.settle_lord(auth.uid());
  return jsonb_build_object('lord', v_lord is not null,
    'count', (select count(*) from public.settlements s where s.character_id = v_lord),
    'limit', private.settlement_limit(v_lord),
    'next_at', (select max(s.founded_at) + interval '24 hours' from public.settlements s where s.founder_id = v_lord),
    'first_name', private.first_domain_name(v_lord));
end $$;
revoke all on function public.settlement_me() from public, anon;
grant execute on function public.settlement_me() to authenticated;
