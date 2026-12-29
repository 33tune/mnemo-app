-- Insignias e Invitar (2026-12-29). Aplicada el 2026-12-29. NO toca ninguna tabla que ya exista: suma 7 tablas chicas, sus funciones y un trigger en
-- explore_cards (cuando alguien termina su card). Se cambian tres funciones, sumándoles algo al final: author_rooms (las
-- insignias de cada autor), my_activity y my_unread_activity (el aviso «se unió con tu link»).
--
-- Un invitado suma si pasa las tres: otro dispositivo, otra conexión (hasta 2 por conexión) y card terminada con foto.
-- 20, 50 y 100 esperan el OK de un admin. La conexión se guarda cifrada (con una sal que no sale de la base) y se borra a los 90 días.

-- ── Tablas ──────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.invites (
  invited uuid primary key references auth.users(id) on delete cascade,
  inviter uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  state text not null default 'wait' check (state in ('wait', 'ok', 'no')),
  why text,               -- own: el dispositivo de quien invita · dev: el de otro invitado · net: tercera en esa conexión · ban · admin
  counted_at timestamptz,
  dev text, net text, kind text,
  check (invited <> inviter)
);
create index if not exists invites_inviter on public.invites (inviter, state);
create index if not exists invites_dev on public.invites (dev) where dev is not null;

/** Dónde usó myLand cada cuenta: 'd' = dispositivo, 'n' = conexión (solo de quien invita). Todo cifrado. */
create table if not exists public.invite_marks (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('d', 'n')),
  mark text not null,
  at timestamptz not null default now(),
  primary key (user_id, kind, mark)
);
create index if not exists invite_marks_mark on public.invite_marks (mark);

create table if not exists public.invite_looks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  msg text not null default '' check (length(msg) <= 80),
  bg text not null default 'room' check (bg ~ '^[a-z]{1,16}$'),
  sticker text check (sticker ~ '^[a-z-]{1,24}$'),
  updated_at timestamptz not null default now()
);

/** El nivel más alto que un admin aprobó (20, 50 o 100). */
create table if not exists public.invite_levels (
  user_id uuid primary key references auth.users(id) on delete cascade,
  level int not null check (level in (20, 50, 100)),
  by_admin uuid, at timestamptz not null default now()
);

/** Las que no se calculan: Navidad y Discord (solas) y las que da un admin. */
create table if not exists public.badge_grants (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge text not null check (badge in ('flake', 'pad', 'bug', 'trophy', 'potion', 'mic', 'swords')),
  by_admin uuid, at timestamptz not null default now(),
  primary key (user_id, badge)
);

/** Los dibujos que tiene cada cuenta («flame-3», «card»…): lo único público. Premium, Pro y Fundador salen de sus planes. */
create table if not exists public.badge_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  arts text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.invite_salt (one boolean primary key default true check (one), salt text not null);
insert into public.invite_salt (salt) values (encode(extensions.gen_random_bytes(32), 'hex')) on conflict do nothing;

alter table public.invites enable row level security;
alter table public.invite_marks enable row level security;
alter table public.invite_looks enable row level security;
alter table public.invite_levels enable row level security;
alter table public.badge_grants enable row level security;
alter table public.badge_stats enable row level security;
alter table public.invite_salt enable row level security;
revoke all on public.invites, public.invite_marks, public.invite_looks, public.invite_levels, public.badge_grants, public.badge_stats, public.invite_salt from public, anon, authenticated;
grant select on public.badge_stats to anon, authenticated;
drop policy if exists badge_stats_read on public.badge_stats;
create policy badge_stats_read on public.badge_stats for select using (true);

-- ── Internas ────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public._invite_hash(p text) returns text
language sql stable security definer set search_path to 'public' as $$
  select case when coalesce(p, '') = '' then null
    else left(encode(extensions.digest((select salt from public.invite_salt) || p, 'sha256'), 'hex'), 32) end $$;

/** La conexión de este pedido. cf-connecting-ip la pone Cloudflare: el navegador no la puede inventar. En IPv6, la casa entera (/64). */
create or replace function public._invite_net() returns text
language plpgsql stable security definer set search_path to 'public' as $$
declare h json; ip text;
begin
  h := nullif(current_setting('request.headers', true), '')::json;
  ip := trim(coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(h->>'x-forwarded-for', ',', 1)));
  if coalesce(ip, '') = '' then return null; end if;
  if family(ip::inet) = 6 then ip := host(network(set_masklen(ip::inet, 64))); end if;
  return public._invite_hash(ip);
