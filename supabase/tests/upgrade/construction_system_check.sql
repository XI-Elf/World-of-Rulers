-- The upgrade of old saves by `construction_system` (M01, M02, S08): see construction_system_seed.sql.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000008' || p, true) $$;
create function pg_temp.hours(h numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (h * 3600)::float8);
begin
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; update economy.sites set starts_at = starts_at - d, ends_at = ends_at - d;
  update economy.projects set last_at = last_at - d, created_at = created_at - d; update economy.assignments set at = at - d; update economy.units set free_at = free_at - d;
  update public.cell_events set at = at - d;
end $$;
create function pg_temp.walk(p_x int, p_y int) returns text language plpgsql as $$
begin update public.pawns set x = p_x, y = p_y where character_id = (select id from public.characters where user_id = auth.uid()); return 'went'; exception when others then return sqlerrm; end $$;
do $$
declare j jsonb; q economy.places;
begin
  -- the same goods, nothing rounded; parts of pieces stay parts
  assert not exists (select 1 from public.upgrade_before o full join (select settlement_id, resource, sum(qty - reserved) qty from economy.batches group by 1, 2) n using (settlement_id, resource)
    where coalesce(o.qty, 0) <> coalesce(n.qty, 0)), 'M01 goods';
  assert not exists (select 1 from economy.goods_gaps()), 'stocks follow the batches';
  assert (select qty from public.upgrade_before where settlement_id = pg_temp.id('Home') and resource = 10) % 1000 <> 0
    and exists (select 1 from economy.batches where settlement_id = pg_temp.id('Home') and resource = 10 and fraction), 'a part of a nail is kept as it was';
  -- the finished hut: base quality, full condition, its stage from the catalogue, a pantry that took what fits
  select * into q from economy.places x where x.x = 101 and x.y = 100;
  assert q.built and q.type = 'hut1' and q.quality = 5000 and q.baseline and q.condition = 10000 and q.work_total = 36000 and q.history->0->>'fallback' = 'true', 'the old hut';
  assert (select capacity from economy.storages where x = 101 and y = 100 and class = 'pantry') = 5000000000
    and exists (select 1 from economy.batches b join economy.storages s on s.id = b.storage_id where s.x = 101 and s.y = 100 and b.resource = 3), 'its pantry took bread';
  assert (select count(*) from economy.storages where class = 'legacy') = 2, 'a service reserve for every domain';
  -- constructions begun before: the same hours, nothing reserved a second time
  assert (select count(*) from economy.sites) = 2 and not exists (select 1 from public.upgrade_sites o join economy.sites s using (id) where (o.starts_at, o.ends_at) <> (s.starts_at, s.ends_at)), 'M01 times';
  assert not exists (select 1 from economy.allocations) and not exists (select 1 from economy.projects), 'no second reserve';
  -- Away's hut: cancelled the old way (by the time left), the goods go to the service reserve
  perform pg_temp.login(2);
  delete from private.rate_limits;
  j := public.economy_do(pg_temp.id('Away'), 'cancel_build', jsonb_build_object('n', (select id from economy.sites where settlement_id = pg_temp.id('Away'))), gen_random_uuid());
  assert j->'sites' = '[]' and not exists (select 1 from economy.places where x = 203 and y = 100) and not exists (select 1 from economy.goods_gaps()), 'the old cancel';
  perform pg_temp.login(1);
  assert pg_temp.walk(110, 100) = 'pawn: busy', 'the lord still at work';
  perform pg_temp.hours(9.1); j := public.economy_settlement(pg_temp.id('Home'));
  select * into q from economy.places x where x.x = 101 and x.y = 100;
  assert q.type = 'hut2' and q.built and j->'works' ? 'hut2' and not j->'works' ? 'hut1' and (j->>'housing')::int = 20 and q.work_total = 72000
    and (select capacity from economy.storages where x = 101 and y = 100) = 10000000000, 'the old upgrade ends as begun: ' || row_to_json(q)::text;
  assert pg_temp.walk(110, 100) = 'went', 'then the lord is free';
  -- M02: the old end event once only
  assert (select count(*) from economy.works where type = 'hut2' and count = 1) = 1;
  assert (select value from economy.report() where what = 'gap') = 0, 'money';
end $$;
rollback;
