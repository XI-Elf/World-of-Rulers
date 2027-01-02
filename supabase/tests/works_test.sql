-- Checks for the migration `construction_works`, by the numbers of the specification (7.3) (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
\ir fixture_goods.inc.sql
select set_config('test.space', 'true', true); -- here the space is what is checked
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000071', 'w1@test'), ('00000000-0000-0000-0000-000000000072', 'w2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000071', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000072', 'Bor', 'Oak', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Home', 100), ('Bor', 'Away', 200), ('Ada', 'Second', 300)) v(lord, name, x) join public.characters c on c.name = v.lord;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
create function pg_temp.lord() returns bigint language sql as $$ select id from public.characters where user_id = auth.uid() $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000007' || p, true) $$;
create function pg_temp.hours(h numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (h * 3600)::float8);
begin
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; perform pg_temp.past(d);
end $$;
create function pg_temp.stand(p_x int, p_y int) returns void language sql as $$
  insert into public.pawns(character_id, x, y) values (pg_temp.lord(), p_x, p_y) on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null $$;
create function pg_temp.walk(p_x int, p_y int) returns text language plpgsql as $$ begin perform pg_temp.stand(p_x, p_y); return 'went'; exception when others then return sqlerrm; end $$;
create function pg_temp.act(p text, p_action text, p_args jsonb) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.id(p), p_action, p_args, gen_random_uuid()); end $$;
create function pg_temp.err(p text, p_action text, p_args jsonb) returns text language plpgsql as $$
begin perform pg_temp.act(p, p_action, p_args); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.at(p_type text, p_x int, p_y int) returns jsonb language sql as $$ select jsonb_build_object('type', p_type, 'x', p_x, 'y', p_y) $$;
create function pg_temp.qty(p text) returns numeric[] language sql as $$ select array_agg(s.qty / 1000.0 order by r.id) from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = pg_temp.id('Home') and r.code = any (string_to_array(p, ',')) $$;
create function pg_temp.fits(p_x int, p_y int) returns text language sql as $$ select coalesce(string_agg(v, ',' order by o), '') from jsonb_array_elements_text(public.economy_hex(p_x, p_y)->'fits') with ordinality f(v, o) where v not like 'street\_%' $$; -- streets: streets_test.sql
create function pg_temp.sound(p text) returns void language plpgsql as $$
begin
  assert not exists (select 1 from economy.audit()), p || ': ' || (select string_agg(v, '; ') from economy.audit() v);
  assert (select value from economy.report() where what = 'gap') = 0, p || ': money';
end $$;

create function pg_temp.look(p text default 'Home') returns jsonb language sql as $$ select public.economy_settlement(pg_temp.id(p)) $$;
-- what there is of a good, set aside or not
create function pg_temp.all_of(p text) returns numeric language sql as $$ select coalesce(sum(b.qty), 0) / 1000.0 from economy.batches b join economy.resources r on r.id = b.resource where b.settlement_id = pg_temp.id('Home') and r.code = p $$;
-- what takes up space in Home, and the space itself, m³
create function pg_temp.used() returns numeric language sql as $$ select economy.filled(s.id) / 1e9 from economy.storages s where s.settlement_id = pg_temp.id('Home') and s.kind = 'reserve' $$;
create function pg_temp.space() returns numeric language sql as $$ select economy.space(pg_temp.id('Home')) / 1e9 $$;
create function pg_temp.fresh() returns void language sql as $$ update economy.units set energy = 120000, tools = '{300000}' $$;
create function pg_temp.site(p text default 'Home') returns jsonb language sql as $$ select jsonb_build_object('n', max(id)) from economy.sites where settlement_id = pg_temp.id(p) $$;

do $$
declare j jsonb; k jsonb; v_id bigint; v_home bigint := pg_temp.id('Home'); n bigint; m numeric; s text; u uuid := gen_random_uuid(); v_at timestamptz; w record;
  v_land jsonb := '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}';
