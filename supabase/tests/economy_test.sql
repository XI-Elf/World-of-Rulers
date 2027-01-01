-- Checks for 0015_economy.sql, with the hexes of 0016_places.sql (their own checks: places_test.sql) (test database with the auth stub, see README «Аккаунты»).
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
update economy.building_types set jobs = jsonb_build_array(jsonb_build_object('job', 'carpentry', 'n', 1, 'work', labour * 3600 / 4000, 'need', jsonb_build_object('timber', timber, 'stone', stone))) where sort > 12;
do $$ begin assert economy.day_at(date_trunc('day', now(), 'UTC') + interval '47 hours') - economy.day_at(now()) = 1, 'a game day is a day'; end $$;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000041', 'e1@test'), ('00000000-0000-0000-0000-000000000042', 'e2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000041', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000042', 'Bor', 'Oak', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Grainstead', 100), ('Bor', 'Woodstead', 150), ('Ada', 'Second', 200), ('Ada', 'Twin', 300), ('Ada', 'Twinb', 400), ('Bor', 'Rock', 500)) v(lord, name, x)
    join public.characters c on c.name = v.lord order by v.x;
select economy.set_pace(24); -- the checks below play an hour a day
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
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000004' || p, true) $$;
-- so many game days go by: everything written with a time moves into the past
create function pg_temp.pass(p_days numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (p_days * 3600)::float8);
begin
  update economy.world set at0 = at0 - d;
  update economy.events set due_at = due_at - d;
  update economy.orders set expires_at = expires_at - d;
  update economy.shipments set arrives_at = arrives_at - d;
  update economy.trades set at = at - d;
  update economy.sites set starts_at = starts_at - d, ends_at = ends_at - d;
  update economy.projects set last_at = last_at - d, created_at = created_at - d; update economy.assignments set at = at - d; update economy.units set free_at = free_at - d;
end $$;
create function pg_temp.act(p text, p_action text, p_args jsonb, p_command uuid default gen_random_uuid()) returns jsonb language plpgsql as $$
declare g economy.plots; j jsonb; v_user uuid; v_hand bigint; v_unit bigint;
begin
  delete from private.rate_limits;
  if p_action = 'build' and p_args ? 'type' and exists (select 1 from economy.building_types where code = p_args->>'type') then -- the lord goes to the nearest hex that suits
    select (economy.spot(pg_temp.id(p), b)).* into g from economy.building_types b where b.code = p_args->>'type';
    insert into public.pawns(character_id, x, y) select character_id, g.x, g.y from public.settlements where id = pg_temp.id(p)
      on conflict (character_id) do update set x = excluded.x, y = excluded.y;
    p_args := p_args || jsonb_build_object('x', g.x, 'y', g.y);
    -- every construction takes a tool from its settlement's stock (the lord's one would serve them all)
    delete from economy.tool_items t using economy.units u, public.settlements s where t.unit_id = u.id and u.character_id = s.character_id and s.id = pg_temp.id(p);
    j := public.economy_do(pg_temp.id(p), p_action, p_args, p_command);
    -- one lord builds several things here: the work goes on with a hand of its own, standing on the hex, and the lord is free
    insert into auth.users(id, email) values (gen_random_uuid(), 'hand@test') returning id into v_user;
    insert into public.characters(user_id, name, house, sex, look) values (v_user, 'Hand', 'Hand' || translate(v_user::text, '0123456789-', 'abcdefghijk'), 'm', '2cc') returning id into v_hand;
    insert into public.pawns(character_id, x, y) values (v_hand, g.x, g.y);
    insert into economy.units(character_id) values (v_hand) returning id into v_unit;
    update economy.assignments a set unit_id = v_unit from economy.projects x where x.id = a.project_id and x.x = g.x and x.y = g.y and x.status = 'running' and a.released_at is null;
    insert into economy.tool_items(unit_id) values (v_unit);
    return j;
  end if;
  return public.economy_do(pg_temp.id(p), p_action, p_args, p_command);
end $$;
-- a square of 33 × 33 hexes round the centre: a row of forest, a row of water, fields
create function pg_temp.ground(p text) returns void language sql as $$
  select public.economy_ground(s.id, (select jsonb_agg(jsonb_build_array(s.y - 16 + i, s.x - 16, repeat(case i when 0 then '2' when 32 then '7' else '1' end, 33))) from generate_series(0, 32) i))
    from public.settlements s where s.name = p $$;
