-- Checks for the choice of materials in `construction_works`: replacements of the almanac, buying one good from the merchant or a given offer
-- (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
\ir fixture_goods.inc.sql
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000081', 'm1@test'), ('00000000-0000-0000-0000-000000000082', 'm2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000081', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000082', 'Bor', 'Oak', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Home', 100), ('Bor', 'Away', 200)) v(lord, name, x) join public.characters c on c.name = v.lord;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000008' || p, true) $$;
create function pg_temp.act(p text, p_action text, p_args jsonb) returns jsonb language plpgsql as $$
begin delete from private.rate_limits; return public.economy_do(pg_temp.id(p), p_action, p_args, gen_random_uuid()); end $$;
create function pg_temp.err(p text, p_action text, p_args jsonb) returns text language plpgsql as $$
begin perform pg_temp.act(p, p_action, p_args); return 'none'; exception when others then return replace(sqlerrm, 'economy: ', ''); end $$;
create function pg_temp.qty(p text, p_good text) returns numeric language sql as $$ select s.qty / 1000.0 from economy.stocks s join economy.resources r on r.id = s.resource where s.settlement_id = pg_temp.id(p) and r.code = p_good $$;
create function pg_temp.cash(p text) returns bigint language sql as $$ select cash from economy.towns where settlement_id = pg_temp.id(p) $$;
create function pg_temp.sound() returns void language plpgsql as $$
begin
  assert not exists (select 1 from economy.audit()), (select string_agg(a, '; ') from economy.audit() a);
  assert (select value from economy.report() where what = 'gap') = 0, 'money';
end $$;

