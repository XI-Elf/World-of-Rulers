-- Construction lifecycle additions (run after all migrations, on isolated database).
-- Checks for the migration `construction`: the rules of the game itself, no test types (test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-000000000061', 'c1@test'), ('00000000-0000-0000-0000-000000000062', 'c2@test');
insert into public.characters(user_id, name, house, sex, look) values
  ('00000000-0000-0000-0000-000000000061', 'Ada', 'Reed', 'f', '2aa'), ('00000000-0000-0000-0000-000000000062', 'Bor', 'Oak', 'm', '2cc');
insert into public.settlements(character_id, founder_id, name, x, y, land, runs)
  select c.id, c.id, v.name, v.x, 100, 1077, '[]' from (values ('Ada', 'Home', 100), ('Bor', 'Away', 200), ('Ada', 'Second', 300)) v(lord, name, x) join public.characters c on c.name = v.lord;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from public.settlements where name = p $$;
create function pg_temp.lord() returns bigint language sql as $$ select id from public.characters where user_id = auth.uid() $$;
create function pg_temp.login(p int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000006' || p, true) $$;
create function pg_temp.hours(h numeric) returns void language plpgsql as $$
declare d interval := make_interval(secs => (h * 3600)::float8);
begin
  update economy.world set at0 = at0 - d; update economy.events set due_at = due_at - d; update economy.sites set starts_at = starts_at - d, ends_at = ends_at - d;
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
create function pg_temp.fits(p_x int, p_y int) returns text language sql as $$ select coalesce(string_agg(v, ',' order by o), '') from jsonb_array_elements_text(public.economy_hex(p_x, p_y)->'fits') with ordinality f(v, o) $$;
create function pg_temp.sound() returns void language plpgsql as $$
begin
  assert not exists (select 1 from (select q.settlement_id, coalesce(s.was, q.type) type, count(*) filter (where q.site_id is null or s.was is not null) n from economy.places q left join economy.sites s on s.id = q.site_id group by 1, 2) q
    full join (select * from economy.works where count > 0) w using (settlement_id, type) where coalesce(q.n, 0) <> coalesce(w.count, 0)), 'places and works differ';
  assert not exists (select 1 from economy.sites s where not exists (select 1 from economy.places q where q.site_id = s.id) or (select count(*) from economy.events e where e.kind = 'built' and e.ref = s.id) <> 1), 'a site without a place or an end';
  assert (select value from economy.report() where what = 'gap') = 0, 'money';
end $$;


do $$
declare v_home bigint := pg_temp.id('Home'); j jsonb; k uuid := gen_random_uuid(); n bigint; a numeric[]; quote jsonb;
begin
  perform pg_temp.login(1);
  insert into public.domain_cells(x,y,settlement_id) select x,y,v_home from generate_series(84,116) x,generate_series(84,116) y;
  perform public.economy_open(v_home,'{"arable":900,"forest":80,"rough":80,"water":40,"stone":33,"iron":33}');
  perform public.economy_ground(v_home,(select jsonb_agg(jsonb_build_array(84+i,84,repeat('1',33))) from generate_series(0,32) i));
  perform pg_temp.stand(101,100);
  -- A retry cannot consume the same material twice.
  j:=public.economy_do(v_home,'build',pg_temp.at('hut1',101,100),k);
  a:=pg_temp.qty('timber,nails,screws');
  assert public.economy_do(v_home,'build',pg_temp.at('hut1',101,100),k)=j;
  assert pg_temp.qty('timber,nails,screws')=a;
  assert (select reserved from economy.sites where settlement_id=v_home)='{"timber":12000,"nails":25000,"screws":3000}';
  -- A recipe edit after starting cannot alter cancellation; restore the catalogue after the check.
  update economy.building_types set jobs='[]' where code='hut1';
  perform pg_temp.act('Home','cancel_build',jsonb_build_object('n',j->'sites'->0->'id'));
  assert pg_temp.qty('timber,nails,screws') = '{400,100,12}';
  update economy.building_types set jobs='[{"job":"carpentry","n":25,"need":{"timber":4000}},{"job":"cladding","n":25,"need":{"timber":7000,"nails":25000}},{"job":"joinery","n":10,"need":{"timber":1000,"screws":3000}}]' where code='hut1';
  perform pg_temp.act('Home','build',pg_temp.at('hut1',101,100));
  perform pg_temp.hours(10); perform public.economy_settlement(v_home);
  perform pg_temp.act('Home','build',pg_temp.at('hut2',101,100));
  perform pg_temp.hours(10); j:=public.economy_settlement(v_home);
  assert (j->>'housing')::int=20 and (j->>'storage_capacity')::int=10 and jsonb_array_length(j->'places')=1;
  -- Repair a two-stage building at 80% condition: 20% of both stages.
  update economy.places set condition_bp=8000,condition_day=economy.day_at(now()) where x=101 and y=100;
  quote:=public.economy_hex(101,100)->'repair';
  assert quote='{"minutes":240,"reserved":{"timber":4800,"nails":10000,"screws":1200}}',quote::text;
  a:=pg_temp.qty('timber,nails,screws');
  j:=pg_temp.act('Home','repair','{"x":101,"y":100}');
  assert j->'sites'->0->>'operation'='repair' and (j->>'housing')::int=20;
  assert pg_temp.qty('timber,nails,screws')=array[a[1]-4.8,a[2]-10,a[3]-1.2];
  assert pg_temp.walk(100,101)='pawn: busy';
  perform pg_temp.hours(2);
  j:=pg_temp.act('Home','cancel_build',jsonb_build_object('n',j->'sites'->0->'id'));
  assert pg_temp.qty('timber,nails,screws')=array[a[1]-2.4,a[2]-5,a[3]-0.6];
  assert (select condition_bp from economy.places where x=101 and y=100)=8000;
  j:=pg_temp.act('Home','repair','{"x":101,"y":100}'); perform pg_temp.hours(4);
  j:=public.economy_settlement(v_home);
  assert j->'sites'='[]' and j->'works'->'hut2'='[1,0]' and jsonb_array_length(j->'places')=1;
  assert (select condition_bp from economy.places where x=101 and y=100)=10000;
  assert (select quality_bp from economy.places where x=101 and y=100)=5000;
  assert (j->>'storage_capacity')::int=10 and (j->>'housing')::int=20;
  perform pg_temp.sound();
end $$;
rollback;
\echo construction lifecycle: ok