exception when others then
  return null; -- un encabezado raro nunca impide registrarse
end $$;

create or replace function public._invite_mark(p_uid uuid, p_dev text, p_net boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare n text;
begin
  if length(coalesce(p_dev, '')) between 16 and 64 then
    insert into public.invite_marks (user_id, kind, mark) values (p_uid, 'd', public._invite_hash(p_dev)) on conflict do nothing;
  end if;
  if p_net then
    n := public._invite_net();
    if n is not null then insert into public.invite_marks (user_id, kind, mark) values (p_uid, 'n', n) on conflict do nothing; end if;
  end if;
end $$;

/** De quién es un código (su @). Si cambió de @, el de antes sigue llevando a su cuenta mientras nadie lo use. */
create or replace function public._invite_owner(p_code text) returns uuid
language sql stable security definer set search_path to 'public' as $$
  select u from (
    select p.user_id u, 1 o, null::timestamptz t from public.profiles p where p.handle = lower(p_code) and p.handle not like 'temp\_%'
    union all
    select h.user_id, 2, h.until from public.handle_holds h where h.handle = lower(p_code)
  ) x where u is not null and not public.is_banned(u) order by o, t desc nulls last limit 1 $$;

create or replace function public._badge_steps(p_id text, p_steps int[], n bigint) returns text
language sql immutable set search_path to 'public' as $$
  select case when l > 0 then p_id || '-' || l end from (select count(*) l from unnest(p_steps) s where n >= s) x $$;

/** Los números de una cuenta y sus dibujos. Escribe solo si algo cambió. */
create or replace function public._badge_refresh(p_uid uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v_inv bigint; v_lvl int; v_top bigint; v_views bigint; v_fav bigint; v_gift bigint; v_og boolean; v_got text[]; v_arts text[];
begin
  select count(*) into v_inv from public.invites where inviter = p_uid and state = 'ok';
  select level into v_lvl from public.invite_levels where user_id = p_uid;
  v_top := case when v_lvl = 100 then v_inv when v_lvl = 50 then least(v_inv, 99) when v_lvl = 20 then least(v_inv, 49) else least(v_inv, 19) end;
  select count(*) into v_views from public.profile_views where profile_user_id = p_uid;
  select count(*) into v_fav from public.favorites where target_user_id = p_uid;
  select count(*) into v_gift from public.premium_gifts where buyer = p_uid and revoked_at is null;
  -- OG = las primeras 1.000 cuentas (la número 1.000 se creó el 28/11/2026 a las 22:11 UTC).
  v_og := exists (select 1 from public.profiles where user_id = p_uid and created_at <= '2026-11-28 22:11:04+00');
  v_got := coalesce((select array_agg(badge order by badge) from public.badge_grants where user_id = p_uid), '{}');
  v_arts := array_remove(array[
    public._badge_steps('flame', array[1, 5, 10, 20, 50, 100], v_top), public._badge_steps('eye', array[100, 300, 500, 1000], v_views),
    public._badge_steps('heart', array[10, 50, 100, 1000], v_fav), case when v_gift > 0 then 'gift' end, case when v_og then 'card' end], null) || v_got;
  insert into public.badge_stats as b (user_id, arts) values (p_uid, v_arts)
    on conflict (user_id) do update set arts = excluded.arts, updated_at = now() where b.arts is distinct from excluded.arts;
  return jsonb_build_object('invites', v_inv, 'invitesTop', v_top, 'views', v_views, 'favorites', v_fav, 'gifts', v_gift, 'og', v_og, 'got', to_jsonb(v_got));
end $$;

/** ¿Suma? Se mira una sola vez: cuando el invitado termina su card. */
create or replace function public._invite_check(p_invited uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare i public.invites; w text;
begin
  select * into i from public.invites where invited = p_invited and state = 'wait';
  if not found then return; end if;
  if not exists (select 1 from public.explore_cards where user_id = p_invited and finished) then return; end if;
  -- Con foto, y mirado en la card guardada: «terminada» lo dice el navegador.
  if not exists (
    select 1 from public.canvases c, lateral (select case when jsonb_typeof(c.data->'published') = 'object' then c.data->'published' else c.data end s) x,
      lateral jsonb_array_elements(case when jsonb_typeof(x.s->'profiles') = 'array' then x.s->'profiles' else '[]' end) p
    where c.user_id = p_invited and c.type = 'space' and coalesce(p->>'photo', '') <> '') then return; end if;
  -- Dos invitados de la misma persona a la vez: de a uno, o pasarían los dos.
  perform pg_advisory_xact_lock(hashtext('invite:' || i.inviter::text));
  select * into i from public.invites where invited = p_invited and state = 'wait' for update;
  if not found then return; end if;
  w := case
    when public.is_banned(i.inviter) or public.is_banned(i.invited) then 'ban'
    when i.dev is null then 'dev'
    when exists (select 1 from public.invite_marks m where m.user_id = i.inviter and m.kind = 'd' and m.mark = i.dev) then 'own'
    when exists (select 1 from public.invites o where o.inviter = i.inviter and o.invited <> i.invited and o.dev = i.dev and o.at <= i.at) then 'dev'
    when i.net is not null and (select count(*) from public.invites o where o.inviter = i.inviter and o.state = 'ok' and o.net = i.net) >= 2 then 'net'
  end;
  update public.invites set state = case when w is null then 'ok' else 'no' end, why = w, counted_at = case when w is null then now() end where invited = p_invited;
  if w is null then perform public._badge_refresh(i.inviter); end if;
end $$;

create or replace function public._invite_on_card() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._invite_check(new.user_id);
  return null;
exception when others then
  return null; -- nunca impide guardar la card
end $$;
drop trigger if exists explore_cards_invite on public.explore_cards;
create trigger explore_cards_invite after insert or update on public.explore_cards for each row when (new.finished) execute function public._invite_on_card();

revoke execute on function public._invite_hash(text), public._invite_net(), public._invite_mark(uuid, text, boolean), public._invite_owner(text),
  public._badge_steps(text, int[], bigint), public._badge_refresh(uuid), public._invite_check(uuid), public._invite_on_card() from public, anon, authenticated;

-- ── Lo que llama la app ─────────────────────────────────────────────────────────────────────────────────────────────
/** Mis números (al abrir la sala). Quien entra en Navidad (24/12 al 6/1) se lleva la suya. */
create or replace function public.my_badges(p_dev text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid();
begin
  if u is null then return null; end if;
  if now() >= '2026-12-24' and now() < '2027-01-07' then
    insert into public.badge_grants (user_id, badge) values (u, 'flake') on conflict do nothing;
  end if;
  perform public._invite_mark(u, p_dev, exists (select 1 from public.invites where inviter = u));
  return public._badge_refresh(u);
end $$;

/** La de Discord, al tocar «Unirme». */
create or replace function public.badge_discord() returns void
language sql security definer set search_path to 'public' as $$
  insert into public.badge_grants (user_id, badge) select auth.uid(), 'pad' where auth.uid() is not null on conflict do nothing $$;

/** Menú Invitar: cómo está mi página y quiénes se unieron (sin el motivo de los que no suman). */
create or replace function public.my_invites(p_dev text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid();
begin
  if u is null then return null; end if;
  perform public._invite_mark(u, p_dev, true);
  return jsonb_build_object(
    'look', (select jsonb_build_object('msg', l.msg, 'bg', l.bg, 'sticker', l.sticker) from public.invite_looks l where l.user_id = u),
    'count', (select count(*) from public.invites where inviter = u and state = 'ok'),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', x.invited, 'at', x.at, 'state', x.state) order by x.at desc)
      from (select invited, at, state from public.invites where inviter = u order by at desc limit 200) x), '[]'));
end $$;

create or replace function public.invite_look_set(p_msg text, p_bg text, p_sticker text) returns void
language sql security definer set search_path to 'public' as $$
  insert into public.invite_looks (user_id, msg, bg, sticker)
    select auth.uid(), left(regexp_replace(coalesce(p_msg, ''), '[<>[:cntrl:]]+', ' ', 'g'), 80), coalesce(p_bg, 'room'), p_sticker where auth.uid() is not null
  on conflict (user_id) do update set msg = excluded.msg, bg = excluded.bg, sticker = excluded.sticker, updated_at = now() $$;

/** La página de visita y el campo «¿Te invitó alguien?»: de quién es ese código. */
create or replace function public.invite_page(p_code text) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', p.user_id, 'handle', p.handle, 'premium', public.premium_of(p.user_id),
    'look', (select jsonb_build_object('msg', l.msg, 'bg', l.bg, 'sticker', l.sticker) from public.invite_looks l where l.user_id = p.user_id))
  from public.profiles p where p.user_id = public._invite_owner(p_code) $$;

/** Una cuenta recién creada dice quién la invitó: una sola vez, en su primer día. */
create or replace function public.invite_claim(p_code text, p_dev text default null, p_kind text default null) returns text
language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); o uuid;
begin
  if u is null then return 'out'; end if;
  if not exists (select 1 from auth.users where id = u and created_at > now() - interval '1 day') then return 'late'; end if;
  o := public._invite_owner(p_code);
  if o is null then return 'none'; end if;
  if o = u then return 'self'; end if;
  insert into public.invites (invited, inviter, dev, net, kind)
    values (u, o, case when length(coalesce(p_dev, '')) between 16 and 64 then public._invite_hash(p_dev) end, public._invite_net(), public._invite_hash(left(p_kind, 400)))
    on conflict do nothing;
  if not found then return 'already'; end if;
  perform public._invite_check(u); -- por si ya había terminado la card
  return 'ok';
end $$;

-- ── Admin ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Señales para mirar a un invitado. Ninguna alcanza sola: hermanos y amigos comparten wifi o celular. */
create or replace function public._invite_flags(i public.invites) returns text[]
language sql stable security definer set search_path to 'public' as $$
  select array_remove(array[
    case when exists (select 1 from public.invite_marks m where m.user_id = i.inviter and m.kind = 'n' and m.mark = i.net) then 'wifi' end,
    case when exists (select 1 from public.invite_marks m where m.user_id not in (i.inviter, i.invited) and m.kind = 'd' and m.mark = i.dev) then 'otra' end,
    case when exists (select 1 from public.invites o where o.inviter = i.inviter and o.invited <> i.invited and o.kind = i.kind and abs(extract(epoch from o.at - i.at)) < 86400) then 'igual' end,
    case when i.net is null then 'sin' end], null) $$;
revoke execute on function public._invite_flags(public.invites) from public, anon, authenticated;

/** Quienes esperan el OK de 20, 50 o 100 y, después, los que más invitaron. */
create or replace function public.admin_invites() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.need is null, r.n desc, r.handle) from (
    select t.inviter id, p.handle, t.n, t.waiting, t.refused, coalesce(l.level, 0) level,
      case when t.n >= 100 and coalesce(l.level, 0) < 100 then 100 when t.n >= 50 and coalesce(l.level, 0) < 50 then 50 when t.n >= 20 and coalesce(l.level, 0) < 20 then 20 end need
    from (select inviter, count(*) filter (where state = 'ok') n, count(*) filter (where state = 'wait') waiting, count(*) filter (where state = 'no') refused
          from public.invites group by 1) t
    join public.profiles p on p.user_id = t.inviter left join public.invite_levels l on l.user_id = t.inviter
    order by 7 desc nulls last, 3 desc limit 100) r), '[]');
