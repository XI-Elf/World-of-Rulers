-- Checks for the migration `felling`: building on a hex with trees fells them first and brings their wood (docs/felling.md).
\set ON_ERROR_STOP 1
begin;
\ir fixture_goods.inc.sql
select set_config('test.space', 'true', true); -- here the space is what is checked
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000081', 'f1@test');
insert into public.characters(user_id, name, house, sex, look) values ('00000000-0000-0000-0000-000000000081', 'Fen', 'Ash', 'f', '2aa');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, 'Wood', 100, 100, 1077, '[]' from public.characters c where c.name = 'Fen';
create function pg_temp.home() returns bigint language sql as $$ select id from public.settlements where name = 'Wood' $$;
create function pg_temp.lord() returns bigint language sql as $$ select id from public.characters where user_id = auth.uid() $$;
create function pg_temp.hours(h numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (h * 3600)::float8);
begin
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; perform pg_temp.past(d);
end $$;
create function pg_temp.stand(p_x int, p_y int) returns void language sql as $$
  insert into public.pawns(character_id, x, y) values (pg_temp.lord(), p_x, p_y) on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null $$;
create function pg_temp.act(p_action text, p_args jsonb) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.home(), p_action, p_args, gen_random_uuid()); end $$;
create function pg_temp.at(p_type text, p_x int, p_y int) returns jsonb language sql as $$ select jsonb_build_object('type', p_type, 'x', p_x, 'y', p_y) $$;
create function pg_temp.all_of(p text) returns numeric language sql as $$ select coalesce(sum(b.qty), 0) / 1000.0 from economy.batches b join economy.resources r on r.id = b.resource where b.settlement_id = pg_temp.home() and r.code = p $$;
create function pg_temp.fresh() returns void language sql as $$ update economy.units set energy = 120000, tools = '{300000}' $$;
create function pg_temp.sound(p text) returns void language plpgsql as $$
begin assert not exists (select 1 from economy.audit()), p || ': ' || (select string_agg(v, '; ') from economy.audit() v); end $$;

