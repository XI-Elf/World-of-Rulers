-- World of Rulers: actions on a cell only where the pawn stands (request of the author of the game, 24.12.2026).
-- Founding a settlement is the only action on a cell so far: the lord's pawn (0009_pawns.sql) must stand on it.
-- Same as private.settle_check in 0006 with the 'away' check added.

create or replace function private.settle_check(p_user uuid, p_x int, p_y int)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_lord bigint := private.settle_lord(p_user);
begin
  if v_lord is null then perform private.settle_fail('no_lord'); end if;
  if not exists (select 1 from public.pawns p where p.character_id = v_lord and p.x = p_x and p.y = p_y) then
    perform private.settle_fail('away');
  end if;
  if (select count(*) from public.settlements s where s.character_id = v_lord) >= private.settlement_limit(v_lord) then
    perform private.settle_fail('limit');
  end if;
  if exists (select 1 from public.settlements s where s.founder_id = v_lord and s.founded_at > now() - interval '24 hours') then
    perform private.settle_fail('wait');
  end if;
  if exists (select 1 from public.settlements s
              where s.x between p_x - 49 and p_x + 49 and s.y between p_y - 56 and p_y + 56
                and private.cell_distance(s.x, s.y, p_x, p_y) < 48) then
    perform private.settle_fail('near');
  end if;
  if exists (select 1 from public.domain_cells d where d.x = p_x and d.y = p_y) then
    perform private.settle_fail('taken');
  end if;
  return v_lord;
end $$;
revoke all on function private.settle_check(uuid, int, int) from public, anon, authenticated;
