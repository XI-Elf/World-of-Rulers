-- World of Rulers: in-game mail between characters (request of the author of the game, 25.12.2026) and portraits
-- a character owns.
--
-- Mail. A letter goes from one character to another and stays saved in both folders: «Inbox» of the recipient and
-- «Sent» of the sender (each side may remove it from its own folder only). Letters from the game itself have no
-- sender character (from_game) and keep their text in three languages (i18n: {"en": {"subject", "body"}, "uk": …,
-- "ru": …}). A letter of the game may carry an offer that the recipient accepts or declines once; for now the only
-- offer is new portraits ({"kind": "portraits", "looks": ["x01", "x02"]}). Players write plain text and cannot attach
-- offers. The table is closed: everything goes through the functions below. Errors are raised as 'mail: <code>'.
--
-- Portraits. characters.look is the portrait shown everywhere (map, cell, forum, rating, lord page). Besides the
-- rolled looks ('2' + face + outfit, js/lordlook.js) there are special portraits 'x' + two signs (pictures
-- assets/portraits/<code>.webp, js/lordart.js). A character that got special portraits keeps every portrait it owns in
-- character_portraits (its rolled look too) and may switch between them (portrait_set).

-- Special portraits are allowed in characters.look. Players still cannot pick them at sign-up: the function signup
-- checks LOOK_RE of js/lordlook.js, which allows rolled looks only.
alter table public.characters drop constraint if exists characters_look_check;
alter table public.characters add constraint characters_look_check check (
  look is null or look ~ '^(2[0-9a-z]{2}|x[0-9a-z]{2})$');

create table if not exists public.character_portraits (
  character_id bigint not null references public.characters(id) on delete cascade,
  look text not null check (look ~ '^(2[0-9a-z]{2}|x[0-9a-z]{2})$'),
  got_at timestamptz not null default now(),
  primary key (character_id, look)
);
alter table public.character_portraits enable row level security;
revoke all on public.character_portraits from public, anon, authenticated;

create table if not exists public.mail (
  id bigint generated always as identity primary key,
  sender_id bigint references public.characters(id) on delete set null,
  recipient_id bigint not null references public.characters(id) on delete cascade,
  from_game boolean not null default false,
  subject text not null default '' check (char_length(subject) <= 120 and subject !~ '[[:cntrl:]]'),
  body text not null default '' check (char_length(body) <= 4000),
  i18n jsonb,
  offer jsonb,
  offer_state text check (offer_state in ('pending', 'accepted', 'declined')),
  answered_at timestamptz,
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  sender_removed boolean not null default false,
  recipient_removed boolean not null default false,
  check ((offer is null) = (offer_state is null)),
  check (from_game or i18n is null),
  check (from_game or offer is null)
);
create index if not exists mail_in on public.mail(recipient_id, id desc) where not recipient_removed;
create index if not exists mail_out on public.mail(sender_id, id desc) where not sender_removed;
alter table public.mail enable row level security;
revoke all on public.mail from public, anon, authenticated;

create or replace function private.mail_fail(p_code text)
returns void language plpgsql set search_path = '' as $$
begin raise exception 'mail: %', p_code using errcode = '22023'; end $$;

/** The signed-in player's lord (first character), or an error. */
create or replace function private.mail_me()
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare v bigint;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select c.id into v from public.characters c where c.user_id = auth.uid() order by c.id limit 1;
  if v is null then perform private.mail_fail('no_lord'); end if;
  return v;
end $$;

/** A letter as the signed-in player sees it (the other side's name and portrait, no account ids). */
create or replace function private.mail_row(m public.mail, p_me bigint, p_full boolean)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'box', case when m.recipient_id = p_me then 'in' else 'out' end,
    'from_game', m.from_game, 'sent_at', m.sent_at, 'read', m.read_at is not null,
    'subject', m.subject, 'i18n', m.i18n, 'offer', m.offer, 'offer_state', m.offer_state,
    'other', case when m.from_game and m.recipient_id = p_me then null else (
      select jsonb_build_object('id', c.id, 'name', c.name, 'house', c.house, 'sex', c.sex, 'look', c.look)
        from public.characters c where c.id = case when m.recipient_id = p_me then m.sender_id else m.recipient_id end) end)
    || case when p_full then jsonb_build_object('body', m.body)
       else jsonb_build_object('preview', left(regexp_replace(m.body, '\s+', ' ', 'g'), 90)) end;