do $$
declare j jsonb; v_home bigint := pg_temp.home(); v_site bigint; v_q int; v_t0 numeric;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
  insert into public.domain_cells(x, y, settlement_id) select gx, gy, v_home from generate_series(90, 110) gx, generate_series(90, 110) gy;
  perform public.economy_open(v_home, '{"arable":300,"forest":140,"rough":0,"water":0,"stone":0,"iron":0}');
  perform public.economy_ground(v_home, (select jsonb_agg(jsonb_build_array(90 + i, 90, repeat('2', 21))) from generate_series(0, 20) i));
  assert (public.economy_hex(104, 100)->'trees') = 'null', 'not known yet';

  -- the function `economy` sends the trees once: an oak hex, a birch hex, a bad row; every other hex has none
  perform public.economy_trees(v_home, '[[104, 100, {"sp":"oak","stage":4,"dead":false,"n":2,"good":"timber","wood":150000,"q":4550,"work":36000}],
    [106, 100, {"sp":"birch","stage":5,"dead":false,"n":3,"good":"birch_timber","wood":400000,"q":6000,"work":18000}], [107, 100, {"sp":"elm","n":1,"good":"elm","wood":1,"q":1,"work":60}],
    [100, 100, {"sp":"pine","stage":2,"dead":false,"n":1,"good":"pine_timber","wood":5000,"q":5000,"work":600}]]');
  assert public.economy_hex(104, 100)->'trees'->>'sp' = 'oak' and public.economy_hex(105, 100)->'trees' = '{}' and public.economy_hex(107, 100)->'trees' = '{}'
    and public.economy_hex(100, 100)->'trees' = '{}', 'trees of the domain; none on the square';
  assert not (public.economy_hex(104, 100)->'trees' ? 'n'), 'no count of trees is kept';
  perform public.economy_trees(v_home, '[[104, 100, {"sp":"pine","stage":1,"dead":false,"n":1,"good":"pine_timber","wood":0,"q":0,"work":60}]]');
  assert public.economy_hex(104, 100)->'trees'->>'sp' = 'oak', 'once';
  -- either a building or trees: the central square's pines are felled at once, with their wood (migration trees_under_buildings)
  assert (select felled from economy.plots where x = 100 and y = 100) and pg_temp.all_of('pine_timber') = 5
    and exists (select 1 from economy.batches b where b.settlement_id = v_home and b.resource = 12 and b.source = 'felled' and b.quality = 5000), 'the square: felled, 5 pine wood';
  assert economy.felling((select g from economy.plots g where g.x = 104 and g.y = 100)) = '{"n": 60, "job": "felling", "level": 10}', 'the work: its seconds';
  assert (select count(*) from jsonb_array_elements(economy.recipe('[{"job":"felling","n":60.1,"level":10}]')) e where (e->>'work')::int = 36060 and (e->>'level')::int = 10 and (e->>'min')::int = 0) = 1, 'whole seconds';

  -- an open storage on the oaks: felling first (10 hours), then the earthworks
  v_t0 := pg_temp.all_of('timber');
  perform pg_temp.stand(104, 100); j := pg_temp.act('build', pg_temp.at('yard', 104, 100));
  select id into v_site from economy.sites where settlement_id = v_home;
  assert (select array_agg(job order by seq) from economy.jobs where site_id = v_site) = '{felling,earthworks}'
    and (select work from economy.jobs where site_id = v_site and seq = 1) = 36000, 'felling comes first';
  assert (select skills->>'felling' from economy.units where character_id = pg_temp.lord()) = '50', 'the lord may fell';
  assert (select wood->>'good' from economy.sites where id = v_site) = 'timber', 'the wood is waiting';
  perform pg_temp.sound('begun');

  perform pg_temp.hours(3); perform economy.sync(v_home);
  assert pg_temp.all_of('timber') = v_t0 and (select trees->>'sp' from economy.plots where x = 104 and y = 100) = 'oak', 'not yet';
  -- cancelled before the trees are down: they stay
  perform pg_temp.act('cancel_build', jsonb_build_object('n', v_site));
  assert not (select felled from economy.plots where x = 104 and y = 100) and public.economy_hex(104, 100)->'trees'->>'sp' = 'oak', 'the trees stay';
  perform pg_temp.sound('cancelled');

  -- again, to the end: 10 hours of felling with a rest (20 h of strength at most, 80 % → 20 %), then 110 minutes of earthworks
  perform pg_temp.fresh(); perform pg_temp.act('build', pg_temp.at('yard', 104, 100)); select id into v_site from economy.sites where settlement_id = v_home;
  perform pg_temp.hours(10.1); perform economy.sync(v_home);
  assert (select felled from economy.plots where x = 104 and y = 100) and pg_temp.all_of('timber') = v_t0 + 150, 'the wood has come: ' || pg_temp.all_of('timber');
  assert (select sum(b.qty) from economy.batches b where b.settlement_id = v_home and b.resource = 6 and b.source in ('felled', 'outside') and b.quality = 4550) = 150000
    and exists (select 1 from economy.batches b where b.settlement_id = v_home and b.source = 'felled' and b.resource = 6 and b.qty = 95000), 'of the quality of the trees; 100 m³ of space less the 5 of the square''s pines, the rest outside';
  assert public.economy_hex(104, 100)->'trees' = '{}' and public.felled_map() @> '[[104, 100], [100, 100]]' and jsonb_array_length(public.felled_map()) = 2 and public.felled_map(104, 100, 1) = '[[104, 100]]' and public.felled_map(50, 50, 3) = '[]', 'gone from the map';
  perform pg_temp.sound('felled');
  perform pg_temp.hours(3); perform economy.sync(v_home);
  assert not exists (select 1 from economy.sites where settlement_id = v_home) and exists (select 1 from economy.places where x = 104 and y = 100 and type = 'yard' and site_id is null), 'built';
  assert not exists (select 1 from economy.places q, jsonb_array_elements(q.made) e where e->>'job' = 'felling'), 'felling is not part of the building';
  select quality into v_q from economy.places where x = 104 and y = 100;
  assert v_q = (select quality from economy.history where op = 'build' and done), 'quality by the building works only';
  assert (select count(*) from economy.batches where source in ('felled', 'outside') and quality = 4550) = 2, 'once';
  perform pg_temp.sound('built');

  -- birches: their own wood; what does not fit lies outside
  perform pg_temp.fresh(); perform pg_temp.stand(106, 100); perform pg_temp.act('build', pg_temp.at('square', 106, 100));
  perform pg_temp.hours(5.1); perform economy.sync(v_home);
  assert pg_temp.all_of('birch_timber') = 400 and (select felled from economy.plots where x = 106 and y = 100), 'birch wood ' || pg_temp.all_of('birch_timber');
  perform pg_temp.sound('birch');
  -- an upgrade and a hex without trees: no felling
  assert economy.felling((select g from economy.plots g where g.x = 105 and g.y = 100)) is null, 'no trees';
