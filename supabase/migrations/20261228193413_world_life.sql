-- World of Rulers: «Life of the world» on the start page of a signed-in player (author's choice, 28.12.2026):
-- the newest lords and the newest domains of the world. Read-only, nothing is invented: lords from characters,
-- domains from settlements. Lords are open to guests, like the rating; domains only for signed-in players,
-- like house_page (null for a guest).

create or replace function public.world_life(p_limit int default 5)
returns jsonb language sql security definer set search_path = '' stable as $$
  with n as (select least(greatest(coalesce(p_limit, 5), 1), 20) as k)
  select jsonb_build_object(
    'lords', coalesce((select jsonb_agg(l order by l.born desc, l.id desc) from (
        select c.id, c.name, c.house, c.sex, c.look, c.created_at as born
          from public.characters c order by c.created_at desc, c.id desc limit (select k from n)) l), '[]'::jsonb),
    'domains', case when auth.uid() is not null then coalesce((select jsonb_agg(d order by d.founded desc, d.id desc) from (
        select s.id, s.name, s.level, s.founded_at as founded, c.id as lord_id, c.name as lord, c.house
          from public.settlements s join public.characters c on c.id = s.character_id
         order by s.founded_at desc, s.id desc limit (select k from n)) d), '[]'::jsonb) end);
$$;
revoke all on function public.world_life(int) from public;
grant execute on function public.world_life(int) to anon, authenticated, service_role;
