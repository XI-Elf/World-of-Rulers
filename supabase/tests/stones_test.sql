-- Checks for the migration `stones`: stone by its kind, the old stone is granite (docs/stones.md; test database with the auth stub, see README «Аккаунты»).
\set ON_ERROR_STOP 1
begin;
do $$ begin
  assert (select code from economy.resources where id = 7) = 'granite' and (select string_agg(code, ',' order by id) from economy.resources where id between 96 and 100) = 'bricks,limestone,sandstone,basalt,marble', 'six stones';
  assert not exists (select 1 from economy.building_types b, jsonb_array_elements(b.jobs) j where j->'need' ? 'stone') and not exists (select 1 from economy.catalog_faults()), 'no stone in any recipe';
  assert (select j->'need'->>'granite' = '8000' and j->'alt'->'granite' = '["bricks","limestone","sandstone","basalt","marble"]' from economy.building_types b, jsonb_array_elements(b.jobs) j where b.code = 'street_ew1' and j->>'job' = 'masonry'), 'granite first, the rest of the almanac''s line replaces it';
  assert (select j->'need' ? 'marble' and j->'need' ? 'granite' from economy.building_types b, jsonb_array_elements(b.jobs) j where b.code = 'great_hall_s2' and j->>'job' = 'masonry' and j->'need' ? 'sand'), 'bricks or stone and marble besides';
  assert (select j->'need'->>'bricks' = '8000' and not j->'need' ? 'granite' and not coalesce(j->'alt', '{}') ? 'bricks' from economy.building_types b, jsonb_array_elements(b.jobs) j where b.code = 'pottery_sp' and j->>'job' = 'masonry'), 'only bricks where the almanac says bricks';
  assert (select j->'need' = '{"marble":15000}' from economy.building_types b, jsonb_array_elements(b.jobs) j where b.code = 'ballroom_sp' and j->>'job' = 'sculpture'), 'marble for a sculpture';
  assert pg_get_functiondef('public.economy_open(bigint,jsonb)'::regprocedure) ~ 'when ''granite'' then 100000', 'the settlers bring granite';
  raise notice 'stones: ok';
end $$;
rollback;
