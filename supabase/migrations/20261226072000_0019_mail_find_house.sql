-- World of Rulers: the «To» field of a letter finds lords by their house surname first (request of the author of the
-- game, 25.12.2026). A player types a surname and sees the lords of that house; the game recognizes whose surname it is
-- and puts the recipient in. Order: the house exactly, then «name house» exactly, the house starting with the text,
-- the name starting with it, anything containing it. 'exact' tells the page which rows match the text exactly.
drop function if exists public.mail_find(text);
create function public.mail_find(p_q text)
returns table(id bigint, name text, house text, sex text, look text, exact boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_me bigint := private.mail_me(); v_raw text := lower(regexp_replace(btrim(coalesce(p_q, '')), '\s+', ' ', 'g')); v_q text;
begin
  if char_length(v_raw) < 1 then return; end if;
  v_q := replace(replace(replace(v_raw, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select c.id, c.name, c.house, c.sex, c.look, (lower(c.house) = v_raw or lower(c.name || ' ' || c.house) = v_raw)
      from public.characters c
     where c.id <> v_me and (lower(c.house) like '%' || v_q || '%' or lower(c.name || ' ' || c.house) like '%' || v_q || '%')
     order by case when lower(c.house) = v_raw then 0 when lower(c.name || ' ' || c.house) = v_raw then 1
                   when lower(c.house) like v_q || '%' then 2 when lower(c.name) like v_q || '%' then 3 else 4 end,
              c.house, c.name, c.id
     limit 8;
end $$;
revoke all on function public.mail_find(text) from public, anon;
grant execute on function public.mail_find(text) to authenticated;