end $$;
-- Felling as an action of its own (migration `felling_action`): the last of the actions on a hex with trees.
create function pg_temp.err(p_action text, p_args jsonb) returns text language plpgsql as $$
begin perform pg_temp.act(p_action, p_args); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
do $$
declare v_home bigint := pg_temp.home(); v_site economy.sites; v_t0 numeric; v_n0 numeric; j jsonb;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
  perform pg_temp.fresh(); perform pg_temp.hours(24); perform economy.sync(v_home); -- the square of the birches is up
  assert not exists (select 1 from economy.sites where settlement_id = v_home), 'all done';
  update economy.plots set trees = '{"sp":"oak","stage":3,"dead":false,"good":"timber","wood":30000,"q":5200,"work":3600}' where x in (108, 109) and y = 100;
  perform pg_temp.fresh(); perform pg_temp.stand(108, 100);
  assert pg_temp.err('fell', '{"x":105,"y":100}') = 'not_here', 'in person';
  perform pg_temp.stand(105, 100);
  assert pg_temp.err('fell', '{"x":105,"y":100}') = 'no_trees', 'no trees here';
  perform pg_temp.stand(108, 100); v_t0 := pg_temp.all_of('timber');
  j := pg_temp.act('fell', '{"x":108,"y":100}');
  select * into v_site from economy.sites where settlement_id = v_home and op = 'fell';
  assert v_site.type is null and v_site.x = 108 and v_site.y = 100 and (select array_agg(job) from economy.jobs where site_id = v_site.id) = '{felling}'
    and (select work from economy.jobs where site_id = v_site.id) = 3600, 'a felling with its hex';
  assert exists (select 1 from jsonb_array_elements(j->'sites') e where (e->>'x')::int = 108 and e->>'op' = 'fell' and e->'type' = 'null'), 'on the page';
  assert public.economy_settlement(v_home)->'unit'->'site'->>'x' = '108', 'the lord is at it';
  assert pg_temp.err('build', pg_temp.at('yard', 108, 100)) = 'busy' and pg_temp.err('fell', '{"x":108,"y":100}') = 'busy', 'one work at a time';
  perform pg_temp.sound('felling');
  perform pg_temp.hours(1.1); perform economy.sync(v_home);
  assert pg_temp.all_of('timber') = v_t0 + 30 and (select felled from economy.plots where x = 108 and y = 100)
    and not exists (select 1 from economy.sites where settlement_id = v_home) and not exists (select 1 from economy.places where x = 108 and y = 100), 'felled, no building';
  assert exists (select 1 from economy.history where op = 'fell' and type is null and x = 108 and done), 'in the history';
  assert pg_temp.err('fell', '{"x":108,"y":100}') = 'no_trees', 'once';
  perform pg_temp.sound('felled alone');
  -- cancelled: the trees stay; resume after a pause
  perform pg_temp.fresh(); perform pg_temp.stand(109, 100); perform pg_temp.act('fell', '{"x":109,"y":100}');
  select * into v_site from economy.sites where settlement_id = v_home and op = 'fell';
  perform pg_temp.act('pause', jsonb_build_object('n', v_site.id));
  assert (select ends_at from economy.sites where id = v_site.id) is null, 'paused';
  perform pg_temp.act('resume', '{"x":109,"y":100}');
  assert (select ends_at from economy.sites where id = v_site.id) is not null, 'resumed';
  perform pg_temp.act('cancel_build', jsonb_build_object('n', v_site.id));
  assert not exists (select 1 from economy.sites where settlement_id = v_home) and (select trees->>'sp' from economy.plots where x = 109 and y = 100) = 'oak'
    and not (select felled from economy.plots where x = 109 and y = 100), 'the trees stay';
  -- the log of the hex (migration cell_log_more): begun, paused, resumed, cancelled; the end that will not come is gone
  assert (select string_agg(kind, ',' order by id) from public.cell_events where x = 109 and y = 100 and kind <> 'arrive' and kind <> 'depart') = 'fell,pause,resume,cancel'
    and (select bool_and(building is null and character_id = pg_temp.lord()) from public.cell_events where x = 109 and y = 100 and kind in ('fell', 'pause', 'resume', 'cancel')), 'in the log';
  assert (select count(*) from public.cell_events where x = 108 and y = 100 and kind in ('fell', 'felled') and at <= now()) = 2, 'a felling begun and done';
  perform pg_temp.sound('cancelled alone');

  -- razing gives back up to a fifth of the materials, as much less as it is worn, of its quality
  insert into economy.places(x, y, settlement_id, type, quality, condition, condition_day, made)
    values (110, 100, v_home, 'square', 7000, 10000, economy.day_at(now()), '[{"job":"carpentry","need":{"timber":10000,"nails":5000}},{"job":"masonry","need":{"timber":5000}}]'),
           (110, 101, v_home, 'square', 6000, 5000, economy.day_at(now()), '[{"job":"carpentry","need":{"timber":10000}}]');
  update economy.works set count = count + 2 where settlement_id = v_home and type = 'square';
  v_t0 := pg_temp.all_of('timber'); v_n0 := pg_temp.all_of('nails');
  perform pg_temp.stand(110, 100); perform pg_temp.act('raze', '{"x":110,"y":100}');
  assert pg_temp.all_of('timber') = v_t0 + 3 and pg_temp.all_of('nails') = v_n0 + 1, 'a fifth: ' || pg_temp.all_of('timber');
  assert exists (select 1 from economy.batches where source = 'razed' and quality = 7000 and qty = 3000), 'of its quality';
  perform pg_temp.stand(110, 101); perform pg_temp.act('raze', '{"x":110,"y":101}');
  assert pg_temp.all_of('timber') = v_t0 + 4, 'worn by half: a tenth';
  perform pg_temp.sound('razed');
end $$;
-- A building that stood on trees from before: when the trees come, they are felled with their wood.
do $$
declare v_home bigint := pg_temp.home(); v_t0 numeric := pg_temp.all_of('timber');
begin
  update economy.plots set trees = null where x = 103 and y = 101;
  insert into economy.places(x, y, settlement_id, type) values (103, 101, v_home, 'square');
  update economy.works set count = count + 1 where settlement_id = v_home and type = 'square';
  perform public.economy_trees(v_home, '[[103, 101, {"sp":"oak","stage":3,"dead":false,"good":"timber","wood":20000,"q":4000,"work":600}]]');
  assert (select felled and trees = '{}' from economy.plots where x = 103 and y = 101) and pg_temp.all_of('timber') = v_t0 + 20, 'felled under the building';
  assert public.economy_hex(103, 101)->'trees' = '{}', 'none on the hex';
  perform public.economy_trees(v_home, '[[103, 101, {"sp":"oak","stage":3,"dead":false,"good":"timber","wood":20000,"q":4000,"work":600}]]');
  assert pg_temp.all_of('timber') = v_t0 + 20, 'once';
  perform pg_temp.sound('under a building');
end $$;
rollback;
\echo felling: ok
