-- World of Rulers: the domain page in the Armorial (26.12.2026, layout after the author's Lands of Lords screenshots).
-- The shape of the shield: Italian. French, Varangian, Icelandic and German are known but locked for now (author, 26.12.2026).
-- Every signed-in player sees the peaceful specialists of a domain (workers of its buildings) and the goods it sells;
-- military numbers are for the owner only (there are no troops yet; nothing here returns them). The owner sees everything, as before (0015, 0016).

alter table public.settlements add column if not exists shield text not null default 'italian';
do $$ begin
  alter table public.settlements add constraint settlements_shield_check check (shield in ('italian', 'french', 'varangian', 'icelandic', 'german'));
exception when duplicate_object then null; end $$;

-- As in 0011, with the shape of the shield.
create or replace function public.settlement_get(p_id bigint)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'id', s.id, 'name', s.name, 'motto', s.motto, 'shield', s.shield, 'x', s.x, 'y', s.y, 'level', s.level, 'founded_at', s.founded_at,
    'land', s.land, 'runs', s.runs, 'lord_id', c.id, 'lord', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look,
    'mine', coalesce(c.user_id = auth.uid(), false))
  from public.settlements s join public.characters c on c.id = s.character_id where s.id = p_id;
$$;

-- As in 0012, with the shape of the shield; null keeps the shape as it is.
drop function if exists public.settlement_edit(bigint, text, text);
create or replace function public.settlement_edit(p_id bigint, p_name text, p_motto text default '', p_shield text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text; v_new text := btrim(coalesce(p_name, '')); v_motto text := btrim(coalesce(p_motto, ''));
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select s.name into v_name from public.settlements s join public.characters c on c.id = s.character_id
   where s.id = p_id and c.user_id = auth.uid() for update of s;
  if not found then perform private.edit_fail('gone'); end if;
  if not private.rate_hit('edit:' || auth.uid()::text, 60, 10) then raise exception 'too many' using errcode = '22023'; end if;
  if v_new <> v_name and not (char_length(v_new) between 2 and 45 and v_new ~ '^[A-Za-z](?:[A-Za-z]|[ ''](?=[A-Za-z]))*$') then
    perform private.edit_fail('bad_name');
  end if;
  if v_new <> v_name and private.name_banned(v_new) then perform private.edit_fail('banned_name'); end if;
  if char_length(v_motto) > 80 or v_motto ~ '[[:cntrl:]]' then perform private.edit_fail('bad_motto'); end if;
  -- only the Italian shield for now; the other shapes are shown locked (author, 26.12.2026)
  if p_shield is not null and p_shield <> 'italian' then perform private.edit_fail('bad_shield'); end if;
  update public.settlements set name = v_new, motto = v_motto, shield = coalesce(p_shield, shield) where id = p_id;
end $$;
revoke all on function public.settlement_edit(bigint, text, text, text) from public, anon;
grant execute on function public.settlement_edit(bigint, text, text, text) to authenticated;

-- As in 0016, with `staff` (workers by building type; builders while something is being built) and `selling`
-- (goods with open sell orders) for every reader of the page.
create or replace function economy.page(p_id bigint, p_mine boolean) returns jsonb language sql stable set search_path = '' as $$
  select economy.view(p_id, p_mine) || jsonb_build_object('ground', exists (select 1 from economy.plots g where g.settlement_id = p_id),
      'places', (select coalesce(jsonb_agg(jsonb_build_array(q.x, q.y, q.type, q.site_id) order by q.y, q.x), '[]') from economy.places q where q.settlement_id = p_id),
      'staff', (select coalesce(jsonb_object_agg(w.type, w.crew), '{}') from economy.works w where w.settlement_id = p_id and w.crew > 0)
        || (select case when t.builders > 0 and exists (select 1 from economy.sites x where x.settlement_id = p_id) then jsonb_build_object('builders', t.builders) else '{}' end
              from economy.towns t where t.settlement_id = p_id),
      'selling', (select coalesce(jsonb_agg(distinct r.code), '[]') from economy.orders o join economy.resources r on r.id = o.resource
                   where o.settlement_id = p_id and o.side = 'sell' and o.status = 'open' and o.open_units > 0 and o.expires_at > now()))
    || case when p_mine then jsonb_build_object('spots', (select coalesce(jsonb_object_agg(b.code, jsonb_build_array((v.g).x, (v.g).y)), '{}')
      from economy.building_types b cross join lateral (select economy.spot(p_id, b) g offset 0) v where (v.g).x is not null)) else '{}' end;
$$;