do $$
declare s text; j jsonb; v_cash bigint; v_offer bigint; v_best bigint; v_jobs jsonb; v_nails numeric; v_stone numeric;
begin
  select jobs into v_jobs from economy.building_types where code = 'barn1';
  assert economy.swapped(v_jobs, null) = v_jobs and v_jobs->2->'need' = '{"timber":1000,"nails":3000}' and not exists (select 1 from economy.resources where code = 'screws') and not exists (select 1 from economy.building_types where jobs::text like '%screws%'), 'there are no screws';
  assert (select bool_and(not v ? 'extra') from economy.building_types b, jsonb_array_elements(b.jobs) v where b.code not like 'barn%' and b.code not like 'street%' and b.code !~ '_s\d+$' and b.code !~ '^(square|market)\d' and b.code !~ '_sp$'), 'the almanac has no recipe of huts';

  perform pg_temp.login(1);
  insert into public.domain_cells(x, y, settlement_id) select gx, gy, pg_temp.id('Home') from generate_series(90, 110) gx, generate_series(90, 110) gy;
  foreach s in array array['Home', 'Away'] loop
    perform public.economy_open(pg_temp.id(s), '{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}');
    perform public.economy_ground(pg_temp.id(s), (select jsonb_agg(jsonb_build_array(90 + i, q.x - 10, repeat('1', 21))) from generate_series(0, 20) i, public.settlements q where q.name = s));
  end loop;
  assert pg_temp.err('Home', 'buy', '{"resource":"nails","n":5,"to":1000000000}') = 'no_market', 'the merchant comes only to a market';

  insert into economy.places(x, y, settlement_id, type) select q.x, 100, q.id, 'market' from public.settlements q where q.name in ('Home', 'Away') on conflict (x, y) do update set type = 'market';
  insert into economy.works(settlement_id, type, count, crew) select id, 'market', 1, 0 from public.settlements where name in ('Home', 'Away') on conflict (settlement_id, type) do update set count = 1;
  insert into economy.places(x, y, settlement_id, type) values (101, 100, pg_temp.id('Home'), 'yard'), (102, 100, pg_temp.id('Home'), 'hut1');
  insert into economy.works(settlement_id, type, count, crew) values (pg_temp.id('Home'), 'yard', 1, 0), (pg_temp.id('Home'), 'hut1', 1, 0) on conflict (settlement_id, type) do update set count = 1;
  insert into public.pawns(character_id, x, y) select id, 104, 100 from public.characters where name = 'Ada';

  -- the merchant: whole units of one good, not dearer than agreed
  v_cash := pg_temp.cash('Home'); v_nails := pg_temp.qty('Home', 'nails');
  assert pg_temp.err('Home', 'buy', '{"resource":"nails","n":40,"to":2499999}') = 'stale' and pg_temp.err('Home', 'buy', '{"resource":"nails","n":0,"to":1}') = 'bad_request'
    and pg_temp.err('Home', 'buy', '{"n":4,"to":1000000}') = 'bad_request' and pg_temp.err('Home', 'buy', '{"resource":"nails","n":4,"to":1000000,"offer":"x"}') = 'bad_request' and pg_temp.err('Home', 'buy', '{"resource":"nails","n":4}') = 'bad_request', 'refusals';
  perform pg_temp.act('Home', 'buy', '{"resource":"nails","n":40,"to":2500000}');
  assert pg_temp.cash('Home') = v_cash - 2500000 and pg_temp.qty('Home', 'nails') = v_nails + 40, 'forty nails'; perform pg_temp.sound();

  -- a replacement (the recipes have none since there are no screws: a made-up one, granite for the nails of joinery)
  update economy.building_types b set jobs = jsonb_set(b.jobs, '{2,alt}', '{"nails":["granite"]}') where b.code = 'hut1';
  v_nails := pg_temp.qty('Home', 'nails'); v_stone := pg_temp.qty('Home', 'granite');
  assert pg_temp.err('Home', 'build', '{"type":"hut1","x":104,"y":100,"swap":{"joinery":{"nails":"tools"}}}') = 'bad_request'
    and pg_temp.err('Home', 'build', '{"type":"hut1","x":104,"y":100,"swap":{"cladding":{"nails":"granite"}}}') = 'bad_request'
    and pg_temp.err('Home', 'build', '{"type":"hut1","x":104,"y":100,"swap":{"masonry":{"nails":"granite"}}}') = 'bad_request'
    and pg_temp.err('Home', 'build', '{"type":"hut1","x":104,"y":100,"swap":{"joinery":["granite"]}}') = 'bad_request' and pg_temp.err('Home', 'build', '{"type":"hut1","x":104,"y":100,"swap":5}') = 'bad_request', 'only what the recipe allows';
  j := pg_temp.act('Home', 'build', '{"type":"hut1","x":104,"y":100,"swap":{"joinery":{"nails":"granite"}}}');
  assert pg_temp.qty('Home', 'nails') = v_nails - 25 and pg_temp.qty('Home', 'granite') = v_stone - 3 and j->'sites'->0->'jobs'->2->'need' = '{"timber":[1000,0],"granite":[3000,0]}', 'the hut took granite'; perform pg_temp.sound();
  perform pg_temp.act('Home', 'cancel_build', jsonb_build_object('n', j->'sites'->0->'id')); assert pg_temp.qty('Home', 'nails') = v_nails and pg_temp.qty('Home', 'granite') = v_stone, 'and gave it back';
  assert exists (select 1 from public.cell_events where x = 104 and y = 100 and kind = 'cancel' and building = 'hut1') and not exists (select 1 from public.cell_events where x = 104 and y = 100 and kind = 'built'), 'the log: cancelled, no end (migration cell_log_more)';
  -- what is missing is counted with the replacement too
  perform economy.take(pg_temp.id('Home'), 10::smallint, ((v_nails - 25) * 1000)::bigint);
  v_cash := pg_temp.cash('Home'); perform pg_temp.act('Home', 'supply', '{"type":"hut1","to":0,"swap":{"joinery":{"nails":"granite"}}}'); assert pg_temp.cash('Home') = v_cash, 'nothing is missing';
  perform pg_temp.act('Home', 'supply', '{"type":"hut1","to":1000000}'); assert pg_temp.qty('Home', 'nails') = 28, 'three more nails'; perform pg_temp.sound();

  -- the author, 01.01.2027: no new buildings, only those of the encyclopedia and the almanac (docs/almanac-places.md says where each is described)
  assert (select string_agg(code, ',' order by sort) from economy.building_types where code !~ '_s\d+$' and code !~ '^(square|market)\d' and code !~ '_sp$') = 'market,hut1,hut2,hut3,hut4,hut5,hut6,yard,barn1,barn2,barn3,barn4,square,street_ew1,street_ew2,street_ew3,street_ew4,street_ew5,street_enw1,street_enw2,street_enw3,street_enw4,street_enw5,street_esw1,street_esw2,street_esw3,street_esw4,street_wne1,street_wne2,street_wne3,street_wne4,street_wne5,street_wse1,street_wse2,street_wse3,street_wse4,street_wse5,street_nese1,street_nese2,street_nese3,street_nese4,street_nese5,street_nesw1,street_nesw2,street_nesw3,street_nesw4,street_nwse1,street_nwse2,street_nwse3,street_nwse4,street_nwse5,street_nwsw1,street_nwsw2,street_nwsw3,street_nwsw4,street_nwsw5', 'a building that the encyclopedia does not have';
  -- the lord has 50 in every skill: a lack of 30 only spoils the quality, a greater one asks for a specialist
  assert (select bool_and((v->>'min')::int <= 50) from economy.building_types b, jsonb_array_elements(economy.recipe(b.jobs)) v where b.code !~ '_s\d+$' and b.code !~ '^(square|market)\d' and b.code !~ '_sp$'), 'the lord can build everything there is'; -- of the almanac not all: almanac_a_v_test.sql
  assert economy.recipe('[{"job":"carpentry","n":80},{"job":"joinery","n":81},{"job":"cladding","n":10}]') @> '[{"job":"carpentry","min":50},{"job":"joinery","min":51},{"job":"cladding","min":0}]', 'thirty';
  update economy.building_types b set jobs = jsonb_set(b.jobs, '{2,level}', '81') where b.code = 'hut1';
  assert pg_temp.err('Home', 'build', '{"type":"hut1","x":104,"y":100}') = 'low_skill' and pg_temp.qty('Home', 'nails') = 28 and not exists (select 1 from economy.sites), 'a specialist is needed'; perform pg_temp.sound();

  -- offers of another lord: the better goods cost more, and it is they that are bought
  update economy.batches set quality = 9000 where settlement_id = pg_temp.id('Away') and resource = 10;
  insert into economy.routes values (least(pg_temp.id('Home'), pg_temp.id('Away')), greatest(pg_temp.id('Home'), pg_temp.id('Away')), 100);
  perform pg_temp.login(2);
  perform pg_temp.act('Away', 'order', jsonb_build_object('to', pg_temp.id('Away'), 'resource', 'nails', 'side', 'sell', 'price', 90000, 'n', 6));
  select id into v_best from economy.orders where side = 'sell' and quality = 9000;
  perform economy.take(pg_temp.id('Away'), 10::smallint, 106000); perform economy.put(pg_temp.id('Away'), economy.reserve_of(pg_temp.id('Away')), 10::smallint, 6000, 3000, 'made');
  perform pg_temp.act('Away', 'order', jsonb_build_object('to', pg_temp.id('Away'), 'resource', 'nails', 'side', 'sell', 'price', 40000, 'n', 2));
  assert pg_temp.err('Away', 'buy', jsonb_build_object('resource', 'nails', 'n', 1, 'to', 1000000, 'offer', v_best)) = 'own_order' and public.economy_offers(pg_temp.id('Away'), 'nails') = '[]', 'not from oneself';
  begin perform public.economy_offers(pg_temp.id('Home'), 'nails'); assert false; exception when sqlstate '22023' then null; end;
  perform pg_temp.login(1);
  j := public.economy_offers(pg_temp.id('Home'), 'nails');
  assert jsonb_array_length(j) = 2 and j->0->>'quality' = '3000' and j->1->>'id' = v_best::text and j->1->>'units' = '6' and j->1->>'road' = '100' and j->1->>'way' = '0' and public.economy_offers(pg_temp.id('Home'), 'granite') = '[]', 'offers';
  v_cash := pg_temp.cash('Home');
  assert pg_temp.err('Home', 'buy', jsonb_build_object('resource', 'nails', 'n', 7, 'to', 1000000000, 'offer', v_best)) = 'gone' and pg_temp.err('Home', 'buy', jsonb_build_object('resource', 'granite', 'n', 1, 'to', 1000000000, 'offer', v_best)) = 'gone'
    and pg_temp.err('Home', 'buy', jsonb_build_object('resource', 'nails', 'n', 4, 'to', 479999, 'offer', v_best)) = 'stale', 'refusals of an offer';
  j := pg_temp.act('Home', 'buy', jsonb_build_object('resource', 'nails', 'n', 4, 'to', 480000, 'offer', v_best)); -- (90000 + 100 × 300) × 4
  assert pg_temp.cash('Home') = v_cash - 480000 and jsonb_array_length(j->'carts') = 1 and pg_temp.qty('Home', 'nails') = 28, 'the cart is on its way'; perform pg_temp.sound();
  update economy.events set due_at = due_at - interval '1 hour'; update economy.shipments set arrives_at = arrives_at - interval '1 hour';
  perform public.economy_settlement(pg_temp.id('Home'));
  assert pg_temp.qty('Home', 'nails') = 32 and (select sum(qty) from economy.batches where settlement_id = pg_temp.id('Home') and resource = 10 and quality = 9000) = 4000, 'the good ones have come';
  v_cash := pg_temp.cash('Away'); perform pg_temp.login(2); perform public.economy_settlement(pg_temp.id('Away'));
  assert pg_temp.cash('Away') = v_cash + 349200 and (select open_units from economy.orders where id = v_best) = 2, 'paid, less the fee'; perform pg_temp.sound();
  perform pg_temp.login(1); perform pg_temp.act('Home', 'buy', jsonb_build_object('resource', 'nails', 'n', 2, 'to', 240000, 'offer', v_best));
  assert (select status = 'done' and escrow = 0 from economy.orders where id = v_best) and pg_temp.err('Home', 'buy', jsonb_build_object('resource', 'nails', 'n', 1, 'to', 240000, 'offer', v_best)) = 'gone', 'sold out'; perform pg_temp.sound();
end $$;
rollback;
\echo ok
