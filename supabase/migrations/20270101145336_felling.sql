-- Trees are objects on the terrain, as buildings are (the author, 01.01.2027: «при постройки на деревьях должно закладываться время на их
-- вырубку… процес стройки принесёт не только здание но и соответсвенный тип дерева»; docs/felling.md). A building raised on a hex with
-- trees begins with the work «felling» (its time by the kind and age of the trees, the author: ancient larches 15 hours a tree, young ones 10),
-- and when it is over the wood of that
-- kind of tree comes to the storages and the trees are gone from the hex for good. Nothing is dropped. Apply after `almanac_places`.

-- ---------- wood of each kind of tree ----------
-- «Древесина [Oak]» of the reference book is the timber of today; birch and pine give their own wood. Price and bulk: as timber (ours).
insert into economy.resources(id, code, price, bulk, spoil, food, vol, step, stores) values
  (11, 'birch_timber', 600000, 2, 0, false, 1000000, 1, '{yard,general}'), (12, 'pine_timber', 600000, 2, 0, false, 1000000, 1, '{yard,general}');

-- ---------- the lord fells trees ----------
-- Tree felling (Рубка деревьев) is a skill like the others: 50 for every lord, as the rest.
alter table economy.units alter column skills set default '{"surveying":50,"earthworks":50,"carpentry":50,"cladding":50,"joinery":50,"masonry":50,"felling":50}';
update economy.units set skills = skills || '{"felling":50}' where not skills ? 'felling';

-- ---------- trees of a hex ----------
alter table economy.plots
  add column trees jsonb,  -- { sp, stage, dead, n, good, wood, q, work }: what grows and what felling yields (wood: thousandths, q: 1/100 %, work: seconds of felling); {}: none; null: not known yet
  add column felled boolean not null default false; -- felled by a player: no trees any more, also when the building is pulled down
alter table economy.sites add column wood jsonb; -- the trees of the hex while they are still to be felled; null: none or already felled

