-- Checks for 0016_places.sql (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
-- The engine is checked on the types removed from the game on 30.12.2026 (migration only_squares): test fixtures, not the game.
insert into economy.building_types(code, sort, land, cells, workers, housing, in1, in1_qty, in2, in2_qty, out, out_qty, timber, stone, labour, upkeep) values
  ('fishery',     13, 'water',  20, 3,  0, null,    0, null,    0,    5,   9000, 20000,     0,   6000, 30000),
  ('hunter',      14, 'forest', 40, 3,  0, null,    0, null,    0,    4,   8000, 10000,     0,   4000, 30000),
  ('pasture',     15, 'rough',  60, 2,  0, null,    0, null,    0,    4,   5000, 10000,     0,   4000, 30000),
  ('field',       16, 'arable', 40, 3,  0, null,    0, null,    0,    1,  12000, 10000,     0,   6000, 30000),
  ('mill',        17, null,      0, 2,  0,    1, 100000, null,  0,    2,  80000, 60000, 40000,  20000, 30000),
  ('bakery',      18, null,      0, 4,  0,    2,  80000, null,  0,    3, 100000, 40000, 40000,  16000, 30000),
  ('woodcutter',  19, 'forest', 40, 3,  0, null,    0, null,    0,    6,   6000, 10000,     0,   4000, 30000),
  ('quarry',      20, 'stone',   5, 4,  0, null,    0, null,    0,    7,   6000, 30000,     0,   8000, 30000),
  ('mine',       21, 'iron',    5, 4,  0, null,    0, null,    0,    8,   4000, 50000,     0,  12000, 30000),
  ('forge',      22, null,      0, 3,  0,    8,   4000,    6, 6000,  9,   2000, 40000, 40000,  16000, 30000),
  ('house',      23, null,      0, 0, 40, null,    0, null,    0, null,      0, 60000,     0,  12000,  10000);
-- their materials and hours: four builders of the old rules worked `labour` / 4000 days
update economy.building_types set jobs = jsonb_build_array(jsonb_build_object('job', 'carpentry', 'n', 1, 'work', labour * 1440 * 60 / 4000, 'need', jsonb_build_object('timber', timber, 'stone', stone))) where sort > 12;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000051', 'p1@test'), ('00000000-0000-0000-0000-000000000052', 'p2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000051', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000052', 'Bor', 'Oak', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Home', 100), ('Bor', 'Away', 200), ('Ada', 'Old', 300)) v(lord, name, x) join public.characters c on c.name = v.lord;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
-- the buildings the game gave a new settlement before 26.12.2026 (0015): the checks below were written for them
create function pg_temp.start(p text) returns void language plpgsql as $$
declare b economy.building_types; t economy.towns; v_feed bigint := 0; v_n int; v_hands int; v_fields int := 0;
begin
  select * into t from economy.towns where settlement_id = pg_temp.id(p);
  v_hands := t.persons * 45 / 100000 - 6;
  for b in select * from economy.building_types bt where bt.code in ('field', 'fishery', 'hunter', 'pasture') order by array_position(array['field', 'fishery', 'hunter', 'pasture'], bt.code) loop
    v_n := least((t.land->>b.land)::bigint / b.cells, ceil(greatest(0, t.persons * 11 / 10 - v_feed)::numeric / b.out_qty), v_hands / b.workers);
    if b.code = 'field' then
      if v_n < 2 then continue; end if;
      v_fields := v_n;
    end if;
    if v_n > 0 then
      insert into economy.works(settlement_id, type, count, crew) values (t.settlement_id, b.code, v_n, v_n * b.workers);
      v_feed := v_feed + v_n * b.out_qty; v_hands := v_hands - v_n * b.workers;
    end if;
  end loop;
  if v_fields > 0 then insert into economy.works(settlement_id, type, count, crew) values (t.settlement_id, 'mill', 1, 2), (t.settlement_id, 'bakery', 1, 4); end if;
  insert into economy.works(settlement_id, type, count) values (t.settlement_id, 'house', ceil(t.persons * 1.2 / 40000)::int);
  if v_fields > 0 then perform economy.stock_set(t.settlement_id, 1::smallint, t.persons * 10); end if; -- stocks follow the batches (construction_system)
end $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000005' || p, true) $$;
create function pg_temp.pass(p_days numeric) returns void language sql as $$
  update economy.world set at0 = at0 - make_interval(secs => (p_days * 86400)::float8);
  update economy.events set due_at = due_at - make_interval(secs => (p_days * 86400)::float8);
  update economy.sites set starts_at = starts_at - make_interval(secs => (p_days * 86400)::float8), ends_at = ends_at - make_interval(secs => (p_days * 86400)::float8);
  update public.cell_events set at = at - make_interval(secs => (p_days * 86400)::float8); -- the log of a hex goes with time too (cell_log_week)
  update economy.projects set last_at = last_at - make_interval(secs => (p_days * 86400)::float8), created_at = created_at - make_interval(secs => (p_days * 86400)::float8);
  update economy.assignments set at = at - make_interval(secs => (p_days * 86400)::float8); update economy.units set free_at = free_at - make_interval(secs => (p_days * 86400)::float8);
$$;
create function pg_temp.stand(p_x int, p_y int, p_walks boolean default false) returns void language sql as $$
  insert into public.pawns(character_id, x, y) select id, p_x, p_y from public.characters where user_id = auth.uid() on conflict (character_id) do update set x = p_x, y = p_y, path = '', arrives_at = null;
  update public.pawns set path = 'a', from_x = p_x - 1, from_y = p_y, started_at = now(), arrives_at = now() + interval '3 seconds' where p_walks and character_id = (select id from public.characters where user_id = auth.uid());
$$;
create function pg_temp.act(p text, p_action text, p_args jsonb) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.id(p), p_action, p_args, gen_random_uuid()); end $$;
create function pg_temp.err(p text, p_action text, p_args jsonb) returns text language plpgsql as $$
begin perform pg_temp.act(p, p_action, p_args); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.at(p_type text, p_x int, p_y int) returns jsonb language sql as $$ select jsonb_build_object('type', p_type, 'x', p_x, 'y', p_y) $$;
-- 33 × 33 hexes round the centre: rows from the south — forest, stone with iron, fields…, wasteland, water
create function pg_temp.cells(p text) returns jsonb language sql as $$
  select (select jsonb_agg(jsonb_build_array(s.y - 16 + i, s.x - 16, repeat(case i when 0 then '2' when 1 then '5' when 31 then '6' when 32 then '7' else '1' end, 33))) from generate_series(0, 32) i)
    from public.settlements s where s.name = p $$;
