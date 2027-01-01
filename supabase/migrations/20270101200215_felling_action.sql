-- Felling is one of the actions on a hex (the author, 01.01.2027, with the page «Разрушение/Вырубка деревьев» of the encyclopedia:
-- «Вырубка леса это вот этот процесс», «Вырубка это как одно из вариантов действий… в самом низу списка возможных действий в разделе
-- строительства»): the lord, standing on a hex of the domain with trees, fells them as a work of its own; the wood comes to the storages and
-- the hex is free of trees (as when a building begins with felling them, migration `felling`). And a building razed gives back up to a fifth of
-- its materials (the author: «До 20%»), as much less as it is worn, of its quality (docs/felling.md). Apply after `trees_per_hex`.

-- A felling is a construction site with no building: no type, no place; the hex is on the site itself (for the others too, from their place).
alter table economy.sites alter column type drop not null, add column x int, add column y int;
update economy.sites s set x = q.x, y = q.y from economy.places q where q.site_id = s.id;
alter table economy.sites drop constraint sites_op_check;
alter table economy.sites add constraint sites_op_check check (op in ('build', 'upgrade', 'repair', 'fell')),
  add constraint sites_fell_check check ((op = 'fell') = (type is null) and (op <> 'fell' or (x is not null and y is not null)));
create unique index sites_fell_hex on economy.sites (x, y) where op = 'fell';
alter table economy.history alter column type drop not null; -- a felling: no building

-- One exact change in a function as it is now; the old text must be there once.
create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := replace(pg_get_functiondef(f), E'\r\n', E'\n');
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'felling_action: % differs at «%»', f, left(a, 60); end if;
  execute replace(d, a, b);
end $$;

-- The trees are down: the hex of the site itself.
select pg_temp.patch('economy.fell(bigint)', $a$update economy.plots g set trees = '{}', felled = true where g.x = q.x and g.y = q.y;$a$,
  $b$update economy.plots g set trees = '{}', felled = true where g.x = coalesce(s.x, q.x) and g.y = coalesce(s.y, q.y);$b$);

-- A felling is over: the wood (already, as a rule), a line in the history, the lord is free; no building.
select pg_temp.patch('economy.finish(bigint)', $a$  perform economy.fell(p_site); -- as a rule already done when the felling was over
$a$, $b$  perform economy.fell(p_site); -- as a rule already done when the felling was over
  if s.op = 'fell' then
    perform economy.note(p_site, true, s.at, null);
    update economy.units u set energy_at = s.at from economy.crew c where c.unit_id = u.id and c.site_id = p_site;
    delete from economy.sites x where x.id = p_site;
    return;
  end if;
$b$);
select pg_temp.patch('economy.note(bigint, boolean, timestamp with time zone, integer)', $a$s.settlement_id, q.x, q.y, s.op$a$, $b$s.settlement_id, coalesce(q.x, s.x), coalesce(q.y, s.y), s.op$b$);
select pg_temp.patch('economy.note(bigint, boolean, timestamp with time zone, integer)', $a$from economy.sites s join economy.places q on q.site_id = s.id where s.id = p_site;$a$,
  $b$from economy.sites s left join economy.places q on q.site_id = s.id where s.id = p_site;$b$);
select pg_temp.patch('economy.unit_view(bigint)', $a$'x', q.x, 'y', q.y,$a$, $b$'x', coalesce(q.x, x.x), 'y', coalesce(q.y, x.y),$b$);
-- The sites of the page: a felling too, with its hex.
select pg_temp.patch('economy.page(bigint, boolean)', $a$'sites', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'type', x.type,$a$,
  $b$'sites', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'x', x.x, 'y', x.y, 'type', x.type,$b$);
