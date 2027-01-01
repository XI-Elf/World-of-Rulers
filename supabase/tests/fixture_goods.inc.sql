-- For tests written before the storages (migration construction_works): `update economy.stocks` works as before, and every town
-- has one endless storage, so a test about something else need not build one. Include inside the transaction of a test.
alter table economy.storages drop constraint storages_check;
create function pg_temp.set_stock() returns trigger language plpgsql as $$
begin
  if new.qty > old.qty then perform economy.stow(old.settlement_id, old.resource, new.qty - old.qty, 5000, 'test', true);
  elsif new.qty < old.qty then perform economy.take(old.settlement_id, old.resource, old.qty - new.qty); end if;
  return new;
end $$;
create trigger test_stock instead of update on economy.stocks for each row execute function pg_temp.set_stock();
create function pg_temp.endless() returns trigger language plpgsql as $$
begin insert into economy.storages(settlement_id, kind, capacity) values (new.settlement_id, 'general', 1000000000000000); return new; end $$;
create trigger test_endless after insert on economy.towns for each row execute function pg_temp.endless();
-- the worker of every construction becomes somebody without a name: one lord may start several
create function pg_temp.hire() returns void language plpgsql as $$
declare c economy.crew; v_id bigint;
begin
  for c in select w.* from economy.crew w join economy.units u on u.id = w.unit_id where u.character_id is not null loop
    insert into economy.units(energy, tools) select energy, tools from economy.units where id = c.unit_id returning id into v_id;
    update economy.crew set unit_id = v_id where unit_id = c.unit_id;
    update economy.units set tools = '{}' where id = c.unit_id;
  end loop;
end $$;
-- everything about works that is written with a time moves into the past
create function pg_temp.past(d interval) returns void language sql as $$
  update economy.sites set starts_at = starts_at - d, ends_at = ends_at - d, at = at - d; update economy.units set energy_at = energy_at - d;
  update economy.batches set created_at = created_at - d; update public.cell_events set at = at - d where site_id is not null; $$;