-- every building has one place and every place a building
create function pg_temp.sound() returns void language plpgsql as $$
begin
  assert not exists (select 1 from (select settlement_id, type, count(*) filter (where built) n from economy.places group by 1, 2) q
    full join (select * from economy.works where count > 0 and settlement_id in (select settlement_id from economy.plots)) w using (settlement_id, type) where coalesce(q.n, 0) <> coalesce(w.count, 0)), 'places and works differ';
  assert not exists (select 1 from economy.sites s where settlement_id in (select settlement_id from economy.plots) and not exists (select 1 from economy.places q where q.site_id = s.id)), 'a site without a place';
end $$;

do $$
declare j jsonb; v_land jsonb := '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}'; n int; v_home bigint := pg_temp.id('Home'); v_site bigint; a numeric;
begin
  perform pg_temp.login(1);
  insert into public.domain_cells(x, y, settlement_id) select g, 100, v_home from generate_series(84, 116) g;
  assert public.economy_hex(1, 1) is null, 'nobody''s land';
  assert public.economy_hex(100, 100)->>'open' = 'false';
  perform public.economy_open(pg_temp.id('Home'), v_land); perform public.economy_open(pg_temp.id('Away'), v_land); perform public.economy_open(pg_temp.id('Old'), v_land);
  perform pg_temp.start('Home'); perform pg_temp.start('Away'); perform pg_temp.start('Old');
  j := public.economy_settlement(v_home);
  assert j->>'ground' = 'false' and j->'places' = '[]' and j->'spots' = '{}', 'the hexes are not known yet';
  perform pg_temp.stand(101, 101);
  assert pg_temp.err('Home', 'build', pg_temp.at('house', 101, 101)) = 'not_domain';
  -- a settlement opened before the hexes, with a site in work
  insert into economy.sites(settlement_id, type, ends_at) values (pg_temp.id('Old'), 'mill', now() + interval '5 days');
  perform public.economy_ground(pg_temp.id('Home'), pg_temp.cells('Home')); perform public.economy_ground(pg_temp.id('Away'), pg_temp.cells('Away')); perform public.economy_ground(pg_temp.id('Old'), pg_temp.cells('Old'));
  select count(*) into n from economy.places;
  perform public.economy_ground(pg_temp.id('Home'), pg_temp.cells('Home'));
  assert n = (select count(*) from economy.places) and (select count(*) from economy.plots) = 3 * 1089, 'once';
  perform pg_temp.sound();
  assert (select count(*) from economy.places q join economy.building_types b on b.code = q.type join economy.plots g using (x, y) where economy.suits(g, b)) = n, 'everything stands on its land';
  assert (select max(private.cell_distance(q.x, q.y, 100, 100)) from economy.places q where settlement_id = v_home and type = 'house') < 2, 'houses round the square';
  assert (select count(*) from economy.plots where centre) = 3 and (select count(*) from economy.plots where shore) = 99, 'centre and shore';
  assert not has_function_privilege('authenticated', 'public.economy_ground(bigint,jsonb)', 'execute') and not has_function_privilege('anon', 'public.economy_hex(int,int)', 'execute')
    and not has_table_privilege('authenticated', 'economy.places', 'select') and has_function_privilege('authenticated', 'public.economy_hex(int,int)', 'execute')
    and has_function_privilege('authenticated', 'public.economy_do(bigint,text,jsonb,uuid)', 'execute'), 'rights';

  -- where and by whom
  assert pg_temp.err('Home', 'build', '{"type":"house"}') = 'bad_request' and pg_temp.err('Home', 'build', '{"type":"house","x":"q","y":1}') = 'bad_request';
  assert pg_temp.err('Home', 'build', pg_temp.at('house', 105, 105)) = 'not_here', 'the lord is elsewhere';
  perform pg_temp.stand(105, 105, true); assert pg_temp.err('Home', 'build', pg_temp.at('house', 105, 105)) = 'not_here', 'still on the way';
  perform pg_temp.stand(205, 105); assert pg_temp.err('Home', 'build', pg_temp.at('house', 205, 105)) = 'not_domain' and pg_temp.err('Away', 'build', pg_temp.at('house', 205, 105)) = 'not_yours';
  perform pg_temp.stand(100, 100); assert pg_temp.err('Home', 'build', pg_temp.at('house', 100, 100)) = 'bad_hex', 'only the market square in the centre';
  assert public.economy_hex(100, 100)->'fits' = '["market"]' and public.economy_hex(100, 100)->>'id' = v_home::text;
  perform pg_temp.stand(110, 116); assert pg_temp.err('Home', 'build', pg_temp.at('fishery', 110, 116)) = 'bad_hex', 'not on the water';
  perform pg_temp.stand(110, 110); assert pg_temp.err('Home', 'build', pg_temp.at('fishery', 110, 110)) = 'bad_hex' and pg_temp.err('Home', 'build', pg_temp.at('quarry', 110, 110)) = 'bad_hex'
    and pg_temp.err('Home', 'build', pg_temp.at('market', 110, 110)) = 'bad_hex';
  -- a camp on its land; the hex is taken; the place becomes a building when the work is done
  perform pg_temp.stand(110, 84);
  j := pg_temp.act('Home', 'build', pg_temp.at('hunter', 110, 84)); v_site := (j->'projects'->0->>'id')::bigint;
  assert j->'places' @> jsonb_build_array(jsonb_build_array(110, 84, 'hunter', v_site)), 'under construction';
  assert pg_temp.err('Home', 'build', pg_temp.at('house', 110, 84)) = 'active' and pg_temp.err('Home', 'raze', pg_temp.at('hunter', 110, 84)) = 'busy', 'not finished';
  perform pg_temp.sound(); perform pg_temp.pass(1.01);
  j := public.economy_settlement(v_home);
  assert j->'places' @> '[[110, 84, "hunter", null]]' and j->'works'->'hunter' is not null, 'finished'; perform pg_temp.sound();
  -- pulling down: in person; the type is taken from the hex, not from the request
  perform pg_temp.stand(111, 84); assert pg_temp.err('Home', 'raze', '{"x":110,"y":84}') = 'not_here';
  perform pg_temp.stand(110, 84); n := (j->'works'->'hunter'->>0)::int; a := (j->'works'->'field'->>0)::int;
  j := pg_temp.act('Home', 'raze', pg_temp.at('field', 110, 84));
  assert coalesce((j->'works'->'hunter'->>0)::int, 0) = n - 1 and (j->'works'->'field'->>0)::int = a and pg_temp.err('Home', 'raze', '{"x":110,"y":84}') = 'gone'; perform pg_temp.sound();
  assert (select string_agg(kind || ' ' || coalesce(building, '-'), ',' order by id) from public.cell_events where x = 110 and y = 84 and kind in ('build', 'raze')) = 'build hunter,raze hunter';
  assert exists (select 1 from public.cell_events where x = 110 and y = 84 and kind = 'built' and building = 'hunter'), 'the finish is in the log';
  assert public.cell_log(110, 84)->0 @> '{"kind":"raze","building":"hunter","name":"Ada","title":"Home"}';
  -- cancelling from afar frees the hex and does not leave a building
  perform pg_temp.stand(110, 85); j := pg_temp.act('Home', 'build', pg_temp.at('quarry', 110, 85));
  j := pg_temp.act('Home', 'cancel_build', jsonb_build_object('project', j->'projects'->0->'id'));
  assert not exists (select 1 from economy.places where x = 110 and y = 85) and j->'projects' = '[]'; perform pg_temp.sound();

  -- the market square
  assert public.market_view(v_home)->>'market' = 'false';
  assert pg_temp.err('Home', 'order', jsonb_build_object('to', v_home, 'resource', 'bread', 'side', 'sell', 'price', 300000, 'n', 1)) = 'no_market';
  perform pg_temp.stand(100, 100); j := pg_temp.act('Home', 'build', pg_temp.at('market', 100, 100));
  assert pg_temp.err('Home', 'build', pg_temp.at('market', 100, 100)) = 'active' and pg_temp.err('Home', 'raze', '{"x":100,"y":100}') = 'square';
  assert pg_temp.err('Home', 'order', jsonb_build_object('to', v_home, 'resource', 'bread', 'side', 'sell', 'price', 300000, 'n', 1)) = 'no_market', 'not before it is finished';
  perform pg_temp.pass(0.03); assert public.economy_settlement(v_home)->'works'->'market' is null, 'fifty minutes of work';
  perform pg_temp.pass(0.01); assert public.economy_settlement(v_home)->'works'->'market' = '[1, 0]';
  assert public.market_view(v_home)->>'market' = 'true' and pg_temp.err('Home', 'raze', '{"x":100,"y":100}') = 'square';
  perform pg_temp.act('Home', 'order', jsonb_build_object('to', v_home, 'resource', 'bread', 'side', 'sell', 'price', 300000, 'n', 1));
  perform pg_temp.login(2);
  assert (select v->>'market' from jsonb_array_elements(public.market_view(pg_temp.id('Away'))->'near') v where v->>'name' = 'Home') = 'true';
  j := public.economy_settlement(v_home);
  assert not j ? 'spots' and not j ? 'cash' and jsonb_array_length(j->'places') > 5, 'a stranger sees the buildings only';
  perform pg_temp.sound();
  assert (select value from economy.report() where what = 'gap') = 0, 'money';
  delete from public.settlements where id = v_home;
  assert not exists (select 1 from economy.places where settlement_id = v_home) and not exists (select 1 from economy.plots where settlement_id = v_home);
end $$;
\timing on
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select length(public.economy_settlement((select id from public.settlements where name = 'Away'))::text);
\timing off
rollback;
\echo places: ok
