-- World of Rulers: of all buildings only the square and the market square stay (author of the game, 30.12.2026: «Оці всі
-- будівлі що ти додав самостійно. Треба прибрати. Окрім площі. Та ринкової площі.. як зі списку. Так і з гри. Ті що вже
-- побудовані»). The square in the centre is not a building row (0016: economy.plots.centre); the market square is the type
-- `market`. Every other type of economy.building_types goes, with what was built or is being built of it, the workers on
-- it and its lines in the log of a hex. Stocks, money and the ledger of the settlements are not touched. Backup: project
-- files, backups/economy-buildings-2026-12-30.json.
-- Contains DELETE, so the SQL editor may ask to confirm.

delete from economy.places where type <> 'market';
delete from economy.sites where type <> 'market';
delete from economy.works where type <> 'market';
delete from public.cell_events where building is not null and building <> 'market';
delete from economy.building_types where code <> 'market';
update economy.building_types set sort = 1 where code = 'market'; -- `sort` goes on without gaps from 1: economy.sync counts on it

-- economy_open (0021) counted the first people of a settlement from the camps and fields that are gone now. The same numbers,
-- written here: the domain feeds that many people, 20 to 100.
create or replace function public.economy_open(p_settlement bigint, p_land jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_people bigint;
begin
  if not exists (select 1 from public.settlements s where s.id = p_settlement) then perform economy.fail('gone'); end if;
  v_people := least(100, greatest(20, (coalesce((p_land->>'water')::bigint / 20 * 9000, 0) + coalesce((p_land->>'forest')::bigint / 40 * 8000, 0)
    + coalesce((p_land->>'rough')::bigint / 60 * 5000, 0) + coalesce((p_land->>'arable')::bigint / 40 * 12000, 0))::numeric * 7 / 10000));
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
