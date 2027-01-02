-- Жетоны — отдельная валюта игрока; ими ускоряются процессы со временем (автор, 02.01.2027: «Отдельная валюта жетоны»,
-- «с помощью неё можно ускорять процесы», «минута стоит 1 жетон»). Описание — docs/tokens.md.
-- Откуда игрок получает жетоны, автор ещё не решил: начислить их можно только вручную, private.tokens_grant (SQL Editor).

create table private.tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance bigint not null default 0 check (balance >= 0)
);
create table private.token_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  delta bigint not null,
  reason text not null,     -- 'grant' — начислены; 'site', 'march', 'cart' — ускорение
  ref bigint,               -- стройка, персонаж или повозка
  minutes integer,          -- сколько минут ускорено
  command uuid,             -- номер команды страницы: повтор ничего не меняет
  unique (user_id, command)
);
create index token_log_user on private.token_log (user_id, at desc);

/** Начислить (или списать, p_amount < 0) жетоны игроку. Только для автора игры: страницы и игроки её вызвать не могут. */
create function private.tokens_grant(p_user uuid, p_amount bigint, p_reason text default 'grant') returns bigint
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  if p_amount = 0 then return coalesce((select t.balance from private.tokens t where t.user_id = p_user), 0); end if;
  insert into private.tokens as t(user_id, balance) values (p_user, greatest(0, p_amount))
    on conflict (user_id) do update set balance = t.balance + p_amount returning balance into v; -- ниже нуля — ошибка проверки
  insert into private.token_log(user_id, delta, reason) values (p_user, p_amount, coalesce(p_reason, 'grant'));
  return v;
end $$;
revoke all on function private.tokens_grant(uuid, bigint, text) from public, anon, authenticated;

create function private.tokens_fail(p_code text) returns void language plpgsql set search_path = '' as $$
begin raise exception 'tokens: %', p_code using errcode = '22023'; end $$;

/** Сколько жетонов у вошедшего игрока: { balance, minute } — minute: сколько жетонов стоит минута. */
create function public.tokens_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return jsonb_build_object('balance', coalesce((select t.balance from private.tokens t where t.user_id = auth.uid()), 0), 'minute', 1);
end $$;
revoke all on function public.tokens_me() from public, anon;
grant execute on function public.tokens_me() to authenticated;

/**
 * Ускорить процесс за жетоны: 1 жетон — 1 минута.
 * p_kind: 'site' — стройка, улучшение, ремонт или вырубка своего лорда (p_ref — номер стройки); 'march' — переход своей пешки
 * (p_ref — персонаж); 'cart' — повозка своего поселения, в пути туда или оттуда (p_ref — номер повозки).
 * p_minutes: сколько минут ускорить; null или не меньше оставшегося — до конца. Оставшееся время округляется вверх до минуты:
 * «до конца» стоит ceil(секунд / 60) жетонов, хотя бы 1. Неполное ускорение сдвигает конец ровно на p_minutes минут.
 * Стройка ускоряется так, будто её минуты прошли сразу: лорд работает и отдыхает по тем же правилам, инструмент и силы тратятся так же.
 * Стоящую стройку (пауза, нет инструмента, он кончится раньше) ускорить нельзя: у неё нет времени конца.
 * Возвращает { balance, spent, left (секунд осталось), done }. Ошибки 'tokens: <код>': bad_request, gone, stands, old, few.
 */