$$;

/** Folder 'in' or 'out' of the signed-in player's lord, newest first, 30 a page. */
create or replace function public.mail_box(p_box text default 'in', p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_me bigint := private.mail_me(); v jsonb;
begin
  if p_box not in ('in', 'out') then perform private.mail_fail('bad_box'); end if;
  select coalesce(jsonb_agg(private.mail_row(m, v_me, false) order by m.id desc), '[]') into v
    from public.mail m where m.id in (
      select x.id from public.mail x
       where (p_box = 'in' and x.recipient_id = v_me and not x.recipient_removed)
          or (p_box = 'out' and x.sender_id = v_me and not x.from_game and not x.sender_removed)
       order by x.id desc limit 30 offset 30 * (greatest(coalesce(p_page, 1), 1) - 1));
  return v;
end $$;

/** Unread letters in the inbox (for the envelope in the top bar). */
create or replace function public.mail_unread()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.mail m
   where m.recipient_id = (select c.id from public.characters c where c.user_id = auth.uid() order by c.id limit 1)
     and not m.recipient_removed and m.read_at is null;
$$;

/** One letter with its text; the recipient opening it marks it read. null — no such letter in the player's folders. */
create or replace function public.mail_get(p_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me bigint := private.mail_me(); m public.mail;
begin
  select * into m from public.mail x where x.id = p_id
     and ((x.recipient_id = v_me and not x.recipient_removed) or (x.sender_id = v_me and not x.from_game and not x.sender_removed));
  if not found then return null; end if;
  if m.recipient_id = v_me and m.read_at is null then
    update public.mail set read_at = now() where id = m.id returning * into m;
  end if;
  return private.mail_row(m, v_me, true);
end $$;

/** Send a letter to character p_to. 20 letters an hour per lord. Returns the letter's number. */
create or replace function public.mail_send(p_to bigint, p_subject text, p_body text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_me bigint := private.mail_me(); v_id bigint; v_subject text := btrim(coalesce(p_subject, '')); v_body text := btrim(coalesce(p_body, ''));
begin
  if p_to is null or not exists (select 1 from public.characters c where c.id = p_to) then perform private.mail_fail('no_recipient'); end if;
  if p_to = v_me then perform private.mail_fail('self'); end if;
  if char_length(v_subject) > 120 or v_subject ~ '[[:cntrl:]]' then perform private.mail_fail('bad_subject'); end if;
  if v_body = '' then perform private.mail_fail('empty'); end if;
  if char_length(v_body) > 4000 then perform private.mail_fail('too_long'); end if;
  if (select count(*) from public.mail m where m.sender_id = v_me and not m.from_game and m.sent_at > now() - interval '1 hour') >= 20 then
    perform private.mail_fail('rate');
  end if;
  insert into public.mail(sender_id, recipient_id, subject, body) values (v_me, p_to, v_subject, v_body) returning id into v_id;
  return v_id;
end $$;

/** Remove a letter from the player's own folder (the other side keeps its copy). */
create or replace function public.mail_remove(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_me bigint := private.mail_me();
begin
  update public.mail set recipient_removed = true where id = p_id and recipient_id = v_me;
  update public.mail set sender_removed = true where id = p_id and sender_id = v_me and not from_game;
end $$;

/** Accept (true) or decline (false) the offer of a letter in the inbox; once. Returns the letter after the answer. */
create or replace function public.mail_answer(p_id bigint, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me bigint := private.mail_me(); m public.mail; v_look text; v_new text;
begin
  select * into m from public.mail x where x.id = p_id and x.recipient_id = v_me and not x.recipient_removed for update;
  if not found then perform private.mail_fail('gone'); end if;
  if m.offer_state is distinct from 'pending' then perform private.mail_fail('answered'); end if;
  if p_accept then
    if m.offer->>'kind' = 'portraits' then
      select c.look into v_look from public.characters c where c.id = v_me for update;
      if v_look is not null then
        insert into public.character_portraits(character_id, look) values (v_me, v_look) on conflict do nothing;
      end if;
      insert into public.character_portraits(character_id, look)
        select v_me, l from jsonb_array_elements_text(m.offer->'looks') with ordinality a(l, n) order by n on conflict do nothing;
      v_new := m.offer->'looks'->>0;
      update public.characters set look = v_new where id = v_me;
    else
      perform private.mail_fail('bad_offer');
    end if;
  end if;
  update public.mail set offer_state = case when p_accept then 'accepted' else 'declined' end, answered_at = now(),
    read_at = coalesce(read_at, now()) where id = m.id returning * into m;
  return private.mail_row(m, v_me, true);
end $$;

/** Recipients for the «To» field: lords whose name or house starts with p_q (or contains it), up to 8. */
create or replace function public.mail_find(p_q text)
returns table(id bigint, name text, house text, sex text, look text)
language plpgsql stable security definer set search_path = '' as $$
declare v_me bigint := private.mail_me(); v_q text := lower(btrim(coalesce(p_q, '')));
begin
  if char_length(v_q) < 1 then return; end if;
  v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');
  return query select c.id, c.name, c.house, c.sex, c.look from public.characters c
    where c.id <> v_me and (lower(c.name || ' ' || c.house) like v_q || '%' or lower(c.house) like v_q || '%' or lower(c.name || ' ' || c.house) like '%' || v_q || '%')
    order by (lower(c.name || ' ' || c.house) like v_q || '%') desc, c.name, c.house limit 8;
end $$;

/** Portraits the signed-in player's lord owns ({ look, current }); empty — only the rolled look, nothing to choose. */
create or replace function public.portrait_list()
returns table(look text, current boolean)
language sql stable security definer set search_path = '' as $$
  select p.look, p.look = c.look from public.character_portraits p
    join public.characters c on c.id = p.character_id
   where c.id = (select c2.id from public.characters c2 where c2.user_id = auth.uid() order by c2.id limit 1)
   order by p.got_at, p.look;
$$;

/** Show another owned portrait. */
create or replace function public.portrait_set(p_look text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_me bigint := private.mail_me();
begin
  if not exists (select 1 from public.character_portraits p where p.character_id = v_me and p.look = p_look) then
    perform private.mail_fail('not_owned');
  end if;
  update public.characters set look = p_look where id = v_me;
end $$;

/**
 * A letter from the game (server only: the SQL editor or the service role). p_i18n — {"en": {"subject", "body"}, "uk":
 * …, "ru": …}, all three languages; p_offer — null or {"kind": "portraits", "looks": [...]} with special portraits.
 */
create or replace function public.mail_from_game(p_to bigint, p_i18n jsonb, p_offer jsonb default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint; l text;
begin
  if not exists (select 1 from public.characters c where c.id = p_to) then perform private.mail_fail('no_recipient'); end if;
  foreach l in array array['en', 'uk', 'ru'] loop
    if coalesce(p_i18n->l->>'subject', '') = '' or coalesce(p_i18n->l->>'body', '') = '' then perform private.mail_fail('need_three_languages'); end if;
  end loop;
  if p_offer is not null and not (p_offer->>'kind' = 'portraits' and jsonb_typeof(p_offer->'looks') = 'array'
      and jsonb_array_length(p_offer->'looks') between 1 and 6
      and not exists (select 1 from jsonb_array_elements_text(p_offer->'looks') x where x !~ '^x[0-9a-z]{2}$')) then
    perform private.mail_fail('bad_offer');
  end if;
  insert into public.mail(recipient_id, from_game, subject, body, i18n, offer, offer_state)
    values (p_to, true, left(p_i18n->'en'->>'subject', 120), left(p_i18n->'en'->>'body', 4000), p_i18n, p_offer,
            case when p_offer is null then null else 'pending' end)
    returning id into v_id;
  return v_id;
end $$;

revoke all on function private.mail_fail(text), private.mail_me(), private.mail_row(public.mail, bigint, boolean),
  public.mail_from_game(bigint, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.mail_from_game(bigint, jsonb, jsonb) to service_role;
revoke all on function public.mail_box(text, integer), public.mail_unread(), public.mail_get(bigint), public.mail_send(bigint, text, text),
  public.mail_remove(bigint), public.mail_answer(bigint, boolean), public.mail_find(text), public.portrait_list(), public.portrait_set(text)
  from public, anon;
grant execute on function public.mail_box(text, integer), public.mail_unread(), public.mail_get(bigint), public.mail_send(bigint, text, text),
  public.mail_remove(bigint), public.mail_answer(bigint, boolean), public.mail_find(text), public.portrait_list(), public.portrait_set(text)
  to authenticated;
