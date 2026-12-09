-- Note it (2026-12-09): notitas apiladas en la sala. Cualquier cuenta verificada deja una notita (dibujo con el dedo o
-- el mouse y/o un texto corto) en la sala de otra persona; se apilan una encima de la otra y se pasan de a una.
-- Prendido en todas las salas; la dueña elige en el widget: abiertas / con aprobación / apagadas (note_it_boards).
-- Pro / Fundador: siempre. Gratis: prueba de 3 días desde que la dueña ve su pila o le pegan la primera notita; después
-- la pila desaparece para las visitas y la dueña ve el candado de Pro (las notitas quedan guardadas por si paga).
-- El dibujo se guarda como trazos chicos (jsonb, ≤ 24 KB): nada en Storage. Todo pasa por las funciones de abajo.

create table if not exists public.note_its (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  paper text not null default 'yellow' check (paper in ('yellow', 'pink', 'blue', 'green', 'lilac', 'black')),
  body text not null default '' check (char_length(body) <= 120),
  strokes jsonb not null default '[]'::jsonb check (jsonb_typeof(strokes) = 'array' and octet_length(strokes::text) <= 24000),
  tilt smallint not null default 0 check (tilt between -5 and 5),
  approved boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists note_its_owner on public.note_its (owner_user_id, created_at desc);
create index if not exists note_its_author on public.note_its (author_user_id, created_at desc);
alter table public.note_its enable row level security;
revoke all on public.note_its from anon, authenticated;

create table if not exists public.note_it_boards (
  owner_user_id uuid primary key references auth.users(id) on delete cascade,
  mode text not null default 'open' check (mode in ('open', 'approve', 'off')),
  trial_started timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.note_it_boards enable row level security;
revoke all on public.note_it_boards from anon, authenticated;

create or replace function public._note_it_mode(p_owner uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select mode from public.note_it_boards where owner_user_id = p_owner), 'open')
$$;

create or replace function public._note_it_pro(p_owner uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pro_members where user_id = p_owner and (until is null or until > now()))
$$;

-- Hasta cuándo dura la prueba (null = todavía no empezó; sin tope para Pro, se mira aparte).
create or replace function public._note_it_trial_end(p_owner uuid) returns timestamptz language sql stable security definer set search_path = public as $$
  select trial_started + interval '3 days' from public.note_it_boards where owner_user_id = p_owner
$$;

create or replace function public._note_it_locked(p_owner uuid) returns boolean language sql stable security definer set search_path = public as $$
  select not public._note_it_pro(p_owner) and coalesce(public._note_it_trial_end(p_owner) < now(), false)
$$;

-- La pila: las 60 más nuevas (la dueña ve también las que esperan aprobación; cada quien ve las suyas).
create or replace function public.note_it_list(p_owner uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mode text; mine boolean := me is not null and me = p_owner; pro boolean := public._note_it_pro(p_owner);
begin
  -- La prueba de las cuentas gratis arranca la primera vez que la dueña ve su pila.
  if mine then insert into public.note_it_boards (owner_user_id) values (p_owner) on conflict (owner_user_id) do nothing; end if;
  mode := public._note_it_mode(p_owner);
  if public._note_it_locked(p_owner) then
    return jsonb_build_object('mode', mode, 'locked', true, 'pro', false, 'notes', '[]'::jsonb);
  end if;
  if mode = 'off' and not mine then return jsonb_build_object('mode', 'off', 'notes', '[]'::jsonb); end if;
  return jsonb_build_object(
    'mode', mode, 'pro', pro, 'locked', false,
    'trial_end', case when mine and not pro then public._note_it_trial_end(p_owner) end,
    'pending', case when mine then (select count(*) from public.note_its n where n.owner_user_id = p_owner and not n.approved) end,
    'notes', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('id', n.id, 'author', n.author_user_id, 'handle', public._chat_handle(n.author_user_id), 'paper', n.paper,
        'body', n.body, 'strokes', n.strokes, 'tilt', n.tilt, 'approved', n.approved, 'at', n.created_at) x
        from public.note_its n
       where n.owner_user_id = p_owner and not public.is_banned(n.author_user_id)
         and (n.approved or mine or n.author_user_id = me)
       order by n.created_at desc limit 60) s), '[]'::jsonb));
end $$;

create or replace function public.note_it_put(p_owner uuid, p_paper text, p_body text, p_strokes jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mode text := public._note_it_mode(p_owner); nid uuid; body text := btrim(coalesce(p_body, ''));
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if mode = 'off' then raise exception 'notes_off'; end if;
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
  -- Si la dueña todavía no vio su pila, la prueba arranca con la primera notita.
  insert into public.note_it_boards (owner_user_id) values (p_owner) on conflict (owner_user_id) do nothing;
  -- Cada persona deja hasta 5 en una misma sala (se va la más vieja) y la sala guarda las 80 más nuevas.
  delete from public.note_its where id in (
    select id from public.note_its where owner_user_id = p_owner and author_user_id = me order by created_at desc offset 5);
  delete from public.note_its where id in (
    select id from public.note_its where owner_user_id = p_owner order by created_at desc offset 80);
  return nid;
end $$;

create or replace function public.note_it_remove(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  delete from public.note_its where id = p_id and (owner_user_id = me or author_user_id = me or public.is_admin());
end $$;

create or replace function public.note_it_approve(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  update public.note_its set approved = true where id = p_id and owner_user_id = me;
end $$;

create or replace function public.note_it_set_mode(p_mode text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_mode not in ('open', 'approve', 'off') then raise exception 'bad_mode'; end if;
  insert into public.note_it_boards (owner_user_id, mode) values (me, p_mode)
  on conflict (owner_user_id) do update set mode = excluded.mode, updated_at = now();
end $$;

revoke all on function public._note_it_mode(uuid) from public, anon, authenticated;
revoke all on function public._note_it_pro(uuid) from public, anon, authenticated;
revoke all on function public._note_it_trial_end(uuid) from public, anon, authenticated;
revoke all on function public._note_it_locked(uuid) from public, anon, authenticated;
revoke all on function public.note_it_list(uuid) from public;
revoke all on function public.note_it_put(uuid, text, text, jsonb) from public, anon;
revoke all on function public.note_it_remove(uuid) from public, anon;
revoke all on function public.note_it_approve(uuid) from public, anon;
revoke all on function public.note_it_set_mode(text) from public, anon;
grant execute on function public.note_it_list(uuid) to anon, authenticated;
grant execute on function public.note_it_put(uuid, text, text, jsonb) to authenticated;
grant execute on function public.note_it_remove(uuid) to authenticated;
grant execute on function public.note_it_approve(uuid) to authenticated;
grant execute on function public.note_it_set_mode(text) to authenticated;