create function pg_temp.err(p text, p_action text, p_args jsonb) returns text language plpgsql as $$
begin perform pg_temp.act(p, p_action, p_args); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.qty(p text, p_good text) returns numeric language sql as $$ select s.qty / 1000.0 from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = pg_temp.id(p) and r.code = p_good $$;
create function pg_temp.cash(p text) returns numeric language sql as $$ select cash / 1e6 from economy.towns where settlement_id = pg_temp.id(p) $$;
create function pg_temp.sync(p text) returns void language sql as $$ select economy.sync(pg_temp.id(p)) $$;
-- everything about a settlement that must not depend on how time was cut
create function pg_temp.print(p text) returns text language sql as $$
  select (to_jsonb(t) - 'settlement_id' - 'opened_at')::text || (select jsonb_object_agg(resource, qty)::text from economy.stocks where settlement_id = t.settlement_id)
    || (select jsonb_agg(jsonb_build_array(type, count, crew) order by type)::text from economy.works where settlement_id = t.settlement_id)
    || coalesce((select jsonb_agg(jsonb_build_array(target_type, source_type, status, (select jsonb_agg(j.done order by j.seq) from economy.project_jobs j where j.project_id = x.id)) order by id)::text
         from economy.projects x where x.settlement_id = t.settlement_id), '')
    || (select jsonb_agg(jsonb_build_array(month, reason, delta) order by month, reason)::text from economy.books where settlement_id = t.settlement_id)
    from economy.towns t where t.settlement_id = pg_temp.id(p) $$;
create function pg_temp.sound(p_when text) returns void language plpgsql as $$
begin
  assert (select value from economy.report() where what = 'gap') = 0, p_when || ': money from nowhere ' || (select string_agg(what || '=' || value, ', ') from economy.report());
  assert not exists (select 1 from economy.towns t where t.cash <> (select coalesce(sum(delta), 0) from economy.ledger l where l.settlement_id = t.settlement_id)
    + (select coalesce(sum(delta), 0) from economy.books k where k.settlement_id = t.settlement_id)), p_when || ': the treasury and its books differ';
end $$;

do $$
declare j jsonb; k uuid := gen_random_uuid(); a numeric; b numeric; c numeric; n bigint; s1 text; s2 text;
  farm jsonb := '{"arable":1037,"forest":0,"rough":40,"water":0,"stone":0,"iron":0}'; wood jsonb := '{"arable":32,"forest":857,"rough":0,"water":48,"stone":188,"iron":20}';
