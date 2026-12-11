-- Note it (2026-12-09, segunda parte): ya no aparece solo en la sala. Se prende y se apaga en Widgets (interruptor de la
-- dueña, apagado por defecto). La prueba gratis de 3 días arranca la primera vez que la dueña lo prende (first_on).
-- La dueña lo mueve (mantener apretado y arrastrar): pos = {"d":[x,y],"p":[x,y]}, fracciones 0–1 de la pantalla en la
-- compu (d) y en el celular (p).

alter table public.note_it_boards add column if not exists shown boolean not null default false;
alter table public.note_it_boards add column if not exists first_on timestamptz;
alter table public.note_it_boards add column if not exists pos jsonb not null default '{}'::jsonb
  check (jsonb_typeof(pos) = 'object' and octet_length(pos::text) <= 200);

create or replace function public._note_it_shown(p_owner uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select shown from public.note_it_boards where owner_user_id = p_owner), false)
$$;

create or replace function public._note_it_trial_end(p_owner uuid) returns timestamptz language sql stable security definer set search_path = public as $$
  select first_on + interval '3 days' from public.note_it_boards where owner_user_id = p_owner
$$;

create or replace function public.note_it_list(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); mine boolean := me is not null and me = p_owner; pro boolean := public._note_it_pro(p_owner);
  mode text := public._note_it_mode(p_owner); shown boolean := public._note_it_shown(p_owner); locked boolean := public._note_it_locked(p_owner);
begin
  if not mine and (locked or not shown or mode = 'off') then
    return jsonb_build_object('mode', mode, 'shown', false, 'locked', locked, 'notes', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'mode', mode, 'shown', shown, 'pro', pro, 'locked', locked,
    'pos', coalesce((select b.pos from public.note_it_boards b where b.owner_user_id = p_owner), '{}'::jsonb),
    'trial_end', case when mine and not pro then public._note_it_trial_end(p_owner) end,
    'pending', case when mine then (select count(*) from public.note_its n where n.owner_user_id = p_owner and not n.approved) end,
    'notes', case when locked then '[]'::jsonb else coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', n.id, 'author', n.author_user_id, 'handle', public._chat_handle(n.author_user_id), 'paper', n.paper,
        'body', n.body, 'strokes', n.strokes, 'tilt', n.tilt, 'approved', n.approved, 'at', n.created_at) x
        from public.note_its n
       where n.owner_user_id = p_owner and not public.is_banned(n.author_user_id)
         and (n.approved or mine or n.author_user_id = me)
       order by n.created_at desc limit 60) s), '[]'::jsonb) end);
end $$;

create or replace function public.note_it_put(p_owner uuid, p_paper text, p_body text, p_strokes jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mode text := public._note_it_mode(p_owner); nid uuid; body text := btrim(coalesce(p_body, ''));
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if mode = 'off' or not public._note_it_shown(p_owner) then raise exception 'notes_off'; end if;
  if public._note_it_locked(p_owner) then raise exception 'notes_locked'; end if;
  if public.is_banned(me) or not public.is_verified(me) then raise exception 'verify_required'; end if;
  if exists (select 1 from public.wall_blocks b where b.owner_user_id = p_owner and b.blocked_user_id = me) then raise exception 'blocked'; end if;
  if char_length(body) > 120 then raise exception 'too_long'; end if;
  if jsonb_typeof(p_strokes) <> 'array' or octet_length(p_strokes::text) > 24000 then raise exception 'too_big'; end if;
  if char_length(body) = 0 and jsonb_array_length(p_strokes) = 0 then raise exception 'empty'; end if;
  if exists (select 1 from public.note_its where author_user_id = me and created_at > now() - interval '15 seconds') then raise exception 'slow_down'; end if;
  if (select count(*) from public.note_its where author_user_id = me and created_at > now() - interval '1 day') >= 40 then raise exception 'slow_down'; end if;
  insert into public.note_its (owner_user_id, author_user_id, paper, body, strokes, tilt, approved)
  values (p_owner, me, case when p_paper in ('yellow', 'pink', 'blue', 'green', 'lilac', 'black') then p_paper else 'yellow' end,
          body, p_strokes, (floor(random() * 11) - 5)::smallint, me = p_owner or mode <> 'approve')
  returning id into nid;
  delete from public.note_its where id in (
    select id from public.note_its where owner_user_id = p_owner and author_user_id = me order by created_at desc offset 5);
  delete from public.note_its where id in (
    select id from public.note_its where owner_user_id = p_owner order by created_at desc offset 80);
  return nid;
end $$;

-- El interruptor de Widgets. Prenderlo por primera vez arranca la prueba (cuentas gratis).
create or replace function public.note_it_set_shown(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_on and public._note_it_locked(me) then raise exception 'notes_locked'; end if;
  insert into public.note_it_boards (owner_user_id, shown, first_on) values (me, p_on, case when p_on then now() end)
  on conflict (owner_user_id) do update
    set shown = excluded.shown, first_on = coalesce(note_it_boards.first_on, excluded.first_on), updated_at = now();
end $$;

create or replace function public.note_it_set_pos(p_pos jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k text; clean jsonb := '{}'::jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_pos is null or jsonb_typeof(p_pos) <> 'object' then raise exception 'bad_pos'; end if;
  foreach k in array array['d', 'p'] loop
    if jsonb_typeof(p_pos->k) = 'array' and jsonb_array_length(p_pos->k) = 2
       and jsonb_typeof(p_pos->k->0) = 'number' and jsonb_typeof(p_pos->k->1) = 'number' then
      clean := clean || jsonb_build_object(k, jsonb_build_array(
        round(least(1, greatest(0, (p_pos->k->>0)::numeric)), 4), round(least(1, greatest(0, (p_pos->k->>1)::numeric)), 4)));
    end if;
  end loop;
  insert into public.note_it_boards (owner_user_id, pos) values (me, clean)
  on conflict (owner_user_id) do update set pos = note_it_boards.pos || excluded.pos, updated_at = now();
end $$;

revoke all on function public.note_it_set_pos(jsonb) from public, anon;
grant execute on function public.note_it_set_pos(jsonb) to authenticated;
revoke all on function public._note_it_shown(uuid) from public, anon, authenticated;
revoke all on function public._note_it_trial_end(uuid) from public, anon, authenticated;
revoke all on function public.note_it_list(uuid) from public;
grant execute on function public.note_it_list(uuid) to anon, authenticated;
revoke all on function public.note_it_set_shown(boolean) from public, anon;
grant execute on function public.note_it_set_shown(boolean) to authenticated;