begin
  perform pg_temp.login(1); insert into public.domain_cells(x, y, settlement_id) select gx, gy, v_home from generate_series(84, 116) gx, generate_series(84, 116) gy;
  for s in select unnest(array['Home', 'Away', 'Second']) loop
    perform public.economy_open(pg_temp.id(s), v_land);
    perform public.economy_ground(pg_temp.id(s), (select jsonb_agg(jsonb_build_array(q.y - 16 + i, q.x - 16, repeat(case i when 32 then '7' when 0 then '2' else '1' end, 33))) from generate_series(0, 32) i, public.settlements q where q.name = s));
  end loop;
  perform pg_temp.sound('opening');
  -- S08: 100 m³ without any building, for goods of every kind; the goods of the first settlers do not take it up
  assert pg_temp.used() = 0 and pg_temp.space() = 100 and pg_temp.qty('timber,granite') = '{400,100}', 'S08';
  assert (select qty from economy.rooms(v_home, 6::smallint)) = 100000 and (select qty from economy.rooms(v_home, 1::smallint)) = 10000000, 'S08: timber and grain in the same space';
  j := pg_temp.look()->'storages'; assert jsonb_array_length(j) = 1 and j->0->>'kind' = 'general' and (j->0->>'cap')::numeric = 100e9 and (j->0->>'full')::numeric = 0 and (j->0->>'extra')::numeric > 500e9 and j->0->'goods' @> '[["timber",400000,0,5000]]', 'S08: the page ' || j;
  assert not exists (select 1 from economy.catalog_faults()), 'catalogue';
  -- the numbers of 7.4
  for w in select * from (values ('market', 50), ('hut1', 600), ('hut6', 600), ('yard', 110), ('barn1', 600), ('barn2', 1700), ('barn3', 1700), ('barn4', 1200)) v(code, minutes) loop
    assert (select sum((e->>'work')::numeric) from economy.building_types b, jsonb_array_elements(economy.recipe(b.jobs)) e where b.code = w.code) = w.minutes * 60, w.code;
  end loop;

  -- B02, U02, B04, B03, B01, B05, B06
  perform pg_temp.stand(110, 116); assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 110, 116)) = 'bad_hex', 'water';
  perform pg_temp.stand(116, 110); assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 115, 110)) = 'not_here' and pg_temp.err('Home', 'build', pg_temp.at('hut2', 116, 110)) in ('bad_hex', 'taken'), 'U02';
  update economy.stocks set qty = 2000 where settlement_id = v_home and resource = 10;
  assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 116, 110)) = 'no_goods' and not exists (select 1 from economy.holds) and not exists (select 1 from economy.sites), 'B04';
  update economy.stocks set qty = 112000 where settlement_id = v_home and resource = 10;
  j := public.economy_do(v_home, 'build', pg_temp.at('hut1', 116, 110), u);
  assert j = public.economy_do(v_home, 'build', pg_temp.at('hut1', 116, 110), u) and (select count(*) from economy.sites) = 1 and (select sum(qty) from economy.holds where resource = 6) = 12000, 'B05';
  begin perform public.economy_do(v_home, 'build', pg_temp.at('yard', 116, 110), u); s := 'none'; exception when others then s := sqlerrm; end; assert s like '%bad_command', 'B06 ' || s;
  assert (j->>'housing')::int = 0 and pg_temp.qty('timber,tools') = '{388,9}' and pg_temp.all_of('timber') = 400 and j->'held' = '{"timber":12000,"nails":28000}', 'B01 ' || (j->'held')::text;
  perform pg_temp.sound('B01');
  -- B08: the same lord in another settlement
  assert pg_temp.walk(316, 110) = 'pawn: busy', 'the lord is tied';
  alter table public.pawns disable trigger user; update public.pawns set x = 316 where character_id = pg_temp.lord(); alter table public.pawns enable trigger user;
  assert pg_temp.err('Second', 'build', pg_temp.at('hut1', 316, 110)) = 'busy', 'B08';
  alter table public.pawns disable trigger user; update public.pawns set x = 116 where character_id = pg_temp.lord(); alter table public.pawns enable trigger user;

  -- B09: the frame is ready (250 minutes), the rest lies set aside; B11: the catalogue changes meanwhile
  perform pg_temp.hours(25 / 6.0); j := pg_temp.look();
  assert pg_temp.all_of('timber') between 395.9 and 396 and pg_temp.all_of('nails') = 112 and pg_temp.qty('timber,nails') = '{388,84}' and (j->'sites'->0->'jobs'->0->>'share')::numeric = 1, 'B09 ' || (j->'sites')::text;
  update economy.building_types set jobs = '[{"job":"masonry","n":99,"need":{"granite":50000}}]' where code = 'hut1'; perform pg_temp.hours(1);
  assert (pg_temp.look()->'sites'->0->'jobs'->1->>'share')::numeric = 0.24 and pg_temp.all_of('nails') = 106, 'B11: only whole nails'; perform pg_temp.sound('B11');
  update economy.building_types b set jobs = h.jobs from economy.building_types h where b.code = 'hut1' and h.code = 'hut2';
  -- B10: cancelled; what was used is gone
  j := pg_temp.act('Home', 'cancel_build', pg_temp.site());
  assert pg_temp.all_of('nails') = 106 and pg_temp.qty('timber,nails') = array[pg_temp.all_of('timber'), 106] and not exists (select 1 from economy.places where x = 116) and (j->'history'->0->>'done') = 'false', 'B10'; perform pg_temp.sound('B10');

  -- U06, U07: once a second, in pieces or at once; the barn of 1700 minutes needs a rest (U04)
  perform pg_temp.fresh(); update economy.stocks set qty = 600000 where settlement_id in (v_home, pg_temp.id('Second')) and resource in (6, 10);
  insert into economy.works(settlement_id, type, count) values (v_home, 'barn1', 1), (pg_temp.id('Second'), 'barn1', 1);
  insert into economy.places(x, y, settlement_id, type) values (110, 110, v_home, 'barn1'), (310, 110, pg_temp.id('Second'), 'barn1');
  for s in select unnest(array['Home', 'Second']) loop
    n := (select e.x from public.settlements e where e.name = s) + 10; perform pg_temp.stand(n::int, 110); update economy.units set energy = 120000, tools = '{300000}' where character_id = pg_temp.lord();
    perform pg_temp.act(s, 'build', pg_temp.at('barn2', n::int, 110)); perform pg_temp.hire();
  end loop;
  assert (select count(distinct ends_at) = 1 and max(ends_at) - now() = interval '2000 minutes' from economy.sites), 'U04: 1700 minutes of work and five hours of rest ' || (select max(ends_at) - now() from economy.sites);
  for i in 1..40 loop perform pg_temp.hours(1 / 3600.0); perform economy.sync(v_home); end loop;
  for i in 1..60 loop perform pg_temp.hours(0.41); perform economy.sync(v_home); end loop;
  perform economy.sync(pg_temp.id('Second'));
  s := (select string_agg(distinct v.t, ' | ') from (select (select jsonb_agg(jsonb_build_array(j.seq, j.done, j.made) order by j.seq) from economy.jobs j where j.site_id = x.id)::text
    || (select jsonb_agg(jsonb_build_array(g.seq, g.resource, g.used, g.worth) order by g.seq, g.resource)::text from economy.job_goods g where g.site_id = x.id) || (select u.energy || ' ' || u.tools::text || c.resting from economy.crew c join economy.units u on u.id = c.unit_id where c.site_id = x.id) t from economy.sites x) v);
  assert (select count(*) from economy.sites) = 2 and s not like '% | %', 'U06, U07 ' || s;
  perform pg_temp.sound('U07');
  perform pg_temp.hours(9); perform economy.sync(v_home); perform economy.sync(pg_temp.id('Second'));
  assert (select count(*) from economy.places where type = 'barn2' and site_id is null) = 2 and (select count(*) from economy.history where done) = 2, 'both are ready'; perform pg_temp.sound('U04');
  -- M02: the same event once more
  insert into economy.events(settlement_id, due_at, kind, reason, ref) select v_home, now(), 'built', 'build', id from economy.history where settlement_id = v_home and done; k := pg_temp.look()->'works'; perform economy.sync(v_home);
  assert (select count from economy.works where settlement_id = v_home and type = 'barn2') = 1 and k = pg_temp.look()->'works' and pg_temp.space() = 350, 'M02 ' || pg_temp.space();
