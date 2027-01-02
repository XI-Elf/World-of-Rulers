-- For tests written before the storages (migrations construction_works, shared_storage): `update economy.stocks` works as before,
-- and the space of a settlement has no end, so a test about something else need not build a storage. The setting `test.space`:
-- empty — no end, 'true' — as in the game, a number — so many billionths of m³. Include inside the transaction of a test.
alter function economy.space(bigint) rename to space_true;
create function economy.space(p_id bigint) returns bigint language sql stable as $$
  select case coalesce(current_setting('test.space', true), '') when '' then 1000000000000000 when 'true' then economy.space_true(p_id) else current_setting('test.space')::bigint end $$;
revoke all on function economy.space(bigint) from public;
create function pg_temp.set_stock() returns trigger language plpgsql as $$
begin
  if new.qty > old.qty then perform economy.stow(old.settlement_id, old.resource, new.qty - old.qty, 5000, 'test', true);
  elsif new.qty < old.qty then perform economy.take(old.settlement_id, old.resource, old.qty - new.qty); end if;
  return new;
end $$;
create trigger test_stock instead of update on economy.stocks for each row execute function pg_temp.set_stock();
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
