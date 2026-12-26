-- World of Rulers: the game builds nothing by itself (author of the game, 26.12.2026: «Не створюй споруди самостійно,
-- ті що зараз є прибери. Залишається тільки площа»). Until now economy_open (0015) gave a new settlement fields, a fishing
-- camp, a pasture, a mill, a bakery and houses, and economy_ground (0016) put them on hexes. Now a settlement opens with its
-- people, money and stocks and no buildings: only the square in the centre, which is not a building row. Everything else
-- is built by the lord. The buildings made so far by economy_open are removed (backup: project files,
-- backups/economy-buildings-2026-12-26.json).

create or replace function public.economy_open(p_settlement bigint, p_land jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_people bigint;
begin
  if not exists (select 1 from public.settlements s where s.id = p_settlement) then perform economy.fail('gone'); end if;
  select least(100, greatest(20, sum((p_land->>bt.land)::bigint / bt.cells * bt.out_qty) * 7 / 10000)) into v_people
    from economy.building_types bt where bt.code in ('field', 'fishery', 'hunter', 'pasture');
  insert into economy.towns(settlement_id, day, land, cash, wealth, persons, purse, builders)
    values (p_settlement, economy.day_at(now()), p_land, 1500000000, 500000000, v_people * 1000, 60000000, 4) on conflict (settlement_id) do nothing;
  if not found then return; end if;
  insert into economy.ledger(settlement_id, reason, delta) values (p_settlement, 'grant', 1500000000);
  insert into economy.stocks(settlement_id, resource, qty)
    select p_settlement, r.id, case r.code when 'bread' then v_people * 15000
      when 'timber' then 400000 when 'stone' then 100000 when 'tools' then 10000 else 0 end from economy.resources r;
end $$;
revoke all on function public.economy_open(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.economy_open(bigint, jsonb) to service_role;

-- The buildings already made by the game: all of them, except a market square (none so far). Workers go with them.
delete from economy.places where type <> 'market' and site_id is null;
delete from economy.works where type <> 'market';