select pg_temp.patch('economy.page(bigint, boolean)', $a$from economy.sites x join economy.building_types b on b.code = x.type cross join lateral ($a$,
  $b$from economy.sites x left join economy.building_types b on b.code = x.type cross join lateral ($b$);
select pg_temp.patch('economy.audit()', $a$where not exists (select 1 from economy.places q where q.site_id = s.id) or$a$,
  $b$where (s.op <> 'fell' and not exists (select 1 from economy.places q where q.site_id = s.id)) or (s.op = 'fell' and exists (select 1 from economy.places q where q.site_id = s.id)) or$b$);
-- A felling over is no building more.
select pg_temp.patch('economy.sync(bigint)', $a$if v_site.id is not null and v_site.op <> 'repair' then$a$, $b$if v_site.id is not null and v_site.op not in ('repair', 'fell') then$b$);

-- economy_do: the action `fell`; no building begins on a hex being felled; resume finds the felling of the hex; razing gives back materials.
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$v_i bigint; v_fell jsonb;$a$, $b$v_i bigint; v_fell jsonb; v_cut economy.sites;$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$elsif p_action in ('build', 'repair', 'resume', 'tool', 'equip') then$a$,
  $b$elsif p_action in ('build', 'repair', 'resume', 'tool', 'equip', 'fell') then$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$  if p_action in ('build', 'repair', 'resume', 'raze') then -- in person: the lord of the settlement stands on the hex$a$,
  $b$  if p_action in ('build', 'repair', 'resume', 'raze', 'fell') then -- in person: the lord of the settlement stands on the hex$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$    select * into v_place from economy.places q where q.x = v_x and q.y = v_y and q.settlement_id = p_id;
$a$, $b$    select * into v_place from economy.places q where q.x = v_x and q.y = v_y and q.settlement_id = p_id;
    select * into v_cut from economy.sites x where x.op = 'fell' and x.x = v_x and x.y = v_y and x.settlement_id = p_id; -- the trees of the hex are being felled
$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$  when 'build', 'repair' then
    if private.pawn_works(v_lord) then perform economy.fail('busy'); end if;
$a$, $b$  when 'build', 'repair' then
    if private.pawn_works(v_lord) then perform economy.fail('busy'); end if;
    if v_cut.id is not null then perform economy.fail('taken'); end if;
$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$insert into economy.sites(settlement_id, type, was, lord_id, op, lack, wood) values (p_id, b.code, case when v_op <> 'build' then v_place.type end, v_lord, v_op, coalesce(v_lack, 0), case when v_fell is not null then v_plot.trees end) returning * into v_site;$a$,
  $b$insert into economy.sites(settlement_id, type, was, lord_id, op, lack, wood, x, y) values (p_id, b.code, case when v_op <> 'build' then v_place.type end, v_lord, v_op, coalesce(v_lack, 0), case when v_fell is not null then v_plot.trees end, v_x, v_y) returning * into v_site;$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$  when 'resume' then
    select * into v_site from economy.sites where id = v_place.site_id and not legacy;$a$,
  $b$  when 'fell' then -- the trees of the hex, as a work of its own: their wood comes to the storages, the hex is free of them
    if private.pawn_works(v_lord) then perform economy.fail('busy'); end if;
    if v_cut.id is not null or v_place.id is not null then perform economy.fail('taken'); end if; -- a building stands here: its hex has no trees to fell
    v_fell := economy.felling(v_plot);
    if v_fell is null then perform economy.fail('no_trees'); end if;
    v_recipe := economy.recipe(jsonb_build_array(v_fell));
    insert into economy.sites(settlement_id, type, lord_id, op, wood, x, y) values (p_id, null, v_lord, 'fell', v_plot.trees, v_x, v_y) returning * into v_site;
    insert into economy.jobs(site_id, seq, job, work, level, min, hands, tool)
      select v_site.id, e.n, j->>'job', (j->>'work')::numeric::bigint, (j->>'level')::numeric, (j->>'min')::int, (j->>'hands')::int, (j->>'tool')::boolean from jsonb_array_elements(v_recipe) with ordinality e(j, n);
    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
  when 'resume' then
    select * into v_site from economy.sites where id = coalesce(v_place.site_id, v_cut.id) and not legacy;$b$);
select pg_temp.patch('public.economy_do(bigint, text, jsonb, uuid)', $a$    select * into b from economy.building_types where code = v_type;
    update economy.works set count = count - 1,$a$,
  $b$    select * into b from economy.building_types where code = v_type;
    -- up to a fifth of its materials comes back (the author, 01.01.2027: «До 20%»), as much less as it is worn, of its quality; what does not fit lies outside
    v_lack := economy.worn(v_place, economy.day_at(now()));
    for v_need in select g.id resource, floor(sum(v.value::numeric) * v_lack / 50000)::bigint qty
        from jsonb_array_elements(case when jsonb_array_length(v_place.made) > 0 then v_place.made else b.jobs end) m cross join lateral jsonb_each_text(coalesce(m->'need', '{}')) v
        join economy.resources g on g.code = v.key group by g.id having floor(sum(v.value::numeric) * v_lack / 50000) > 0 order by g.id loop
      perform economy.stow(p_id, v_need.resource, v_need.qty, v_place.quality, 'razed', true);
    end loop;
    update economy.works set count = count - 1,$b$);
