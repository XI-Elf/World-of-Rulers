-- The log of a hex, all that is done there (the author, 02.01.2027: «Відсутній запис про відміну будівництва»; docs/cell-log-more.md).
-- New kinds: `cancel` — a construction, a repair, a craft or a felling cancelled (building: what it was for; none for a felling),
-- `pause` and `resume` — work on it stopped and taken up again, `fell` and `felled` — a felling begun and done. As with a construction,
-- the end of a felling is written when the work is planned (economy.plan) and shows once it has come; a cancel takes it away.

create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := replace(pg_get_functiondef(f), E'\r\n', E'\n');
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'cell_log_more: % differs at «%»', f, left(a, 60); end if;
  execute replace(d, a, b);
end $$;

alter table public.cell_events drop constraint if exists cell_events_kind_check;
alter table public.cell_events add constraint cell_events_kind_check
  check (kind in ('arrive', 'depart', 'found', 'build', 'built', 'raze', 'repair', 'repaired', 'cancel', 'pause', 'resume', 'fell', 'felled'));

-- the end of a felling: where the felling is (it has no place)
select pg_temp.patch('economy.plan(bigint)', $a$from economy.places q where q.site_id = p_site and s.lord_id is not null;$a$,
  $b$from economy.places q where q.site_id = p_site and s.lord_id is not null;
  insert into public.cell_events(x, y, at, kind, character_id, settlement_id, site_id)
    select s.x, s.y, v_end, 'felled', s.lord_id, s.settlement_id, s.id where s.op = 'fell' and s.lord_id is not null and s.x is not null;$b$);

-- a site's hex: its own, or its place's (constructions begun before sites had one)
create function economy.site_xy(s economy.sites, out x int, out y int) language sql stable set search_path = '' as $$
  select coalesce(s.x, q.x), coalesce(s.y, q.y) from (select 1) o left join economy.places q on q.site_id = s.id limit 1
$$;
revoke all on function economy.site_xy(economy.sites) from public, anon, authenticated;

select pg_temp.patch('economy_do(bigint,text,jsonb,uuid)', $a$    delete from economy.crew c where c.site_id = v_site.id;
    perform economy.plan(v_site.id);
  when 'fell' then$a$, $b$    delete from economy.crew c where c.site_id = v_site.id;
    perform economy.plan(v_site.id);
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building)
      select p.x, p.y, 'pause', v_lord, p_id, v_site.type from economy.site_xy(v_site) p where p.x is not null;
  when 'fell' then$b$);
select pg_temp.patch('economy_do(bigint,text,jsonb,uuid)', $a$    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
  when 'resume' then$a$, $b$    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
    insert into public.cell_events(x, y, kind, character_id, settlement_id) values (v_x, v_y, 'fell', v_lord, p_id);
  when 'resume' then$b$);
select pg_temp.patch('economy_do(bigint,text,jsonb,uuid)', $a$    update economy.sites set at = now(), lord_id = v_lord where id = v_site.id;
    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);$a$,
  $b$    update economy.sites set at = now(), lord_id = v_lord where id = v_site.id;
    perform economy.assign(v_site.id, economy.unit_of(v_lord)); perform economy.plan(v_site.id);
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building)
      select p.x, p.y, 'resume', v_lord, p_id, v_site.type from economy.site_xy(v_site) p where p.x is not null;$b$);
select pg_temp.patch('economy_do(bigint,text,jsonb,uuid)', $a$    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_n;
    if v_site.op = 'build' then$a$, $b$    update economy.units u set energy_at = now() from economy.crew c where c.unit_id = u.id and c.site_id = v_n;
    insert into public.cell_events(x, y, kind, character_id, settlement_id, building)
      select p.x, p.y, 'cancel', v_lord, p_id, v_site.type from economy.site_xy(v_site) p where p.x is not null;
    if v_site.op = 'build' then$b$);
-- a felling's end goes with it when it is cancelled (a construction's: private.site_event)
select pg_temp.patch('economy_do(bigint,text,jsonb,uuid)', $a$    delete from economy.sites where id = v_n;
    delete from economy.events where settlement_id = p_id and kind = 'built' and ref = v_n;$a$,
  $b$    delete from economy.sites where id = v_n;
    delete from economy.events where settlement_id = p_id and kind = 'built' and ref = v_n;
    delete from public.cell_events e where e.site_id = v_n and e.at > now();$b$);