end $$;

create or replace function public.admin_invited(p_inviter uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.invited, 'handle', p.handle, 'at', i.at, 'state', i.state, 'why', i.why, 'flags', public._invite_flags(i),
      'back', exists (select 1 from public.canvases c where c.user_id = i.invited and c.updated_at > i.at + interval '1 day')) order by i.at desc)
    from (select * from public.invites where inviter = p_inviter order by at desc limit 300) i left join public.profiles p on p.user_id = i.invited), '[]');
end $$;

/** Aprobar un nivel (0 = quitarlo). */
create or replace function public.admin_invite_level(p_inviter uuid, p_level int) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_level = 0 then delete from public.invite_levels where user_id = p_inviter;
  else insert into public.invite_levels (user_id, level, by_admin) values (p_inviter, p_level, auth.uid())
    on conflict (user_id) do update set level = excluded.level, by_admin = excluded.by_admin, at = now(); end if;
  perform public._badge_refresh(p_inviter);
end $$;

/** Quitar o devolver un invitado de la cuenta. */
create or replace function public.admin_invite_set(p_invited uuid, p_ok boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare o uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.invites set state = case when p_ok then 'ok' else 'no' end, why = 'admin', counted_at = case when p_ok then coalesce(counted_at, now()) end
    where invited = p_invited returning inviter into o;
  if o is not null then perform public._badge_refresh(o); end if;
end $$;

/** Dar o quitar a mano: Cazador de bugs, Ganador, Ayudante, Creador, Staff. Devuelve las que quedan (null = no existe ese @). */
create or replace function public.admin_badge(p_handle text, p_badge text default null, p_on boolean default true) returns text[]
language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select user_id into u from public.profiles where handle = lower(trim(leading '@' from trim(p_handle)));
  if u is null then return null; end if;
  if p_badge in ('bug', 'trophy', 'potion', 'mic', 'swords') then
    if p_on then insert into public.badge_grants (user_id, badge, by_admin) values (u, p_badge, auth.uid()) on conflict do nothing;
    else delete from public.badge_grants where user_id = u and badge = p_badge; end if;
    perform public._badge_refresh(u);
  end if;
  return coalesce((select array_agg(badge order by badge) from public.badge_grants where user_id = u and badge not in ('flake', 'pad')), '{}');
end $$;

revoke execute on function public.my_badges(text), public.badge_discord(), public.my_invites(text), public.invite_look_set(text, text, text), public.invite_claim(text, text, text),
  public.admin_invites(), public.admin_invited(uuid), public.admin_invite_level(uuid, int), public.admin_invite_set(uuid, boolean), public.admin_badge(text, text, boolean) from public, anon;
grant execute on function public.my_badges(text), public.badge_discord(), public.my_invites(text), public.invite_look_set(text, text, text), public.invite_claim(text, text, text),
  public.admin_invites(), public.admin_invited(uuid), public.admin_invite_level(uuid, int), public.admin_invite_set(uuid, boolean), public.admin_badge(text, text, boolean) to authenticated;
revoke execute on function public.invite_page(text) from public;
grant execute on function public.invite_page(text) to anon, authenticated;

-- ── Lo que ya existía, con un agregado ──────────────────────────────────────────────────────────────────────────────
-- author_rooms: igual que hoy + los dibujos de cada autor. Cambia lo que devuelve: hay que borrarla y crearla (en la misma transacción).
drop function if exists public.author_rooms(uuid[]);
create function public.author_rooms(p_ids uuid[])
returns table(user_id uuid, handle text, display_name text, room jsonb, pro jsonb, premium boolean, badges text[])
language sql stable set search_path to 'public' as $$
  select p.user_id, p.handle, p.display_name,
    (select jsonb_build_object('profiles', coalesce(x.s->'profiles', '[]'::jsonb), 'bgColor', x.s->'bgColor', 'wallpaper', x.s->'wallpaper')
       from (select case when jsonb_typeof(c.data->'published') = 'object' then c.data->'published' else c.data end as s
               from canvases c where c.user_id = p.user_id and c.type = 'space' order by c.created_at asc limit 1) x),
    (select jsonb_build_object('tier', m.tier, 'serial', m.serial, 'prefs', m.prefs) from public.pro_members m
      where m.user_id = p.user_id and (m.until is null or m.until > now())),
    public.premium_of(p.user_id),
    (select b.arts from public.badge_stats b where b.user_id = p.user_id)
  from profiles p
  where p.user_id = any(p_ids[1:300]);
$$;
grant execute on function public.author_rooms(uuid[]) to anon, authenticated, service_role;

-- Las dos de Avisos son las que están hoy en la base (leídas el 2026-12-29) más el renglón de invitados.
create or replace function public.my_activity(p_before timestamptz default null, p_limit int default 40)
returns table(kind text, actor uuid, post_id uuid, wall_owner uuid, body text, at timestamptz)
language sql stable security definer set search_path to 'public' as $$
  select * from (
    select 'wall'::text, c.author_user_id, c.id, c.profile_user_id, c.body, c.created_at from public.comments c
      where c.profile_user_id = auth.uid() and c.author_user_id <> auth.uid() and c.parent_id is null
    union all
    select 'reply', r.author_user_id, r.id, r.profile_user_id, r.body, r.created_at from public.comments r
      where r.profile_user_id = auth.uid() and r.parent_id is not null and r.author_user_id <> auth.uid()
    union all
    select 'reply', r.author_user_id, r.id, r.profile_user_id, r.body, r.created_at from public.comments r
      where r.parent_id in (select p.id from public.comments p where p.author_user_id = auth.uid() and p.parent_id is null)
        and r.profile_user_id <> auth.uid() and r.author_user_id <> auth.uid()
    union all
    select 'mention', c.author_user_id, c.id, c.profile_user_id, coalesce(nullif(c.title, ''), left(c.body, 650)), m.created_at from public.comment_mentions m
      join public.comments c on c.id = m.comment_id
      where m.user_id = auth.uid()
    union all
    select 'like', l.user_id, c.id, c.profile_user_id, coalesce(nullif(c.title, ''), left(c.body, 650)), l.created_at from public.comment_likes l
      join public.comments c on c.id = l.comment_id
      where c.author_user_id = auth.uid() and l.user_id <> auth.uid()
    union all
    select 'favorite', f.user_id, null::uuid, f.target_user_id, null::text, f.created_at from public.favorites f
      where f.target_user_id = auth.uid() and f.user_id <> auth.uid()
    union all
    select 'repost', r.user_id, r.post_id, r.owner_id, coalesce(nullif(c.title, ''), left(c.body, 650), r.rkey), r.created_at from public.reposts r
      left join public.comments c on c.id = r.post_id
      where r.owner_id = auth.uid() and r.user_id <> auth.uid()
    union all
    select 'rcomment', rc.author_id, null, rc.owner_id, rc.rkey || ' ' || rc.body, rc.created_at from public.resource_comments rc
      where rc.owner_id = auth.uid() and rc.author_id <> auth.uid()
    union all
    select 'rlike', rl.user_id, null, rl.owner_id, rl.rkey, rl.created_at from public.resource_likes rl
      where rl.owner_id = auth.uid() and rl.user_id <> auth.uid()
    union all
    select 'invite', i.invited, null::uuid, i.inviter, null::text, i.counted_at from public.invites i
      where i.inviter = auth.uid() and i.state = 'ok'
  ) a (kind, actor, post_id, wall_owner, body, at)
  where not public.is_banned(a.actor) and (p_before is null or a.at < p_before)
  order by a.at desc limit least(coalesce(p_limit, 40), 80);
$$;

create or replace function public.my_unread_activity() returns bigint
language sql stable security definer set search_path to 'public' as $$
  with me as (select auth.uid() u),
  s as (select coalesce((select seen_at from public.comment_reads where user_id = auth.uid()), now() - interval '30 days') t),
  mine as (select c.id from public.comments c where c.author_user_id = (select u from me) and c.parent_id is null),
  ev as (
    select c.author_user_id a from public.comments c
      where c.profile_user_id = (select u from me) and c.created_at > (select t from s) and c.author_user_id <> (select u from me)
    union all
    select r.author_user_id from public.comments r
      where r.parent_id in (select id from mine) and r.created_at > (select t from s) and r.author_user_id <> (select u from me)
        and r.profile_user_id <> (select u from me)
    union all
    select c.author_user_id from public.comment_mentions m join public.comments c on c.id = m.comment_id
      where m.user_id = (select u from me) and m.created_at > (select t from s)
    union all
    select l.user_id from public.comment_likes l
      where l.comment_id in (select c.id from public.comments c where c.author_user_id = (select u from me))
        and l.created_at > (select t from s) and l.user_id <> (select u from me)
    union all
    select f.user_id from public.favorites f
      where f.target_user_id = (select u from me) and f.created_at > (select t from s) and f.user_id <> (select u from me)
    union all
    select r.user_id from public.reposts r
      where r.owner_id = (select u from me) and r.created_at > (select t from s) and r.user_id <> (select u from me)
    union all
    select rc.author_id from public.resource_comments rc
      where rc.owner_id = (select u from me) and rc.created_at > (select t from s) and rc.author_id <> (select u from me)
    union all
    select rl.user_id from public.resource_likes rl
      where rl.owner_id = (select u from me) and rl.created_at > (select t from s) and rl.user_id <> (select u from me)
    union all
    select i.invited from public.invites i
      where i.inviter = (select u from me) and i.state = 'ok' and i.counted_at > (select t from s)
  )
  select least(count(*), 80) from (select a from ev limit 200) x where not public.is_banned(x.a);
$$;

-- ── Navidad para quien ya entró, y la limpieza de los 90 días ───────────────────────────────────────────────────────
insert into public.badge_grants (user_id, badge)
  select distinct s.user_id, 'flake' from auth.sessions s
  where s.user_id is not null and (s.created_at >= '2026-12-24' or s.refreshed_at >= '2026-12-24') on conflict do nothing;

create or replace function public._invite_gc() returns void
language sql security definer set search_path to 'public' as $$
  update public.invites set dev = null, net = null, kind = null where at < now() - interval '90 days' and (dev is not null or net is not null or kind is not null);
  delete from public.invite_marks where at < now() - interval '90 days';
$$;
revoke execute on function public._invite_gc() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('invite-gc', '23 7 * * *', 'select public._invite_gc()'); end if;
end $$;

notify pgrst, 'reload schema';