begin
  perform pg_temp.login(1);
  assert public.economy_settlement(pg_temp.id('Grainstead')) = '{"open": false}', 'not opened yet';
  assert pg_temp.err('Grainstead', 'tax', '{"n":1}') = 'closed';
  perform public.economy_open(pg_temp.id('Grainstead'), farm); perform public.economy_open(pg_temp.id('Woodstead'), wood);
  perform public.economy_open(pg_temp.id('Second'), farm); perform public.economy_open(pg_temp.id('Twin'), farm); perform public.economy_open(pg_temp.id('Twinb'), farm);
  perform public.economy_open(pg_temp.id('Rock'), '{"arable":0,"forest":67,"rough":183,"water":201,"stone":0,"iron":0}');
  perform public.economy_open(pg_temp.id('Twin'), wood);
  for s1 in select name from public.settlements loop perform pg_temp.start(s1); end loop;
  perform pg_temp.ground('Grainstead'); perform pg_temp.ground('Twin'); perform pg_temp.ground('Twinb');
  assert pg_temp.cash('Twin') = 1500 and (select land from economy.towns where settlement_id = pg_temp.id('Twin')) = farm, 'opened once';
  perform pg_temp.sound('opening');

  -- who may do what
  assert pg_temp.err('Woodstead', 'tax', '{"n":1}') = 'not_yours';
  assert (public.economy_settlement(pg_temp.id('Woodstead'))) ? 'cash' = false, 'a stranger does not see the treasury';
  assert (public.economy_settlement(pg_temp.id('Grainstead'))) ? 'cash', 'the owner does';
  assert not has_schema_privilege('authenticated', 'economy', 'usage') and not has_table_privilege('authenticated', 'economy.towns', 'select,insert,update,delete')
    and not has_function_privilege('authenticated', 'public.economy_open(bigint,jsonb)', 'execute') and not has_function_privilege('authenticated', 'public.economy_route(bigint,bigint,int)', 'execute')
    and not has_function_privilege('anon', 'public.economy_do(bigint,text,jsonb,uuid)', 'execute') and not has_function_privilege('anon', 'public.economy_settlement(bigint)', 'execute'), 'closed to the browser';
  for s1 in select unnest(array['-1', '1.5', '"x"', '99999999999999999999', 'null']) loop
    assert pg_temp.err('Grainstead', 'merchant', ('{"resource":"wheat","n":' || s1 || '}')::jsonb) = 'bad_request', s1;
  end loop;
  assert pg_temp.err('Grainstead', 'nonsense', '{}') = 'bad_request' and pg_temp.err('Grainstead', 'build', '{"type":"castle"}') = 'bad_request' and pg_temp.err('Grainstead', 'build', '{}') = 'bad_request';

  -- one day of the guide's mill: 2 workers turn 100 wheat into 80 flour; too few workers, proportionally less
  delete from economy.works where settlement_id = pg_temp.id('Second') and type not in ('mill', 'house');
  perform economy.stock_set(pg_temp.id('Second'), r.id, case r.id when 1 then 1000000 else 0 end) from economy.resources r;
  update economy.resources set spoil = 0;
  perform pg_temp.pass(1); perform pg_temp.sync('Second');
  assert pg_temp.qty('Second', 'wheat') = 900 and pg_temp.qty('Second', 'flour') = 80, 'mill';
  update economy.works set crew = 1 where settlement_id = pg_temp.id('Second') and type = 'mill';
  perform pg_temp.pass(1); perform pg_temp.sync('Second');
  assert pg_temp.qty('Second', 'wheat') = 850 and pg_temp.qty('Second', 'flour') = 120, 'half a crew';
  perform economy.stock_set(pg_temp.id('Second'), 1::smallint, 25000);
  update economy.works set crew = 2 where settlement_id = pg_temp.id('Second') and type = 'mill';
  perform pg_temp.pass(1); perform pg_temp.sync('Second');
  assert pg_temp.qty('Second', 'wheat') = 0 and pg_temp.qty('Second', 'flour') = 140, 'not enough grain';
  update economy.resources set spoil = v.s from (values (1, 1000), (2, 3000), (3, 10000), (4, 20000), (5, 30000)) v(id, s) where resources.id = v.id;
  perform pg_temp.sound('days');

  -- a month in one step and a month hour by hour: the same settlement
  perform pg_temp.act('Twin', 'build', '{"type":"house"}'); perform pg_temp.act('Twinb', 'build', '{"type":"house"}');
  for i in 1..100 loop perform pg_temp.pass(0.5); perform pg_temp.sync('Twin'); end loop;
  perform pg_temp.sync('Twinb');
  assert pg_temp.print('Twin') = pg_temp.print('Twinb'), 'offline: ' || pg_temp.print('Twin') || ' / ' || pg_temp.print('Twinb');
  assert (select count from economy.works where settlement_id = pg_temp.id('Twin') and type = 'house') = 4, 'the house is built';

  -- a repeated command
  a := pg_temp.cash('Grainstead');
  j := pg_temp.act('Grainstead', 'merchant', '{"resource":"timber","n":10}', k);
  b := pg_temp.cash('Grainstead');
  for i in 1..100 loop assert pg_temp.act('Grainstead', 'merchant', '{"resource":"timber","n":10}', k) = j; end loop;
  assert pg_temp.cash('Grainstead') = b and pg_temp.qty('Grainstead', 'timber') = 390, 'once';
  -- the merchant: in parts or at once the same money; a purse is not bottomless
  update economy.towns set purse = 60000000 where settlement_id in (pg_temp.id('Twin'), pg_temp.id('Twinb'));
  a := pg_temp.cash('Twin');
  perform pg_temp.act('Twin', 'merchant', '{"resource":"timber","n":60}');
  for i in 1..60 loop perform pg_temp.act('Twinb', 'merchant', '{"resource":"timber","n":1}'); end loop;
  assert pg_temp.cash('Twin') - pg_temp.cash('Twinb') between 0 and 0.0001 and pg_temp.cash('Twin') - a between 30 and 36, 'merchant ' || (pg_temp.cash('Twin') - a);
  assert pg_temp.err('Twin', 'merchant', '{"resource":"timber","n":200}') = 'purse' and pg_temp.err('Twin', 'merchant', '{"resource":"tools","n":11}') in ('purse', 'no_goods');
  perform pg_temp.sound('merchant');

  -- construction: land, materials, cancelling (the fields have worn out the tools: one for the builder)
  perform economy.stock_set(pg_temp.id('Grainstead'), 9::smallint, 1000);
  a := pg_temp.qty('Grainstead', 'timber');
  j := pg_temp.act('Grainstead', 'build', '{"type":"mill"}');
  assert pg_temp.qty('Grainstead', 'timber') = a - 60, 'materials leave the stock';
  perform pg_temp.pass(1);
  j := pg_temp.act('Grainstead', 'cancel_build', jsonb_build_object('project', j->'projects'->0->'id'));
  assert pg_temp.qty('Grainstead', 'timber') = a - 60 + 48, 'after a fifth of the work four fifths come back: ' || pg_temp.qty('Grainstead', 'timber');
  assert pg_temp.err('Grainstead', 'build', '{"type":"woodcutter"}') = 'no_land' and pg_temp.err('Grainstead', 'cancel_build', '{"n":1}') = 'gone';
  assert (pg_temp.act('Grainstead', 'crew', '{"type":"mill","n":50}')->'works'->'mill') = '[1, 2]', 'no more workers than places';
  perform pg_temp.sound('construction');

  assert pg_temp.err('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'sell', 'price', 300000, 'n', 10)) = 'no_market';
  insert into economy.works(settlement_id, type, count) values (pg_temp.id('Grainstead'), 'market', 1), (pg_temp.id('Woodstead'), 'market', 1);

  -- the market: price, then time; the price of the earlier order; fee, freight and a cart on the way
  assert pg_temp.err('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Woodstead'), 'resource', 'wheat', 'side', 'sell', 'price', 300000, 'n', 10)) = 'no_road';
  perform public.economy_route(pg_temp.id('Woodstead'), pg_temp.id('Grainstead'), 50); perform public.economy_route(pg_temp.id('Rock'), pg_temp.id('Woodstead'), 200);
  perform public.economy_route(pg_temp.id('Rock'), pg_temp.id('Grainstead'), 100);
  assert pg_temp.err('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'sell', 'price', 300000, 'n', 100000)) = 'no_goods';
  assert pg_temp.err('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'buy', 'price', 900000000, 'n', 100000)) = 'no_money';
  assert pg_temp.err('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'sell', 'price', 0, 'n', 1)) = 'bad_order'
    and pg_temp.err('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'price', 5000, 'n', 1)) = 'bad_order';
  perform economy.stock_set(pg_temp.id('Grainstead'), 1::smallint, 1000000);
  perform pg_temp.act('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'sell', 'price', 300000, 'n', 100));
  perform pg_temp.act('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'sell', 'price', 200000, 'n', 100));
  perform pg_temp.act('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'sell', 'price', 200000, 'n', 50));
  assert pg_temp.qty('Grainstead', 'wheat') = 750, 'the goods are set aside';
  assert pg_temp.err('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'buy', 'price', 250000, 'n', 1)) = 'own_order';
  a := pg_temp.cash('Grainstead');
  perform pg_temp.login(2); perform pg_temp.sync('Woodstead'); b := pg_temp.cash('Woodstead'); c := pg_temp.qty('Woodstead', 'wheat');
  j := pg_temp.act('Woodstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'buy', 'price', 250000, 'n', 120));
  assert (select string_agg(units || '@' || price, ',' order by id) from economy.trades) = '100@200000,20@200000', 'best price, earlier first';
  assert b - pg_temp.cash('Woodstead') = 120 * 0.2 + 120 * 50 * 0.0003, 'price and freight, the rest is back: ' || (b - pg_temp.cash('Woodstead'));
  assert jsonb_array_length(j->'orders') = 0 and (select status from economy.orders order by id desc limit 1) = 'done';
  assert pg_temp.qty('Woodstead', 'wheat') = c, 'goods do not fly';
  perform pg_temp.sync('Grainstead');
  assert pg_temp.cash('Grainstead') - a = 24 * 0.97, 'the seller gets the price without the fee';
  assert (select max(arrives_at) - now() from economy.shipments) = interval '150 seconds', 'three seconds a cell';
  -- a third party buys more than there is; the rest waits, then runs out
  perform pg_temp.sync('Rock'); a := pg_temp.cash('Rock');
  perform pg_temp.act('Rock', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'wheat', 'side', 'buy', 'price', 250000, 'n', 80, 'days', 1));
  assert (select open_units from economy.orders order by id desc limit 1) = 50 and pg_temp.qty('Grainstead', 'wheat') = 750;
  assert a - pg_temp.cash('Rock') = 80 * 0.25 + 80 * 100 * 0.0003, 'all set aside';
  perform pg_temp.sound('market');
  perform pg_temp.pass(1); perform pg_temp.sync('Woodstead');
  assert pg_temp.qty('Woodstead', 'wheat') between 119 and 120, 'the cart has come, once: ' || pg_temp.qty('Woodstead', 'wheat');
  perform pg_temp.sync('Woodstead'); assert not exists (select 1 from economy.events where settlement_id = pg_temp.id('Woodstead'));
  perform pg_temp.pass(24); perform pg_temp.sync('Rock');
  assert (select status || escrow from economy.orders where settlement_id = pg_temp.id('Rock')) = 'expired0', 'ran out';
  perform pg_temp.sound('expiry');

  -- a foreign seller on somebody's market; cancelling
  perform economy.stock_set(pg_temp.id('Woodstead'), 6::smallint, 100000);
  j := pg_temp.act('Woodstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'timber', 'side', 'sell', 'price', 700000, 'n', 40));
  b := pg_temp.cash('Woodstead');
  j := pg_temp.act('Woodstead', 'cancel_order', jsonb_build_object('n', j->'orders'->0->'id'));
  assert pg_temp.cash('Woodstead') - b = 40 * 50 * 2 * 0.0003 and pg_temp.qty('Woodstead', 'timber') = 100, 'cancelled: everything is back';
  perform pg_temp.act('Woodstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'timber', 'side', 'sell', 'price', 700000, 'n', 40));
  perform pg_temp.login(1);
  assert pg_temp.err('Grainstead', 'cancel_order', jsonb_build_object('n', (select max(id) from economy.orders))) = 'gone', 'only one''s own order';
  assert (public.market_view(pg_temp.id('Grainstead'))->'goods'->'timber'->'sell') = '[[700000, 40]]';
  -- the domain page (0022): a stranger sees the goods on sale and the peaceful workers, not the stock
  j := public.economy_settlement(pg_temp.id('Woodstead'));
  assert j->'selling' = '["timber"]' and not (j ? 'stocks') and jsonb_typeof(j->'staff') = 'object', 'selling: ' || j::text;
  j := public.economy_settlement(pg_temp.id('Grainstead'));
  assert (j->'staff'->>'mill')::int = (j->'works'->'mill'->>1)::int and j->'selling' = '["wheat"]', 'staff: ' || (j->'staff')::text;
  assert (public.market_view(pg_temp.id('Grainstead'))->'own'->0->>'road') = '0' and jsonb_array_length(public.market_view(pg_temp.id('Grainstead'))->'near') = 5;
  c := pg_temp.qty('Grainstead', 'timber');
  perform pg_temp.act('Grainstead', 'order', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'timber', 'side', 'buy', 'price', 800000, 'n', 10));
  assert (select price from economy.trades order by id desc limit 1) = 700000;
  perform pg_temp.pass(1); perform pg_temp.sync('Grainstead');
  assert pg_temp.qty('Grainstead', 'timber') = c + 10;
  -- a cart of one's own
  perform public.economy_route(pg_temp.id('Grainstead'), pg_temp.id('Second'), 100);
  perform pg_temp.act('Grainstead', 'ship', jsonb_build_object('to', pg_temp.id('Second'), 'resource', 'timber', 'n', 5));
  assert pg_temp.qty('Grainstead', 'timber') = c + 5 and pg_temp.err('Grainstead', 'ship', jsonb_build_object('to', pg_temp.id('Grainstead'), 'resource', 'timber', 'n', 5)) = 'bad_request';
  perform pg_temp.pass(1); perform pg_temp.sync('Second'); assert pg_temp.qty('Second', 'timber') = 5;
  perform pg_temp.sound('carts');

  -- an empty treasury: wages are paid as far as the money goes, nothing breaks
  update economy.ledger set delta = delta - (select cash from economy.towns where settlement_id = pg_temp.id('Twin')) where settlement_id = pg_temp.id('Twin') and reason = 'grant';
  update economy.towns set cash = 0 where settlement_id = pg_temp.id('Twin');
  perform pg_temp.pass(400); perform pg_temp.sync('Twin');
  assert (select cash >= 0 and persons > 50000 from economy.towns where settlement_id = pg_temp.id('Twin')), 'poor but alive';

  -- the market of a settlement that is gone gives everything back
  a := pg_temp.cash('Woodstead'); b := pg_temp.qty('Woodstead', 'timber');
  delete from public.settlements where name = 'Grainstead';
  assert (select sum(qty) from economy.events where settlement_id = pg_temp.id('Woodstead') and kind = 'goods') = 30000 and (select sum(money) from economy.events where settlement_id = pg_temp.id('Woodstead') and reason = 'refund') = 30 * 50 * 600;
  -- changing the pace does not move the day
  n := economy.day_at(now()); perform economy.set_pace(4); assert economy.day_at(now()) = n and economy.day_at(now() + interval '6 hours') = n + 1;
end $$;
rollback;
\echo economy: ok