create function public.tokens_rush(p_kind text, p_ref bigint, p_minutes integer, p_command uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_bal bigint; s economy.sites; p public.pawns; c economy.shipments; v_ends timestamptz; v_need bigint; v_min bigint;
  v_shift interval; v_done boolean; v_left numeric; v_old private.token_log; v_lord bigint; v_mine boolean;
begin
  if v_user is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_command is null or p_ref is null or p_kind is null or p_kind not in ('site', 'march', 'cart') or (p_minutes is not null and p_minutes < 1) then perform private.tokens_fail('bad_request'); end if;
  insert into private.tokens(user_id) values (v_user) on conflict do nothing;
  select t.balance into v_bal from private.tokens t where t.user_id = v_user for update; -- одна трата за раз
  select * into v_old from private.token_log l where l.user_id = v_user and l.command = p_command;
  if found then return jsonb_build_object('balance', v_bal, 'spent', -v_old.delta, 'left', null, 'done', null, 'again', true); end if; -- повтор той же команды
  if not private.rate_hit('tokens:' || v_user::text, 60, 60) then raise exception 'too many' using errcode = '54000'; end if;

  if p_kind = 'site' then
    select * into s from economy.sites x where x.id = p_ref;
    if not found or not exists (select 1 from public.characters h where h.id = s.lord_id and h.user_id = v_user) then perform private.tokens_fail('gone'); end if;
    if s.legacy then perform private.tokens_fail('old'); end if; -- начата по старым правилам, одним таймером
    if not economy.sync(s.settlement_id) then perform private.tokens_fail('gone'); end if; -- доиграть до сейчас; стройка могла уже закончиться
    select * into s from economy.sites x where x.id = p_ref;
    if not found then perform private.tokens_fail('gone'); end if;
    v_ends := s.ends_at;
  elsif p_kind = 'march' then
    select * into p from public.pawns w where w.character_id = p_ref for update;
    if not found or not exists (select 1 from public.characters h where h.id = p_ref and h.user_id = v_user) then perform private.tokens_fail('gone'); end if;
    if not private.pawn_walks(p) then perform private.tokens_fail('gone'); end if; -- уже пришла
    v_ends := p.arrives_at;
  else
    select * into c from economy.shipments x where x.id = p_ref for update;
    select exists (select 1 from public.settlements z join public.characters h on h.id = z.character_id where z.id in (c.from_id, c.to_id) and h.user_id = v_user) into v_mine;
    if c.id is null or not v_mine or c.arrives_at <= now() then perform private.tokens_fail('gone'); end if;
    v_ends := c.arrives_at;
  end if;

  if v_ends is null then perform private.tokens_fail('stands'); end if;
  v_left := extract(epoch from v_ends - now());
  if v_left <= 0 then perform private.tokens_fail('gone'); end if;
  v_need := greatest(1, ceil(v_left / 60))::bigint;
  v_min := least(coalesce(p_minutes, v_need), v_need); v_done := v_min = v_need;
  if v_bal < v_min then perform private.tokens_fail('few'); end if;
  v_shift := case when v_done then v_ends - now() else make_interval(secs => v_min * 60) end;

  if p_kind = 'site' then
    -- минуты проходят сразу: работа, отдых, силы и инструмент — как если бы они прошли, затем время стройки снова «сейчас»
    perform economy.advance(s.id, now() + v_shift, false);
    update economy.sites x set at = now() where x.id = s.id;
    update economy.units u set energy_at = now() from economy.crew w where w.unit_id = u.id and w.site_id = s.id;
    perform economy.plan(s.id);
    if v_done then perform economy.sync(s.settlement_id); end if; -- конец уже наступил: постройка готова
    select x.ends_at into v_ends from economy.sites x where x.id = s.id;
    v_left := case when not found then 0 else greatest(0, extract(epoch from v_ends - now())) end;
    select h.user_id into v_user from public.characters h where h.id = s.lord_id;
    insert into public.world_actions(user_id, kind, payload) values (v_user, 'pawn.move', jsonb_build_object('c', s.lord_id)); -- песочные часы у всех
    v_user := auth.uid();
  elsif p_kind = 'march' then
    update public.pawns set started_at = started_at - v_shift, arrives_at = arrives_at - v_shift where character_id = p_ref;
    insert into public.world_actions(user_id, kind, payload) values (v_user, 'pawn.move', jsonb_build_object('c', p_ref));
    v_left := greatest(0, extract(epoch from v_ends - v_shift - now()));
  else
    update economy.events e set due_at = e.due_at - v_shift
     where e.id = (select e2.id from economy.events e2 where e2.settlement_id = c.to_id and e2.kind = 'goods' and e2.due_at = c.arrives_at
                     and e2.resource = c.resource and e2.qty = c.qty and (e2.ref = c.id or e2.hold = 'order') order by (e2.ref = c.id) desc, e2.id limit 1);
    update economy.shipments set arrives_at = arrives_at - v_shift where id = c.id;
    if v_done then perform economy.sync(c.to_id); end if; -- груз уже на месте
    v_left := greatest(0, extract(epoch from v_ends - v_shift - now()));
  end if;

  update private.tokens t set balance = t.balance - v_min where t.user_id = v_user returning balance into v_bal;
  insert into private.token_log(user_id, delta, reason, ref, minutes, command) values (v_user, -v_min, p_kind, p_ref, v_min, p_command);
  return jsonb_build_object('balance', v_bal, 'spent', v_min, 'left', ceil(v_left), 'done', v_left <= 0);
end $$;
revoke all on function public.tokens_rush(text, bigint, integer, uuid) from public, anon;
grant execute on function public.tokens_rush(text, bigint, integer, uuid) to authenticated;