end $$;

-- Two at work, pause, tools, quality, repair. A new settlement state: everything is clean.
do $$
declare j jsonb; v_home bigint := pg_temp.id('Home'); v_site bigint; v_place bigint; n bigint; m numeric; s text; v_end timestamptz; q economy.places;
begin
  perform pg_temp.login(1);
  update economy.stocks set qty = 400000 where settlement_id = v_home and resource in (6, 10); update economy.stocks set qty = 10000 where settlement_id = v_home and resource = 9;
  -- U01: skills 50 and 80 together
  perform pg_temp.stand(105, 105); perform pg_temp.fresh(); perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 105, 105)); v_site := (pg_temp.site()->>'n')::bigint;
  insert into economy.units(skills, tools) values ('{"carpentry":80,"cladding":80,"joinery":80}', '{300000}') returning id into n; insert into economy.crew(unit_id, site_id) values (n, v_site); perform economy.plan(v_site);
  assert (select extract(epoch from ends_at - at) from economy.sites where id = v_site) between 36000 / 2.3 and 36000 / 2.3 + 3, 'U01 ' || (select ends_at - at from economy.sites where id = v_site);
  -- U03: one without the trade stands by, the other works; then nobody can
  update economy.units set skills = '{}' where id = n; update economy.jobs set min = 1 where site_id = v_site; perform economy.plan(v_site);
  assert (select ends_at - at from economy.sites where id = v_site) = interval '10 hours', 'U03';
  update economy.units set skills = '{}' where character_id = pg_temp.lord(); perform economy.plan(v_site); assert (select ends_at is null from economy.sites where id = v_site), 'U03: nobody';
  assert pg_temp.act('Home', 'pause', pg_temp.site())->'sites'->0->'crew' = '[]' and pg_temp.err('Home', 'resume', '{"x":105,"y":105}') = 'low_skill', 'low skill';
  update economy.units set skills = default; update economy.jobs set min = 0 where site_id = v_site;
  perform pg_temp.act('Home', 'resume', '{"x":105,"y":105}'); delete from economy.units where id = n; perform pg_temp.sound('U03');
  -- a pause: the lord walks away, the goods stay, time does not count; only on the spot can it go on
  perform pg_temp.hours(2); j := pg_temp.act('Home', 'pause', pg_temp.site());
  assert j->'sites'->0->>'ends_at' is null and (j->'sites'->0->>'left')::numeric = 28800 and j->'sites'->0->'crew' = '[]' and pg_temp.walk(106, 105) = 'went' and not exists (select 1 from public.cell_events where at > now()), 'pause ' || (j->'sites')::text;
  perform pg_temp.sound('pause'); perform pg_temp.hours(30); assert (pg_temp.look()->'sites'->0->>'left')::numeric = 28800 and pg_temp.err('Home', 'resume', '{"x":105,"y":105}') = 'not_here';
  perform pg_temp.stand(105, 105); j := pg_temp.act('Home', 'resume', '{"x":105,"y":105}'); assert (j->'sites'->0->>'left')::numeric = 28800 and pg_temp.err('Home', 'resume', '{"x":105,"y":105}') = 'busy', 'on';
  -- U05: the tool breaks: the work stands until another is at hand; none appears from nothing
  update economy.units set tools = '{3600}'; update economy.stocks set qty = 0 where settlement_id = v_home and resource = 9; perform economy.plan(v_site);
  assert (select ends_at is null from economy.sites where id = v_site), 'U05: seen beforehand'; perform pg_temp.hours(5); j := pg_temp.look();
  assert (j->'sites'->0->>'left')::numeric = 28800 - 3600 and (j->'sites'->0->'crew'->0->>'tools') = '0' and pg_temp.err('Home', 'equip', '{}') = 'no_tools' and pg_temp.err('Home', 'tool', '{}') = 'no_market', 'U05 ' || (j->'sites'->0->>'left');
  update economy.stocks set qty = 3000 where settlement_id = v_home and resource = 9; j := pg_temp.act('Home', 'equip', '{}');
  assert j->'sites'->0->>'ends_at' is not null and pg_temp.qty('tools') = '{2}' and j->'unit'->'tools' = '[10000]', 'a tool'; j := pg_temp.act('Home', 'equip', '{}'); assert pg_temp.err('Home', 'equip', '{}') = 'hands_full';
  perform pg_temp.sound('U05'); perform pg_temp.hours(7.01); j := pg_temp.look();
  select * into q from economy.places where x = 105 and y = 105; v_place := q.id;
  -- quality: goods 50 %, tool 50 %, skill 50 against 25, 25 and 10: 75, 75 and 90 % — by the share of work
  assert q.site_id is null and q.condition = 10000 and q.quality = round(((3000 + 2250 + 500) * 500 + (3000 + 2700 + 500) * 100) / 600.0), 'quality ' || q.quality;
  assert (j->>'housing')::int = 10 and pg_temp.space() = 355, 'the hut ' || pg_temp.space();

  -- B12, B13
  update economy.units set energy = 120000, tools = '{300000}';
  perform pg_temp.act('Home', 'build', pg_temp.at('hut2', 105, 105)); perform pg_temp.hours(3); j := pg_temp.act('Home', 'cancel_build', pg_temp.site());
  assert (j->>'housing')::int = 10 and (select type = 'hut1' and id = v_place and site_id is null from economy.places where x = 105 and y = 105) and pg_temp.space() = 355, 'B13'; perform pg_temp.sound('B13');
  update economy.units set energy = 120000, tools = '{300000}'; perform pg_temp.act('Home', 'build', pg_temp.at('hut2', 105, 105)); perform pg_temp.hours(10); j := pg_temp.look();
  assert (j->>'housing')::int = 20 and (select type = 'hut2' and id = v_place and jsonb_array_length(made) = 6 from economy.places where x = 105 and y = 105) and j->'works'->'hut2' = '[1, 0]' and pg_temp.space() = 360, 'B12'; perform pg_temp.sound('B12');
  -- R04, wear
  assert pg_temp.err('Home', 'repair', '{"x":105,"y":105}') = 'no_repair', 'R04';
  perform pg_temp.hours(48); assert (select v->>4 from jsonb_array_elements(pg_temp.look()->'care') v where v->>0 = '105') = '9980', 'a tenth of a per cent a day';
  -- R01, R02: two huts at 80 %
  update economy.places set condition = 8000, condition_day = economy.day_at(now()), quality = 6100 where id = v_place; j := public.economy_hex(105, 105)->'repair';
  assert (j->>'labour')::int = 240 and (select jsonb_object_agg(r.code, n.qty) from economy.needs(j->'jobs') n join economy.resources r on r.id = n.resource) = '{"timber":4800,"nails":12000}', 'R01 ' || j::text;
  update economy.units set energy = 120000, tools = '{300000}'; j := pg_temp.act('Home', 'repair', '{"x":105,"y":105}'); assert (j->'sites'->0->>'left')::numeric = 14400 and (j->>'housing')::int = 20 and pg_temp.fits(105, 105) = '', 'repair'; perform pg_temp.sound('R01');
  perform pg_temp.hours(4); j := pg_temp.look(); assert (select condition = 10000 and quality = 6100 and id = v_place and type = 'hut2' from economy.places where x = 105 and y = 105) and j->'works'->'hut2' = '[1, 0]' and j->'sites' = '[]', 'R02, Q03'; perform pg_temp.sound('R02');
  assert exists (select 1 from public.cell_events where x = 105 and kind = 'repaired'), 'in the log';
  -- R02a, R03: a day of a pause wears it by a tenth of a per cent; only what was planned is mended
  for i in 1..2 loop
    update economy.places set condition = 8000, condition_day = economy.day_at(now()) where id = v_place; update economy.units set energy = 120000, tools = '{300000}'; m := pg_temp.all_of('timber');
    perform pg_temp.act('Home', 'repair', '{"x":105,"y":105}'); perform pg_temp.hours(1); perform pg_temp.act('Home', 'pause', pg_temp.site()); n := economy.day_at(now());
    perform pg_temp.hours(24); perform pg_temp.look(); assert economy.day_at(now()) = n + 1;
    if i = 1 then perform pg_temp.act('Home', 'cancel_build', pg_temp.site()); assert (select condition = 7990 and site_id is null from economy.places where id = v_place) and (pg_temp.qty('timber'))[1] = pg_temp.all_of('timber') and m - pg_temp.all_of('timber') between 0.5 and 1.6, 'R03 ' || m - pg_temp.all_of('timber');
    else perform pg_temp.act('Home', 'resume', '{"x":105,"y":105}'); perform pg_temp.hours(3); perform pg_temp.look(); assert (select condition = 9990 from economy.places where id = v_place), 'R02a ' || (select condition from economy.places where id = v_place); end if;
    perform pg_temp.sound('R03');
  end loop;
  -- Q01, Q02
  assert round(0.6 * 8000 + 0.3 * 7000 + 0.1 * 5000) = 7400;
  update economy.places set quality = 6000, made = '[{"job":"carpentry","work":36000,"need":{}}]' where id = v_place;
  update economy.batches set quality = 10000 where settlement_id = v_home; update economy.units set energy = 120000, tools = '{300000}', skills = '{"carpentry":75,"cladding":75,"joinery":60}';
  perform pg_temp.act('Home', 'build', pg_temp.at('hut3', 105, 105)); perform pg_temp.hours(10); perform pg_temp.look();
  assert (select quality = (6000 + 9500) / 2 from economy.places where id = v_place), 'Q02: 60 % goods, 30 % skill, 5 % tool ' || (select quality from economy.places where id = v_place); -- goods 100, skill 50 above, tool 50
  update economy.units set skills = default; perform pg_temp.sound('Q02');
