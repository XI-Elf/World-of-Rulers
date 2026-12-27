-- World of Rulers: a player whose lord, house or settlement still has a name made before the name rules
-- (Latin letters, 0007; banned names, 0012) cannot act in the game until they rename (tester's report, 26.12.2026).
-- The check sits on the tables, so it holds whichever function or edge function writes:
--   world_actions (every pawn move, march, stop and world_act), settlements (founding), forum topics and posts,
--   mail written by a player and answers to offers, economy.commands (every economy_do).
-- Renaming itself (lord_rename, settlement_rename, settlement_edit) and reading stay open. Error: 'rename: required'.

-- A settlement's name: 2 to 45 letters (a first domain is the house + "stead", 0008), same alphabet rule, not banned.
create or replace function private.settlement_name_ok(p text)
returns boolean language sql immutable set search_path = '' as $$
  select p is not null and char_length(p) between 2 and 45 and p ~ '^[A-Za-z](?:[A-Za-z]|[ ''](?=[A-Za-z]))*$'
     and not private.name_banned(p);
$$;

-- Are all names of this player's lords, houses and settlements fine?
create or replace function private.names_fine(p_user uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select not exists (select 1 from public.characters c where c.user_id = p_user and (not private.name_ok(c.name) or not private.name_ok(c.house)))
     and not exists (select 1 from public.settlements s join public.characters c on c.id = s.character_id
                      where c.user_id = p_user and not private.settlement_name_ok(s.name));
$$;

create or replace function private.require_names(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is not null and not private.names_fine(p_user) then
    raise exception 'rename: required' using errcode = '22023';
  end if;
end $$;

create or replace function private.require_names_of(p_character bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_names((select c.user_id from public.characters c where c.id = p_character));
end $$;

revoke all on function private.settlement_name_ok(text), private.names_fine(uuid), private.require_names(uuid),
  private.require_names_of(bigint) from public, anon, authenticated;

-- For the site: may the signed-in player play? The start page shows the rename form when not.
create or replace function public.my_names_fine()
returns boolean language sql security definer set search_path = '' stable as $$
  select auth.uid() is null or private.names_fine(auth.uid());
$$;
revoke all on function public.my_names_fine() from public, anon;
grant execute on function public.my_names_fine() to authenticated;

-- ---------- the gates ----------
create or replace function private.gate_by_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.require_names(new.user_id); return new; end $$;

create or replace function private.gate_settlement()
returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.require_names_of(new.founder_id); return new; end $$;

create or replace function private.gate_forum_edit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.body is distinct from old.body and new.removed_at is null then perform private.require_names(new.user_id); end if;
  return new;
end $$;

create or replace function private.gate_mail()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not new.from_game then perform private.require_names_of(new.sender_id); end if;
  elsif new.offer_state is distinct from old.offer_state then
    perform private.require_names_of(new.recipient_id);
  end if;
  return new;
end $$;

revoke all on function private.gate_by_user(), private.gate_settlement(), private.gate_forum_edit(), private.gate_mail()
  from public, anon, authenticated;

drop trigger if exists names_gate on public.world_actions;
create trigger names_gate before insert on public.world_actions for each row execute function private.gate_by_user();
drop trigger if exists names_gate on public.forum_topics;
create trigger names_gate before insert on public.forum_topics for each row execute function private.gate_by_user();
drop trigger if exists names_gate on public.forum_posts;
create trigger names_gate before insert on public.forum_posts for each row execute function private.gate_by_user();
drop trigger if exists names_gate_edit on public.forum_posts;
create trigger names_gate_edit before update of body on public.forum_posts for each row execute function private.gate_forum_edit();
drop trigger if exists names_gate on public.settlements;
create trigger names_gate before insert on public.settlements for each row execute function private.gate_settlement();
drop trigger if exists names_gate on public.mail;
create trigger names_gate before insert or update of offer_state on public.mail for each row execute function private.gate_mail();
drop trigger if exists names_gate on economy.commands;
create trigger names_gate before insert on economy.commands for each row execute function private.gate_by_user();