-- Only the function `economy`: the trees of the domain, once (supabase/functions/_shared/trees.js). p_cells: [[x, y, { … }], …], the hexes with trees;
-- every other hex of the domain has none. The square in the centre has none.
create function public.economy_trees(p_settlement bigint, p_cells jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from economy.towns t where t.settlement_id = p_settlement for no key update;
  if not found then perform economy.fail('closed'); end if;
  if jsonb_typeof(p_cells) <> 'array' then perform economy.fail('bad_request'); end if;
  update economy.plots p set trees = case when p.centre or p.land = 7 then '{}' else c.v end
    from (select (r->>0)::int x, (r->>1)::int y, r->2 v from jsonb_array_elements(p_cells) r
           where jsonb_typeof(r->2) = 'object' and (r->2->>'n')::int between 1 and 4 and (r->2->>'wood')::bigint >= 0 and (r->2->>'q')::int between 0 and 10000
             and (r->2->>'work')::int between 60 and 4 * 86400 and (r->2->>'work')::int % 60 = 0
             and exists (select 1 from economy.resources g where g.code = r->2->>'good')) c
   where p.settlement_id = p_settlement and p.x = c.x and p.y = c.y and p.trees is null;
  update economy.plots p set trees = '{}' where p.settlement_id = p_settlement and p.trees is null;
end $$;
revoke all on function public.economy_trees(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.economy_trees(bigint, jsonb) to service_role;

-- The work of felling the trees of a hex, or null: none, or not known yet. Its seconds come with the trees (supabase/functions/_shared/trees.js,
-- fellSeconds: larches 10 hours young, 15 ancient, other kinds by the weight of their wood), whole minutes; the skill asked for 10
-- (the reference book: «Вырубка деревьев x10»); as every work but surveying it needs a tool.
create function economy.felling(g economy.plots) returns jsonb language sql immutable set search_path = '' as $$
  select case when not g.felled and g.trees ? 'work' then jsonb_build_object('job', 'felling', 'n', (g.trees->>'work')::numeric / 600, 'level', 10) end;
$$;

-- The trees of a construction are down: their wood goes to the storages (what does not fit lies outside, it is the settlement's own),
-- the hex has no trees any more. Once.
create function economy.fell(p_site bigint) returns void language plpgsql set search_path = '' as $$
declare s economy.sites; q economy.places; v_good smallint;
begin
  select * into s from economy.sites x where x.id = p_site;
  if s.wood is null then return; end if;
  select * into q from economy.places p where p.site_id = p_site;
  select r.id into v_good from economy.resources r where r.code = s.wood->>'good';
  if v_good is not null and (s.wood->>'wood')::bigint > 0 then perform economy.stow(s.settlement_id, v_good, (s.wood->>'wood')::bigint, (s.wood->>'q')::int, 'felled', true); end if;
  update economy.sites x set wood = null where x.id = p_site;
  update economy.plots g set trees = '{}', felled = true where g.x = q.x and g.y = q.y;
end $$;

-- As in `construction_works`; new: the wood comes when the felling is over.
create or replace function economy.advance(p_site bigint, p_until timestamptz, p_dry boolean) returns timestamptz language plpgsql set search_path = '' as $$
declare s economy.sites; q economy.places; js economy.jobs[]; h economy.hand[]; u economy.hand; k int := 1; n int; i int; v_at timestamptz; v_left bigint; v_step bigint; v_rate bigint; v_hands int; v_gain bigint;
  v_rest boolean; v_to timestamptz; v_days bigint := 0; g record; v_want bigint; v_worth numeric;
begin
  select * into s from economy.sites x where x.id = p_site;
  if not found or s.legacy then return s.ends_at; end if;
  select array_agg(j order by j.seq) into js from economy.jobs j where j.site_id = p_site;
  select array_agg(row(c.unit_id, w.energy, c.resting, w.tools, w.skills, w.health, 0)::economy.hand order by c.since, c.unit_id) into h from economy.crew c join economy.units w on w.id = c.unit_id where c.site_id = p_site;
  n := array_length(js, 1); v_at := s.at;
  while k <= n and js[k].done >= js[k].work * 1000000 loop k := k + 1; end loop;
  while k <= n loop
    v_left := case when p_until is null then 1000000000 else floor(extract(epoch from p_until - v_at)) end;
    exit when v_left <= 0;
    v_rate := 0; v_hands := 0; v_rest := false; v_step := v_left;
    for i in 1..coalesce(array_length(h, 1), 0) loop
      u := h[i]; u.rate := 0;
      if u.resting then v_rest := true; v_step := least(v_step, greatest(1, (96000 - u.energy + 3) / 4));
      elsif v_hands < js[k].hands and u.health > 0 and coalesce((u.skills->>js[k].job)::int, 0) >= js[k].min and (not js[k].tool or cardinality(u.tools) > 0) then
        u.rate := (5000 + coalesce((u.skills->>js[k].job)::int, 0) * 100)::bigint * u.health / 10000;
        v_hands := v_hands + 1; v_rate := v_rate + u.rate; v_step := least(v_step, greatest(1, u.energy - 24000));
        if js[k].tool then v_step := least(v_step, u.tools[1]); end if;
      end if;
      h[i] := u;
    end loop;
    if v_rate > 0 then v_step := least(v_step, (js[k].work * 1000000 - js[k].done + v_rate * 100 - 1) / (v_rate * 100));
    elsif not v_rest and p_until is null then return null; end if;
    v_to := v_at + make_interval(secs => v_step);
    if v_rate = 0 then v_days := v_days + economy.day_at(v_to) - economy.day_at(v_at); end if; -- nobody works: the old building wears
    for i in 1..coalesce(array_length(h, 1), 0) loop
      u := h[i];
      if u.rate > 0 then
        v_gain := v_step * u.rate * 100;
        js[k].made := js[k].made + v_gain; js[k].skilled := js[k].skilled + v_gain::numeric * (u.skills->>js[k].job)::int;
        u.energy := u.energy - v_step; u.resting := u.energy <= 24000;
        if js[k].tool then u.tools[1] := u.tools[1] - v_step; if u.tools[1] <= 0 then u.tools := u.tools[2:]; end if; end if;
      else
        u.energy := least(120000, u.energy + 4 * v_step);
        if u.energy >= 96000 then u.resting := false; end if;
      end if;
      h[i] := u;
    end loop;
    js[k].done := least(js[k].work * 1000000, js[k].done + v_step * v_rate * 100);
    if js[k].done = js[k].work * 1000000 then k := k + 1; end if;
    v_at := v_to;
  end loop;
  if not p_dry then
    update economy.jobs j set done = v.done, made = v.made, skilled = v.skilled from unnest(js) v where j.site_id = p_site and j.seq = v.seq and j.done <> v.done;
    update economy.units w set energy = v.energy, energy_at = v_at, tools = v.tools from unnest(h) v where w.id = v.unit;
    update economy.crew c set resting = v.resting from unnest(h) v where c.unit_id = v.unit and c.resting <> v.resting;
    update economy.sites x set at = v_at where x.id = p_site;
    if s.op <> 'build' then
      select * into q from economy.places p where p.site_id = p_site;
      update economy.places p set condition = case when (select b.wears from economy.building_types b where b.code = p.type) then greatest(1, p.condition - 10 * v_days) else p.condition end, condition_day = economy.day_at(v_at) where p.id = q.id;
    end if;
    for g in select d.*, j.work, j.done, r.step from economy.job_goods d join economy.jobs j using (site_id, seq) join economy.resources r on r.id = d.resource where d.site_id = p_site and j.done > 0 order by d.seq, d.resource loop
      v_want := floor(g.need::numeric * g.done / (g.work * 1000000) / g.step) * g.step;
      if v_want > g.used then
        v_worth := economy.consume('site', p_site, g.resource, v_want - g.used);
        update economy.job_goods d set used = v_want, worth = d.worth + v_worth where d.site_id = p_site and d.seq = g.seq and d.resource = g.resource;
      end if;
    end loop;
    if s.wood is not null and exists (select 1 from economy.jobs j where j.site_id = p_site and j.job = 'felling' and j.done >= j.work * 1000000) then perform economy.fell(p_site); end if; -- the trees are down
  end if;
  return case when k > n then v_at end;
end $$;


-- As in `construction_works`; new: the felling is neither a part of the building (its repair, its quality) nor left undone.
create or replace function economy.finish(p_site bigint) returns void language plpgsql set search_path = '' as $$
declare s economy.sites; q economy.places; b economy.building_types; v_quality numeric := 5000; v_work numeric; v_old numeric; v_made jsonb;
begin
  select * into s from economy.sites x where x.id = p_site;
  select * into q from economy.places p where p.site_id = p_site;
  select * into b from economy.building_types t where t.code = s.type;
  perform economy.fell(p_site); -- as a rule already done when the felling was over
  if s.legacy then v_made := economy.recipe(b.jobs);
  else
    if exists (select 1 from economy.jobs j where j.site_id = p_site and j.done < j.work * 1000000) or exists (select 1 from economy.job_goods d where d.site_id = p_site and d.used < d.need) then raise exception 'economy: construction % is not over', p_site; end if;
    -- a work: 60 % goods, 30 % skill against the level asked for (equal: 50 %, each point of skill: 1 %), 10 % tool (all the same for now)
    select round(sum(v.q * v.work) / sum(v.work)) into v_quality from (select j.work, least(10000, greatest(0, round(0.6 * coalesce((select avg(d.worth / d.need) from economy.job_goods d where d.site_id = p_site and d.seq = j.seq), 5000)
      + 0.3 * least(10000, greatest(0, 5000 + 100 * (j.skilled / j.made - j.level))) + 0.1 * 5000))) q from economy.jobs j where j.site_id = p_site and j.job <> 'felling') v;
    select jsonb_agg(jsonb_build_object('job', j.job, 'work', j.work, 'level', j.level, 'min', j.min, 'hands', j.hands, 'tool', j.tool,
      'need', (select coalesce(jsonb_object_agg(r.code, d.need), '{}') from economy.job_goods d join economy.resources r on r.id = d.resource where d.site_id = p_site and d.seq = j.seq)) order by j.seq) into v_made from economy.jobs j where j.site_id = p_site and j.job <> 'felling';
  end if;
  perform economy.note(p_site, true, s.at, case when s.op <> 'repair' then v_quality::int end);
  if s.op = 'repair' then
    update economy.places set condition = least(10000, condition + s.lack), condition_day = economy.day_at(s.at), site_id = null where id = q.id;
  else
    if s.op = 'upgrade' then
      select coalesce(sum((j->>'work')::numeric), 0) into v_old from jsonb_array_elements(q.made) j;
      select sum((j->>'work')::numeric) into v_work from jsonb_array_elements(v_made) j;
      v_quality := round((q.quality * v_old + v_quality * v_work) / (v_old + v_work));
    end if;
    update economy.places set type = s.type, site_id = null, quality = v_quality, condition = 10000, condition_day = economy.day_at(case when s.legacy then s.ends_at else s.at end),
      made = case when s.op = 'upgrade' then made else '[]' end || v_made where id = q.id;
    if b.store > 0 then
      insert into economy.storages(settlement_id, place_id, kind, capacity) values (s.settlement_id, q.id, b.kind, b.store * 1000000000::bigint)
        on conflict (place_id) do update set capacity = excluded.capacity;
    end if;
  end if;
  update economy.units u set energy_at = s.at from economy.crew c where c.unit_id = u.id and c.site_id = p_site;
  delete from economy.sites x where x.id = p_site;
end $$;

-- As in `construction_works`; new: a building on a hex with trees begins with felling them.
create or replace function public.economy_do(p_id bigint, p_action text, p_args jsonb, p_command uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_res jsonb; a jsonb := coalesce(p_args, '{}'); t economy.towns; b economy.building_types; r economy.resources; o economy.orders;
  v_type text := a->>'type'; v_x int; v_y int; v_lord bigint; v_plot economy.plots; v_n bigint; v_site economy.sites; v_money bigint; v_left numeric; v_to bigint; v_road int; v_was text; v_need record;
  v_digest text := md5(p_id || ' ' || p_action || ' ' || a::text); v_old economy.commands; v_unit economy.units; v_other bigint; v_place economy.places; v_recipe jsonb; v_op text; v_lack int; v_i bigint; v_fell jsonb;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_command is null or jsonb_typeof(a) <> 'object' or pg_column_size(a) > 2000 then perform economy.fail('bad_request'); end if;
  insert into economy.commands(user_id, id, digest) values (v_user, p_command, v_digest) on conflict do nothing; -- waits for the same command in another request
  if not found then
    select * into v_old from economy.commands c where c.user_id = v_user and c.id = p_command;
    if v_old.digest is distinct from v_digest and v_old.digest is not null then perform economy.fail('bad_command'); end if;
    return coalesce(v_old.result, public.economy_settlement(p_id)); -- an old one: its answer is no longer kept
  end if;
  if not private.rate_hit('economy:' || v_user::text, 60, 120) then raise exception 'too many' using errcode = '54000'; end if;
  if random() < 0.01 then update economy.commands set result = null where at < now() - interval '7 days' and result is not null; end if; -- the number stays: it is never used again
  if not economy.owned(p_id) then perform economy.fail('not_yours'); end if;
  select s.character_id into v_lord from public.settlements s where s.id = p_id;
  -- another settlement this command touches: where the lord is at work, or where a cart goes
  if p_action = 'ship' then begin v_other := (a->>'to')::bigint; exception when others then perform economy.fail('bad_request'); end;
  elsif p_action in ('build', 'repair', 'resume', 'tool', 'equip') then
    select x.settlement_id into v_other from economy.units u join economy.crew c on c.unit_id = u.id join economy.sites x on x.id = c.site_id where u.character_id = v_lord;
  end if;
  for v_i in select distinct v from unnest(array[p_id, v_other]) v where v is not null order by v loop
    if not economy.sync(v_i) then perform economy.fail('closed'); end if;
  end loop;
  select * into t from economy.towns where settlement_id = p_id;

  if v_type is not null then
    select * into b from economy.building_types where code = v_type;
    if not found then perform economy.fail('bad_request'); end if;
  end if;
  if a ? 'resource' then
    select * into r from economy.resources where code = a->>'resource';
    if not found then perform economy.fail('bad_request'); end if;
  end if;
  begin
    v_n := (a->>'n')::bigint; v_to := (a->>'to')::bigint; v_x := (a->>'x')::int; v_y := (a->>'y')::int;
  exception when others then perform economy.fail('bad_request');
  end;

  if p_action in ('build', 'repair', 'resume', 'raze') then -- in person: the lord of the settlement stands on the hex
    if v_x is null or v_y is null or (p_action = 'build' and b.code is null) then perform economy.fail('bad_request'); end if;
    perform 1 from public.pawns p where p.character_id = v_lord and p.x = v_x and p.y = v_y and not private.pawn_walks(p) for update; -- one work at a time
    if not found then perform economy.fail('not_here'); end if;
    select * into v_plot from economy.plots g where g.x = v_x and g.y = v_y and g.settlement_id = p_id;
    if not found then perform economy.fail('not_domain'); end if;
    select * into v_place from economy.places q where q.x = v_x and q.y = v_y and q.settlement_id = p_id;
  end if;

  case p_action
  when 'build', 'repair' then
    if private.pawn_works(v_lord) then perform economy.fail('busy'); end if;
    if p_action = 'repair' then
      if v_place.id is null then perform economy.fail('gone'); end if;
      if v_place.site_id is not null then perform economy.fail('taken'); end if;
      v_lack := 10000 - economy.worn(v_place, economy.day_at(now()));
      if v_lack <= 0 then perform economy.fail('no_repair'); end if;
      select * into b from economy.building_types where code = v_place.type;
      v_op := 'repair'; v_recipe := economy.repair_recipe(v_place.made, v_lack);
    else
      if v_place.site_id is not null or (v_place.id is not null and v_place.type is distinct from b.base) then perform economy.fail('taken'); end if;
      if not economy.fits(v_plot, b) then perform economy.fail('bad_hex'); end if;
      if (a ? 'version') and a->>'version' is distinct from b.version::text then perform economy.fail('stale'); end if;
      if b.land is not null and (t.land->>b.land)::bigint < (select coalesce(sum(w.count * x.cells), 0) from economy.works w join economy.building_types x on x.code = w.type where w.settlement_id = p_id and x.land = b.land)
        + (select coalesce(sum(case when w.land = x.land then greatest(0, x.cells - w.cells) else x.cells end), 0) from economy.sites s join economy.building_types x on x.code = s.type left join economy.building_types w on w.code = s.was where s.settlement_id = p_id and s.op <> 'repair' and x.land = b.land)
        + greatest(0, b.cells - coalesce((select x.cells from economy.building_types x where x.code = b.base and x.land = b.land), 0)) then
        perform economy.fail('no_land');
      end if;
      v_op := case when v_place.id is null then 'build' else 'upgrade' end; v_recipe := economy.recipe(economy.swapped(b.jobs, a->'swap'));
      if v_op = 'build' then v_fell := economy.felling(v_plot); end if; -- trees on the hex: they are felled first
      if v_fell is not null then v_recipe := economy.recipe(jsonb_build_array(v_fell)) || v_recipe; end if;
    end if;
    insert into economy.sites(settlement_id, type, was, lord_id, op, lack, wood) values (p_id, b.code, case when v_op <> 'build' then v_place.type end, v_lord, v_op, coalesce(v_lack, 0), case when v_fell is not null then v_plot.trees end) returning * into v_site;
    if v_op = 'build' then insert into economy.places(x, y, settlement_id, type, site_id) values (v_x, v_y, p_id, b.code, v_site.id);
    else update economy.places q set site_id = v_site.id, condition = economy.worn(q, economy.day_at(now())), condition_day = economy.day_at(now()) where q.id = v_place.id; end if; -- the old stage stands and serves meanwhile
    insert into economy.jobs(site_id, seq, job, work, level, min, hands, tool)
      select v_site.id, e.n, j->>'job', (j->>'work')::numeric::bigint, (j->>'level')::numeric, (j->>'min')::int, (j->>'hands')::int, (j->>'tool')::boolean from jsonb_array_elements(v_recipe) with ordinality e(j, n);
    insert into economy.job_goods(site_id, seq, resource, need)
      select v_site.id, e.n, g.id, v.value::numeric::bigint from jsonb_array_elements(v_recipe) with ordinality e(j, n) cross join lateral jsonb_each_text(j->'need') v join economy.resources g on g.code = v.key;
    for v_need in select g.resource, sum(g.need)::bigint need from economy.job_goods g where g.site_id = v_site.id group by 1 order by 1 loop perform economy.hold(p_id, v_need.resource, v_need.need, 'site', v_site.id); end loop;
    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (v_x, v_y, case when v_op = 'repair' then 'repair' else 'build' end, v_lord, p_id, b.code);
  when 'pause' then -- the lord is free; the materials stay set aside
    select * into v_site from economy.sites where id = v_n and settlement_id = p_id and not legacy;
    if not found then perform economy.fail('gone'); end if;
    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_site.id;
    delete from economy.crew c where c.site_id = v_site.id;
    perform economy.plan(v_site.id);
  when 'resume' then
    select * into v_site from economy.sites where id = v_place.site_id and not legacy;
    if not found then perform economy.fail('gone'); end if;
    if v_site.ends_at is not null then perform economy.fail('busy'); end if;
    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_site.id and u.character_id = v_lord; -- stood here without a tool
    delete from economy.crew c using economy.units u where u.id = c.unit_id and c.site_id = v_site.id and u.character_id = v_lord;
    update economy.sites set at = now(), lord_id = v_lord where id = v_site.id;
    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
  when 'cancel_build' then -- the materials not used yet are free again; the stage that was being replaced or mended stays
    select * into v_site from economy.sites where id = v_n and settlement_id = p_id;
    if not found then perform economy.fail('gone'); end if;
    if v_site.legacy then -- begun by the old rules: a share of the materials by the time left
      select * into b from economy.building_types where code = v_site.type;
      for v_need in select d.resource, floor(d.qty * greatest(0, least(1, extract(epoch from v_site.ends_at - now()) / extract(epoch from v_site.ends_at - v_site.starts_at))))::bigint qty from economy.needs(b.jobs) d loop
        perform economy.stow(p_id, v_need.resource, v_need.qty, 5000, 'cancelled', true);
      end loop;
    end if;
    perform economy.release('site', v_n);
    perform economy.note(v_n, false, now(), null);
    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_n;
    if v_site.op = 'build' then delete from economy.places where site_id = v_n; else update economy.places set site_id = null where site_id = v_n; end if; -- first: a place without a site is a finished building
    delete from economy.sites where id = v_n;
    delete from economy.events where settlement_id = p_id and kind = 'built' and ref = v_n;
  when 'tool', 'equip' then -- one more tool into the hands of the lord: from the merchant or from the stock; two at most
    v_unit := economy.unit_of(v_lord);
    if cardinality(v_unit.tools) >= 2 then perform economy.fail('hands_full'); end if;
    if p_action = 'equip' then
      begin perform economy.take(p_id, 9::smallint, 1000); exception when sqlstate '22023' then perform economy.fail('no_tools'); end;
    else
      if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
      select x.price * 5 / 4 into v_money from economy.resources x where x.id = 9;
      if v_to < v_money then perform economy.fail('stale'); end if; -- `to`: the most the player agreed to pay
      perform economy.spend(p_id, 'merchant', v_money, 9::smallint, 1000);
    end if;
    update economy.units set tools = tools || 300000 where id = v_unit.id;
    for v_site in select x.* from economy.crew c join economy.sites x on x.id = c.site_id where c.unit_id = v_unit.id loop
      if v_site.settlement_id <> p_id and v_site.settlement_id is distinct from v_other then perform economy.fail('stale'); end if; -- went there this very moment: that settlement is not locked
      perform economy.plan(v_site.id);
    end loop;
  when 'supply' then -- the missing materials of a building or a repair, from the travelling merchant, in whole units: all or nothing
    if b.code is not null then v_recipe := economy.swapped(b.jobs, a->'swap');
    elsif v_x is null then perform economy.fail('bad_request');
    else
      select * into v_place from economy.places q where q.x = v_x and q.y = v_y and q.settlement_id = p_id and q.site_id is null;
      if not found then perform economy.fail('gone'); end if;
      v_recipe := economy.repair_recipe(v_place.made, 10000 - economy.worn(v_place, economy.day_at(now())));
    end if;
    if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
    v_money := 0;
    for v_need in select d.resource, x.price, ceil((d.qty - k.qty) / 1000.0)::bigint as units
      from economy.needs(v_recipe) d join economy.resources x on x.id = d.resource join economy.stocks k on k.settlement_id = p_id and k.resource = d.resource
     where d.qty > k.qty order by d.resource
    loop
      v_i := v_need.units * v_need.price * 5 / 4; v_money := v_money + v_i;
      if v_to < v_money then perform economy.fail('stale'); end if;
      perform economy.spend(p_id, 'merchant', v_i, v_need.resource, v_need.units * 1000);
      perform economy.stow(p_id, v_need.resource, v_need.units * 1000, 5000, 'merchant');
    end loop;
  when 'buy' then -- n units of one good: from the offer `offer` of another lord or, without it, from the travelling merchant; `to` — the most to pay
    begin v_i := (a->>'offer')::bigint; exception when others then perform economy.fail('bad_request'); end;
    if r.id is null or v_to is null or v_n is null or v_n not between 1 and 1000000 then perform economy.fail('bad_request'); end if;
    if v_i is not null then perform economy.buy(p_id, v_i, r.id, v_n, v_to); perform economy.sync(p_id);
    else
      if not economy.has_market(p_id) then perform economy.fail('no_market'); end if;
      v_money := v_n * r.price * 5 / 4;
      if v_to < v_money then perform economy.fail('stale'); end if;
      perform economy.spend(p_id, 'merchant', v_money, r.id, v_n * 1000);
      perform economy.stow(p_id, r.id, v_n * 1000, 5000, 'merchant');
    end if;
  when 'stow' then -- from one storage to the others: n — from, to — into (none: wherever it fits), units — how many
    begin v_i := (a->>'units')::bigint; exception when others then perform economy.fail('bad_request'); end;
    if v_i is not null and (v_i < 1 or v_i > 1000000 or r.id is null) then perform economy.fail('bad_request'); end if;
    if not exists (select 1 from economy.storages s where s.id = v_n and s.settlement_id = p_id) then perform economy.fail('gone'); end if;
    if not economy.shift(p_id, v_n, v_to, r.id, v_i * 1000) then perform economy.fail('no_space'); end if;
  when 'gifts' then
    if v_n is null or v_n not in (0, 1) then perform economy.fail('bad_request'); end if;
    update economy.towns set gifts = v_n = 1 where settlement_id = p_id;
  when 'raze' then
    if v_plot.centre then perform economy.fail('square'); end if;
    if exists (select 1 from economy.storages s where s.place_id = v_place.id and (exists (select 1 from economy.batches g where g.storage_id = s.id) or exists (select 1 from economy.inbound i where i.storage_id = s.id))) then perform economy.fail('not_empty'); end if;
    delete from economy.places where x = v_x and y = v_y and settlement_id = p_id and site_id is null returning type into v_type;
    if v_type is null or not found then perform economy.fail('gone'); end if;
    select * into b from economy.building_types where code = v_type;
    update economy.works set count = count - 1, crew = least(crew, (count - 1) * b.workers) where settlement_id = p_id and type = b.code and count > 0;
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building) values (v_x, v_y, 'raze', v_lord, p_id, b.code);
  when 'crew' then
    if v_n is null or v_n < 0 then perform economy.fail('bad_request'); end if;
    update economy.works set crew = least(v_n, count * b.workers) where settlement_id = p_id and type = b.code;
    if not found then perform economy.fail('gone'); end if;
  when 'tax' then
    if v_n is null or v_n not between 0 and 5000 then perform economy.fail('bad_request'); end if;
    update economy.towns set tax_bp = v_n where settlement_id = p_id;
  when 'ration' then
    if v_n is null or v_n not between 5000 and 12500 then perform economy.fail('bad_request'); end if;
    update economy.towns set ration_bp = v_n where settlement_id = p_id;
  when 'merchant' then
    -- The merchant pays 0.6 of the price and up to 0.4 more while the purse is full. The price falls as the purse empties,
    -- unit by unit, so selling in parts gives the same: purse(n) = (purse + 1.5 F) e^(−0.4 P n / F) − 1.5 F, F — a full purse.
    if r.id is null or v_n is null or v_n not between 1 and 1000000 then perform economy.fail('bad_request'); end if;
    v_left := (t.purse + 90000000) * exp(-0.4 * r.price * v_n / 60000000) - 90000000;
    if v_left < 0 then perform economy.fail('purse'); end if;
    v_money := floor(t.purse - v_left);
    perform economy.take(p_id, r.id, v_n * 1000);
    update economy.towns set cash = cash + v_money, purse = purse - v_money where settlement_id = p_id;
    insert into economy.ledger(settlement_id, reason, delta, resource, qty) values (p_id, 'merchant', v_money, r.id, v_n * 1000);
  when 'order' then
    if r.id is null or v_to is null then perform economy.fail('bad_order'); end if;
    if exists (select 1 from economy.towns where settlement_id = v_to) and not economy.has_market(v_to) then perform economy.fail('no_market'); end if;
    begin perform (a->>'price')::bigint, (a->>'days')::int; exception when others then perform economy.fail('bad_order'); end;
    perform economy.place(p_id, v_to, r.id, a->>'side', (a->>'price')::bigint, v_n, coalesce((a->>'days')::int, 7));
    perform economy.sync(p_id);
  when 'cancel_order' then
    select * into o from economy.orders where id = v_n and settlement_id = p_id and status = 'open' for update;
    if not found then perform economy.fail('gone'); end if;
    update economy.orders set status = 'cancelled', escrow = 0 where id = o.id;
    delete from economy.events where settlement_id = p_id and kind = 'expire' and ref = o.id;
    perform economy.release('order', o.id, o.open_units * 1000); perform economy.unexpect(p_id, 'order', o.id, o.open_units * 1000);
    perform economy.pay(p_id, 'refund', o.escrow, o.resource);
    perform economy.sync(p_id);
  when 'ship' then -- to another settlement, one's own or a stranger's
    if r.id is null or v_n is null or v_n not between 1 and 1000000 or v_to is null or v_to = p_id then perform economy.fail('bad_request'); end if;
    if not exists (select 1 from economy.towns where settlement_id = v_to) then perform economy.fail('closed'); end if;
    if not (select w.gifts from economy.towns w where w.settlement_id = v_to) and (select s.character_id from public.settlements s where s.id = v_to) <> v_lord then perform economy.fail('no_gifts'); end if;
    v_road := economy.road(p_id, v_to);
    v_money := v_n * v_road * 300 * r.bulk;
    v_lack := economy.draw(p_id, r.id, v_n * 1000); -- their quality
    perform economy.spend(p_id, 'freight', v_money, r.id, v_n * 1000);
    perform economy.send(p_id, v_to, r.id, v_n * 1000, v_money, v_road, v_lack, null);
  else perform economy.fail('bad_request');
  end case;

  v_res := economy.page(p_id, true);
  update economy.commands set result = v_res where user_id = v_user and id = p_command;
  return v_res;
end $$;


-- As in `almanac_places`; new: trees — of the hex ({}: none; null: not known yet, the function `economy` sends them).
create or replace function public.economy_hex(p_x int, p_y int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id bigint; j jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select d.settlement_id into v_id from public.domain_cells d where d.x = p_x and d.y = p_y;
  if v_id is null then return null; end if;
  j := public.economy_settlement(v_id) || jsonb_build_object('id', v_id);
  return j || (select jsonb_build_object('fits', coalesce(jsonb_agg(w.code order by w.sort) filter (where w.no is null), '[]'), 'why', coalesce(jsonb_object_agg(w.code, w.no) filter (where w.no is not null), '{}'))
      from (select b.code, b.sort, economy.why(g, b) no from economy.building_types b, economy.plots g where g.x = p_x and g.y = p_y) w)
    || coalesce((select jsonb_build_object('terrain', g.terrain, 'trees', case when g.felled then '{}'::jsonb else g.trees end) from economy.plots g where g.x = p_x and g.y = p_y), '{}')
    || case when (j->>'mine')::boolean then jsonb_build_object('repair', (select jsonb_build_object('jobs', r.jobs, 'labour', (select ceil(sum((v->>'work')::numeric) / 60) from jsonb_array_elements(r.jobs) v))
      from economy.places q cross join lateral (select 10000 - economy.worn(q, economy.day_at(now())) lack) l cross join lateral (select economy.repair_recipe(q.made, l.lack) jobs) r where q.x = p_x and q.y = p_y and q.site_id is null and l.lack > 0)) else '{}' end;
end $$;
revoke all on function economy.why(economy.plots, economy.building_types) from public, anon, authenticated;

-- Hexes where players felled the trees, for the map (js/builtarea.js setCleared): [[x, y], …], all or not farther than r from a hex.
create function public.felled_map(p_x int default null, p_y int default null, p_r int default null) returns jsonb language sql security definer set search_path = '' stable as $$
  select coalesce(jsonb_agg(jsonb_build_array(g.x, g.y) order by g.y, g.x), '[]'::jsonb) from economy.plots g
   where g.felled and (p_x is null or p_y is null or p_r is null or (g.x between p_x - p_r and p_x + p_r and private.cell_distance(g.x, g.y, p_x, p_y) <= p_r));
$$;
revoke all on function public.felled_map(int, int, int) from public, anon;
grant execute on function public.felled_map(int, int, int) to authenticated;

revoke all on function economy.felling(economy.plots), economy.fell(bigint) from public, anon, authenticated;
do $$ declare v text; begin
  select string_agg(a, '; ') into v from economy.audit() a;
  if v is not null then raise exception 'felling: %', v; end if;
end $$;