end $$;

-- Storages
do $$
declare j jsonb; v_home bigint := pg_temp.id('Home'); v_away bigint := pg_temp.id('Away'); n numeric; m numeric; a numeric[]; 
begin
  perform pg_temp.login(1);
  delete from economy.batches where settlement_id = v_home and reserved = 0; n := pg_temp.space();
  perform pg_temp.stand(99, 99); perform pg_temp.fresh(); perform pg_temp.act('Home', 'build', pg_temp.at('yard', 99, 99)); assert pg_temp.space() = n, 'a yard that is being built gives nothing'; perform pg_temp.hours(2); perform pg_temp.look();
  assert pg_temp.space() = n + 1200, 'S01: the yard adds its volume ' || pg_temp.space();
  update economy.stocks set qty = 400000 where settlement_id = v_home and resource = 6; update economy.stocks set qty = 100000 where settlement_id = v_home and resource = 7;
  update economy.stocks set qty = 112000 where settlement_id = v_home and resource = 10; update economy.stocks set qty = 20000 where settlement_id = v_home and resource = 1;
  assert pg_temp.used() = 500.2112, 'S05: every good in one space ' || pg_temp.used();
  -- S02, S03
  perform pg_temp.stand(98, 98); perform pg_temp.fresh(); perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 98, 98)); assert pg_temp.qty('timber') = '{388}' and pg_temp.used() = 500.2112, 'S02'; 
  perform pg_temp.hours(25 / 6.0); j := pg_temp.act('Home', 'cancel_build', pg_temp.site()); assert pg_temp.qty('timber') = '{396}' and pg_temp.used() = 496.2112, 'S03'; perform pg_temp.sound('S03');
  -- S06: not while what is stored would no longer fit
  perform pg_temp.stand(99, 99); assert pg_temp.err('Home', 'raze', '{"x":99,"y":99}') = 'not_empty' and pg_temp.space() = n + 1200, 'S06';
  -- E01, E02, S04: buying
  assert pg_temp.err('Home', 'supply', '{"type":"barn3"}') = 'no_market', 'E01';
  insert into economy.works(settlement_id, type, count) values (v_home, 'market', 1); insert into economy.places(x, y, settlement_id, type) values (100, 100, v_home, 'market');
  update economy.stocks set qty = 0 where settlement_id = v_home and resource in (6, 10); m := (select cash from economy.towns where settlement_id = v_home);
  assert pg_temp.err('Home', 'supply', '{"type":"barn2","to":1000000}') = 'stale' and (select cash from economy.towns where settlement_id = v_home) = m and pg_temp.qty('timber,nails') = '{0,0}', 'not dearer than agreed';
  update economy.towns set cash = 20000000 where settlement_id = v_home; update economy.ledger set delta = delta - (m - 20000000) where settlement_id = v_home and reason = 'grant';
  assert pg_temp.err('Home', 'supply', '{"type":"barn2"}') = 'no_money' and pg_temp.qty('timber,nails') = '{0,0}', 'E02';
  update economy.towns set cash = m where settlement_id = v_home; update economy.ledger set delta = delta + (m - 20000000) where settlement_id = v_home and reason = 'grant';
  perform set_config('test.space', (pg_temp.used() * 1e9)::bigint::text, true); assert pg_temp.err('Home', 'supply', '{"type":"barn2"}') = 'no_space' and (select cash from economy.towns where settlement_id = v_home) = m and pg_temp.qty('timber,nails') = '{0,0}', 'S04';
  assert pg_temp.err('Home', 'order', jsonb_build_object('to', v_home, 'resource', 'timber', 'side', 'buy', 'price', 100000, 'n', 5)) = 'no_space', 'an order keeps room';
  perform set_config('test.space', 'true', true); perform pg_temp.act('Home', 'supply', '{"type":"barn2"}'); assert pg_temp.used() = 139.2088, 'bought ' || pg_temp.used();
  perform pg_temp.sound('E02');
  -- a tool from the merchant goes straight into the hands
  update economy.units set tools = '{}'; m := (select cash from economy.towns where settlement_id = v_home); j := pg_temp.act('Home', 'tool', '{}'); assert j->'unit'->'tools' = '[10000]' and m - (j->>'cash')::numeric = (select price * 5 / 4 from economy.resources where id = 9), 'a tool is bought';

  -- an order to sell: the goods stay where they lie until sold; the buyer keeps room; S09
  perform pg_temp.login(2); perform public.economy_open(v_away, '{"arable":1}'); perform public.economy_route(v_away, v_home, 50);
  perform pg_temp.login(1); update economy.batches set quality = 8000 where settlement_id = v_home and resource = 6;
  perform pg_temp.act('Home', 'order', jsonb_build_object('to', v_home, 'resource', 'timber', 'side', 'sell', 'price', 100000, 'n', 30)); assert pg_temp.used() = 139.2088 and pg_temp.qty('timber') = '{9}', 'for sale';
  perform pg_temp.login(2); assert pg_temp.err('Away', 'order', jsonb_build_object('to', v_home, 'resource', 'timber', 'side', 'buy', 'price', 100000, 'n', 101)) = 'no_space';
  perform pg_temp.act('Away', 'order', jsonb_build_object('to', v_home, 'resource', 'timber', 'side', 'buy', 'price', 100000, 'n', 10));
  assert (select economy.filled(id) from economy.storages where settlement_id = v_away) = 10e9 and (select sum(qty) from economy.inbound) = 10000, 'room is kept'; perform pg_temp.login(1); perform pg_temp.look(); assert pg_temp.used() = 129.2088, 'sold goods have left'; perform pg_temp.sound('trade');
  perform pg_temp.hours(1); perform economy.sync(v_away); assert (select economy.filled(s.id) = 10e9 and b.quality = 8000 and b.qty = 10000 from economy.storages s join economy.batches b on b.storage_id = s.id where s.settlement_id = v_away and b.resource = 6 and b.source <> 'grant') and not exists (select 1 from economy.inbound), 'S09'; perform pg_temp.sound('S09');
  -- carts: nobody fills the storage of another
  perform public.economy_route(v_home, v_away, 50); delete from economy.batches where settlement_id = v_away and resource in (6, 7); update economy.stocks set qty = 97000 where settlement_id = v_away and resource = 7;
  assert pg_temp.err('Home', 'ship', jsonb_build_object('to', v_away, 'resource', 'timber', 'n', 2)) = 'no_gifts', 'a stranger''s storage';
  perform pg_temp.login(2); perform pg_temp.act('Away', 'gifts', '{"n":1}'); perform pg_temp.login(1); assert pg_temp.err('Home', 'ship', jsonb_build_object('to', v_away, 'resource', 'granite', 'n', 50)) = 'no_space';
  perform pg_temp.act('Home', 'ship', jsonb_build_object('to', v_away, 'resource', 'timber', 'n', 2)); perform pg_temp.sound('cart'); perform pg_temp.hours(1); perform economy.sync(v_away); assert (select sum(qty) from economy.batches where settlement_id = v_away and resource = 6) = 2000 and not exists (select 1 from economy.inbound); perform pg_temp.sound('came');
  -- S07: no room for what is made: nothing is used up
  insert into economy.building_types(code, sort, workers, in1, in1_qty, out, out_qty, upkeep, labour, jobs) values ('sawpit', 990, 1, 7, 1000, 6, 1000, 0, 10, '[{"job":"carpentry","n":1}]');
  insert into economy.works(settlement_id, type, count, crew) values (v_home, 'sawpit', 1, 1); insert into economy.places(x, y, settlement_id, type) values (97, 97, v_home, 'sawpit');
  perform set_config('test.space', (pg_temp.used() * 1e9)::bigint::text, true); a := array[pg_temp.all_of('timber'), pg_temp.all_of('granite')]; perform pg_temp.hours(24); perform pg_temp.look(); assert a = array[pg_temp.all_of('timber'), pg_temp.all_of('granite')], 'S07';
  perform set_config('test.space', 'true', true); perform pg_temp.hours(24); perform pg_temp.look(); assert pg_temp.all_of('timber') = a[1] + 1 and pg_temp.all_of('granite') = a[2] - 1, 'made'; perform pg_temp.sound('S07');

  -- two goods made in one day share the space by volume: 60 wheat are 0.6 m³, 1.2 timber are 1.2 m³
  insert into economy.building_types(code, sort, workers, out, out_qty, upkeep, labour, jobs) values ('glean', 989, 1, 1, 50000, 0, 10, '[{"job":"carpentry","n":1}]');
  insert into economy.works(settlement_id, type, count, crew) values (v_home, 'glean', 1, 1); insert into economy.places(x, y, settlement_id, type) values (95, 97, v_home, 'glean');
  perform set_config('test.space', (pg_temp.used() * 1e9 + 1.7e9)::bigint::text, true); a := array[pg_temp.all_of('timber'), pg_temp.all_of('wheat')]; perform pg_temp.hours(24); perform pg_temp.look(); assert pg_temp.all_of('timber') = a[1] and pg_temp.all_of('wheat') > a[2] + 49, 'room for the grain only';
  perform set_config('test.space', (pg_temp.used() * 1e9 + 2e9)::bigint::text, true); a := array[pg_temp.all_of('timber'), pg_temp.all_of('wheat')]; perform pg_temp.hours(24); perform pg_temp.look(); assert pg_temp.all_of('timber') = a[1] + 1 and pg_temp.all_of('wheat') > a[2] + 49, 'room for both'; perform pg_temp.sound('two goods');
  update economy.works set crew = 0 where settlement_id = v_home and type in ('glean', 'sawpit');
  -- goods that nobody kept room for are not lost and take up none
  perform set_config('test.space', (pg_temp.used() * 1e9)::bigint::text, true); m := pg_temp.used(); a := array[pg_temp.all_of('granite')]; insert into economy.events(settlement_id, due_at, kind, reason, resource, qty) values (v_home, now(), 'goods', 'cart', 7, 5000);
  perform pg_temp.look(); assert pg_temp.all_of('granite') = a[1] + 5 and pg_temp.used() = m, 'an old cart'; perform pg_temp.sound('an old cart'); perform set_config('test.space', 'true', true);
  -- the yard is pulled down once the rest holds everything
  perform pg_temp.stand(99, 99); assert pg_temp.used() < n; perform pg_temp.act('Home', 'raze', '{"x":99,"y":99}'); assert pg_temp.space() = n, 'the yard is gone'; perform pg_temp.sound('raze');

  -- D02: a house is pulled down, the people stay; D01: is in construction_test
  update economy.towns set persons = 50000 where settlement_id = v_home; perform pg_temp.stand(105, 105);
  j := pg_temp.act('Home', 'raze', '{"x":105,"y":105}'); assert (j->>'housing')::int = 0 and (j->>'persons')::int = 50000, 'D02'; perform pg_temp.sound('D02');
  -- SEC01
  perform pg_temp.login(2); j := public.economy_settlement(v_home); assert not j ?| array['storages', 'sites', 'care', 'history', 'held', 'unit'] and pg_temp.err('Home', 'gifts', '{"n":1}') = 'not_yours' and not (public.economy_hex(98, 98)) ? 'repair', 'SEC01';
  assert not has_function_privilege('anon', 'public.lord_work()', 'execute') and has_function_privilege('authenticated', 'public.lord_work()', 'execute') and not has_table_privilege('authenticated', 'economy.batches', 'select')
    and not exists (select 1 from pg_proc p where p.pronamespace = 'economy'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')), 'rights';
  assert public.lord_work()->>'energy' = '10000' and public.lord_work()->'skills'->>'carpentry' = '50';
  -- REC01: a failure after the goods were set aside takes everything back
  perform pg_temp.login(1); perform pg_temp.stand(96, 96); update economy.units set energy = 24000, energy_at = now(), tools = '{300000}'; update economy.stocks set qty = 100000 where settlement_id = v_home and resource in (6, 10);
  assert pg_temp.err('Home', 'build', pg_temp.at('hut1', 96, 96)) = 'tired' and not exists (select 1 from economy.holds where kind = 'site') and not exists (select 1 from economy.places where x = 96), 'REC01'; perform pg_temp.sound('REC01');
  -- a settlement is gone with everything in it
  perform pg_temp.fresh(); perform pg_temp.act('Home', 'build', pg_temp.at('hut1', 96, 96)); delete from public.settlements where id = v_home;
  assert not exists (select 1 from economy.batches where settlement_id = v_home) and not exists (select 1 from economy.holds where kind = 'site') and not exists (select 1 from economy.crew), 'nothing is left';
end $$;
rollback;
\echo works: ok
