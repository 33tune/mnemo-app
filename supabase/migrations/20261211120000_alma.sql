-- Alma (MVP, 2026-12-11): la capa de juego de myLand. Roles (= títulos), Layers 01–13, 5 frecuencias (se ven
-- como rayitas, nunca números), interferencia y logros coleccionables.
--
-- Liviano a propósito: SIN triggers y SIN cron. Todo se calcula a pedido desde las tablas que ya existen
-- (comments, comment_likes, favorites, profile_views, reposts, note_its, chat_rooms, verified_users) y se guarda
-- en alma_state:
--   * alma_me()      — la dueña abre su sala o Alma: recalcula si lo guardado tiene más de 5 min.
--   * alma_public()  — pestaña Alma del dorso: recalcula si tiene más de 1 día.
--   * alma_titles()  — el título junto al @ en posts: solo lee.
-- Los roles y logros ganados nunca se pierden (se suman a lo guardado). Nada de esto cambia lo que ya existe.
--
-- Por ahora solo lo ven los admins (ui_flags.alma). Para mostrarlo a todos:
--   update public.app_flags set enabled = true where key = 'alma_visible_all';

insert into public.app_flags (key, enabled) values ('alma_visible_all', false) on conflict (key) do nothing;

create or replace function public.ui_flags() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', coalesce(public.is_admin(), false),
    'salas', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'salas_visible_all'), false),
    'widgets', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'widgets_visible_all'), false),
    'alma', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'alma_visible_all'), false)
  )
$$;

-- ── Catálogo (copia de src/lib/almaCatalog.ts: id, métrica y cuánto hace falta) ───────────────────────────────
create table if not exists public.alma_catalog (
  id text primary key,
  kind text not null check (kind in ('role', 'logro')),
  family text,
  rarity text not null check (rarity in ('common', 'rare', 'epic', 'mythic', 'secret')),
  metric text not null,
  need int not null check (need > 0),
  sort int not null default 0
);
alter table public.alma_catalog enable row level security;
revoke all on public.alma_catalog from anon, authenticated;

insert into public.alma_catalog (id, kind, family, rarity, metric, need, sort) values
  ('lurker', 'role', 'Void', 'common', 'lurk', 20, 1),
  ('night-owl', 'role', 'Void', 'common', 'night', 3, 2),
  ('wifi-phantom', 'role', 'Void', 'rare', 'void', 60, 3),
  ('ghost-powerlines', 'role', 'Void', 'epic', 'n3am', 5, 4),
  ('static-saint', 'role', 'Void', 'epic', 'void', 150, 5),
  ('nobody-knows', 'role', 'Void', 'mythic', 'void', 400, 6),
  ('crybaby', 'role', 'Ruin', 'common', 'posts', 3, 7),
  ('black-lace', 'role', 'Ruin', 'common', 'crafted', 3, 8),
  ('girl-screen', 'role', 'Ruin', 'rare', 'images', 5, 9),
  ('airplane-mode-heart', 'role', 'Ruin', 'rare', 'night', 15, 10),
  ('velvet-ruin', 'role', 'Ruin', 'epic', 'craft', 150, 11),
  ('fallen-halo', 'role', 'Ruin', 'mythic', 'comeback', 1, 12),
  ('requiem', 'role', 'Ruin', 'mythic', 'posts', 150, 13),
  ('red-flag', 'role', 'Chaos', 'common', 'replies_got', 10, 14),
  ('hot-take', 'role', 'Chaos', 'common', 'best_post', 10, 15),
  ('chaos-gremlin', 'role', 'Chaos', 'rare', 'replies', 50, 16),
  ('unfiltered', 'role', 'Chaos', 'rare', 'posts', 50, 17),
  ('red-eye', 'role', 'Chaos', 'epic', 'best_post', 50, 18),
  ('agent-of-chaos', 'role', 'Chaos', 'epic', 'reposts_got', 20, 19),
  ('main-villain', 'role', 'Chaos', 'mythic', 'replies_got', 300, 20),
  ('sugar-rush', 'role', 'Sugar', 'common', 'likes_given', 50, 21),
  ('bunny-byte', 'role', 'Sugar', 'common', 'notes_given', 1, 22),
  ('mochi-heart', 'role', 'Sugar', 'common', 'favs_given', 5, 23),
  ('strawberry-milk', 'role', 'Sugar', 'rare', 'notes_given', 10, 24),
  ('bear-monitor', 'role', 'Sugar', 'rare', 'notes_got', 10, 25),
  ('glitter-gremlin', 'role', 'Sugar', 'rare', 'crafted', 15, 26),
  ('pastel-menace', 'role', 'Sugar', 'epic', 'charm', 150, 27),
  ('soft-glow', 'role', 'Halo', 'common', 'verified', 1, 28),
  ('cloud-walker', 'role', 'Halo', 'common', 'days', 7, 29),
  ('feather-light', 'role', 'Halo', 'rare', 'likes_given', 300, 30),
  ('heaven-sent', 'role', 'Halo', 'rare', 'favs_given', 20, 31),
  ('cable-angel', 'role', 'Halo', 'epic', 'days', 60, 32),
  ('digital-saint', 'role', 'Halo', 'epic', 'bond', 150, 33),
  ('halo-chair', 'role', 'Halo', 'mythic', 'bond', 400, 34),
  ('respawn', 'role', 'Pixel', 'common', 'days', 3, 35),
  ('side-quest', 'role', 'Pixel', 'common', 'wall_out', 3, 36),
  ('player-2', 'role', 'Pixel', 'rare', 'rooms', 1, 37),
  ('save-point', 'role', 'Pixel', 'rare', 'days', 30, 38),
  ('light-door', 'role', 'Pixel', 'rare', 'age', 60, 39),
  ('speedrunner', 'role', 'Pixel', 'epic', 'layer', 7, 40),
  ('final-boss', 'role', 'Pixel', 'mythic', 'layer', 13, 41),
  ('sketchbook-ghost', 'role', 'Ink', 'common', 'crafted', 1, 42),
  ('doodle-demon', 'role', 'Ink', 'common', 'images', 1, 43),
  ('loose-line', 'role', 'Ink', 'rare', 'crafted', 10, 44),
  ('color-thief', 'role', 'Ink', 'rare', 'images', 10, 45),
  ('hand-screen', 'role', 'Ink', 'epic', 'images', 30, 46),
  ('ink-witch', 'role', 'Ink', 'epic', 'craft', 200, 47),
  ('museum-ghost', 'role', 'Ink', 'mythic', 'craft', 500, 48),
  ('party-starter', 'role', 'Spark', 'common', 'favs_got', 5, 49),
  ('fan-favorite', 'role', 'Spark', 'common', 'likes_got', 50, 50),
  ('hype-machine', 'role', 'Spark', 'rare', 'hype', 150, 51),
  ('group-chat-queen', 'role', 'Spark', 'rare', 'rooms', 5, 52),
  ('center-stage', 'role', 'Spark', 'epic', 'views', 1000, 53),
  ('moon-poles', 'role', 'Spark', 'epic', 'charm', 300, 54),
  ('it-girl', 'role', 'Spark', 'mythic', 'favs_got', 100, 55),
  ('diary-leaker', 'role', 'Quill', 'common', 'posts', 10, 56),
  ('smudged-ink', 'role', 'Quill', 'common', 'replies', 10, 57),
  ('midnight-poet', 'role', 'Quill', 'rare', 'night', 7, 58),
  ('lost-letter', 'role', 'Quill', 'rare', 'wall_out', 20, 59),
  ('poison-pen', 'role', 'Quill', 'epic', 'replies', 200, 60),
  ('last-chapter', 'role', 'Quill', 'mythic', 'posts', 300, 61),
  ('unknown-signal', 'role', 'Secret', 'secret', 'n333', 1, 62),
  ('error-404', 'role', 'Secret', 'secret', 'n404', 1, 63),
  ('last-train', 'role', 'Secret', 'secret', 'n2359', 1, 64),
  ('insomnia', 'role', 'Secret', 'secret', 'n3am', 15, 65),
  ('last-online', 'role', 'Secret', 'secret', 'night', 50, 66),
  ('ghost-in-the-feed', 'role', 'Secret', 'secret', 'lurk', 300, 67),
  ('static-bloom', 'role', 'Secret', 'secret', 'notes_got', 50, 68),
  ('wired-child', 'role', 'Secret', 'secret', 'days', 100, 69),
  ('signal-lost', 'role', 'Secret', 'secret', 'favs_given', 100, 70),
  ('glitch-angel', 'role', 'Secret', 'secret', 'best_post', 100, 71),
  ('afterglow', 'role', 'Secret', 'secret', 'layer', 12, 72),
  ('first-post', 'logro', null, 'common', 'posts', 1, 73),
  ('first-image', 'logro', null, 'common', 'images', 1, 74),
  ('first-fav', 'logro', null, 'common', 'favs_got', 1, 75),
  ('verified', 'logro', null, 'common', 'verified', 1, 76),
  ('first-note', 'logro', null, 'common', 'notes_given', 1, 77),
  ('first-room', 'logro', null, 'common', 'rooms', 1, 78),
  ('seven-days', 'logro', null, 'common', 'days', 7, 79),
  ('hundred-views', 'logro', null, 'rare', 'views', 100, 80),
  ('ten-replies', 'logro', null, 'rare', 'replies_got', 10, 81),
  ('moon', 'logro', null, 'rare', 'night', 5, 82),
  ('hundred-likes', 'logro', null, 'rare', 'likes_got', 100, 83),
  ('old-key', 'logro', null, 'rare', 'age', 90, 84),
  ('layer-3', 'logro', null, 'common', 'layer', 3, 85),
  ('layer-7', 'logro', null, 'rare', 'layer', 7, 86),
  ('layer-13', 'logro', null, 'mythic', 'layer', 13, 87),
  ('crown', 'logro', null, 'epic', 'best_post', 50, 88),
  ('comeback', 'logro', null, 'epic', 'comeback', 1, 89),
  ('torii', 'logro', null, 'secret', 'n3am', 3, 90),
  ('cursed-tape', 'logro', null, 'secret', 'n333', 3, 91)
on conflict (id) do update set kind = excluded.kind, family = excluded.family, rarity = excluded.rarity,
  metric = excluded.metric, need = excluded.need, sort = excluded.sort;

-- ── Estado de cada cuenta (privado: se lee solo por las funciones de abajo) ───────────────────────────────────
create table if not exists public.alma_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  m jsonb not null default '{}'::jsonb,                         -- métricas crudas (nunca salen a la pantalla)
  stats int[] not null default '{0,0,0,0,0}',                   -- HYPE, CHARM, BOND, CRAFT, VOID
  up boolean[] not null default '{f,f,f,f,f}',                  -- subió desde la foto de hace ~1 día
  snap int[] not null default '{0,0,0,0,0}',
  snap_at timestamptz not null default now(),
  layer smallint not null default 1,
  interference smallint not null default 0,                     -- 0 limpia … 4 mucha estática
  roles text[] not null default '{}',
  logros text[] not null default '{}',
  seen text[] not null default '{}',
  title text,                                                   -- elegido ('-' = sin título); null = automático
  auto_title text,
  next_role text,
  computed_at timestamptz not null default now()
);
alter table public.alma_state enable row level security;
revoke all on public.alma_state from anon, authenticated;

create or replace function public._alma_pips(x int) returns int language sql immutable as $$
  select (x >= 5)::int + (x >= 20)::int + (x >= 60)::int + (x >= 150)::int + (x >= 400)::int
$$;

-- Métricas desde lo que ya existe. Hora local de Buenos Aires (la noche de myLand).
create or replace function public._alma_metrics(u uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with mine as (
    select c.id, c.profile_user_id, c.parent_id, c.created_at, (c.style is not null) as styled, (c.attach is not null) as img,
           (c.created_at at time zone 'America/Argentina/Buenos_Aires') as lt
    from public.comments c where c.author_user_id = u
  ),
  posts as (select * from mine where parent_id is null),
  got_likes as (select cl.comment_id, cl.created_at from public.comment_likes cl join posts p on p.id = cl.comment_id where cl.user_id <> u),
  got_replies as (select r.created_at from public.comments r join posts p on p.id = r.parent_id where r.author_user_id <> u),
  days as (select distinct lt::date as d from mine)
  select jsonb_build_object(
    'posts', (select count(*) from posts where profile_user_id = u),
    'wall_out', (select count(*) from posts where profile_user_id <> u),
    'replies', (select count(*) from mine where parent_id is not null),
    'crafted', (select count(*) from posts where styled),
    'images', (select count(*) from posts where img),
    'night', (select count(*) from mine where extract(hour from lt) < 5),
    'n3am', (select count(distinct lt::date) from mine where extract(hour from lt) = 3),
    'n333', (select count(distinct lt::date) from mine where to_char(lt, 'HH24:MI') = '03:33'),
    'n404', (select count(distinct lt::date) from mine where to_char(lt, 'HH24:MI') = '04:04'),
    'n2359', (select count(distinct lt::date) from mine where to_char(lt, 'HH24:MI') = '23:59'),
    'days', (select count(*) from days),
    'comeback', (select (coalesce(max(gap), 0) >= 30)::int from (select d - lag(d) over (order by d) as gap from days) g),
    'likes_got', (select count(*) from got_likes),
    'best_post', (select coalesce(max(n), 0) from (select count(*) as n from got_likes group by comment_id) x),
    'replies_got', (select count(*) from got_replies),
    'wall_got', (select count(*) from public.comments c where c.profile_user_id = u and c.author_user_id <> u and c.parent_id is null),
    'likes_given', (select count(*) from public.comment_likes where user_id = u),
    'favs_got', (select count(*) from public.favorites where target_user_id = u),
    'favs_given', (select count(*) from public.favorites where user_id = u),
    'views', (select count(*) from (select 1 from public.profile_views where profile_user_id = u limit 20000) v),
    'reposts_got', (select count(*) from public.reposts where owner_id = u and user_id <> u),
    'notes_got', (select count(*) from public.note_its where owner_user_id = u and author_user_id <> u),
    'notes_given', (select count(*) from public.note_its where author_user_id = u and owner_user_id <> u),
    'rooms', (select count(*) from public.chat_rooms where owner = u),
    'verified', (select count(*) from public.verified_users where user_id = u),
    'age', (select coalesce(floor(extract(epoch from now() - created_at) / 86400), 0)::int from auth.users where id = u),
    'last_got', greatest((select max(created_at) from got_likes), (select max(created_at) from got_replies),
                         (select max(created_at) from public.favorites where target_user_id = u),
                         (select max(created_at) from public.comments where profile_user_id = u and author_user_id <> u)),
    'last_gave', greatest((select max(created_at) from public.comment_likes where user_id = u),
                          (select max(created_at) from mine where parent_id is not null or profile_user_id <> u),
                          (select max(created_at) from public.favorites where user_id = u))
  )
$$;

create or replace function public._alma_recompute(u uuid) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  mx jsonb := public._alma_metrics(u);
  s int[]; xp int; lay int; d numeric; g numeric; itf int;
  have text[]; lg text[]; auto text; nxt text; st public.alma_state;
  th int[] := array[0, 10, 30, 60, 100, 160, 250, 380, 550, 800, 1150, 1600, 2200];
  n jsonb;
begin
  s := array[
    (mx->>'likes_got')::int + 3 * (mx->>'reposts_got')::int + 2 * (mx->>'replies_got')::int,                                   -- HYPE
    (mx->>'views')::int / 10 + 5 * (mx->>'favs_got')::int + 3 * (mx->>'notes_got')::int + 2 * (mx->>'wall_got')::int,            -- CHARM
    (mx->>'replies')::int + 2 * (mx->>'wall_out')::int + (mx->>'likes_given')::int / 3 + 2 * (mx->>'notes_given')::int
      + (mx->>'favs_given')::int + 3 * (mx->>'rooms')::int,                                                                   -- BOND
    (mx->>'posts')::int + 3 * (mx->>'crafted')::int + 2 * (mx->>'images')::int,                                                -- CRAFT
    4 * (mx->>'night')::int + 10 * (mx->>'n3am')::int                                                                         -- VOID
  ];
  xp := s[1] + s[2] + s[3] + s[4] + s[5];
  select count(*) into lay from unnest(th) t where t <= xp;
  mx := mx || jsonb_build_object('hype', s[1], 'charm', s[2], 'bond', s[3], 'craft', s[4], 'void', s[5], 'layer', lay,
    'lurk', greatest(0, (mx->>'likes_given')::int - 3 * ((mx->>'posts')::int + (mx->>'wall_out')::int + (mx->>'replies')::int)));

  -- Interferencia: sube si nadie te habla (2 días = 1 raya, hasta 4); dar (responder, likes, favoritos) la limpia.
  d := extract(epoch from now() - coalesce((mx->>'last_got')::timestamptz, now() - make_interval(days => least((mx->>'age')::int, 30)))) / 86400;
  g := extract(epoch from now() - coalesce((mx->>'last_gave')::timestamptz, now() - interval '30 days')) / 86400;
  itf := greatest(0, least(4, floor(d / 2)::int) - case when g < 1 then 2 when g < 3 then 1 else 0 end);

  select coalesce(array_agg(id order by sort), '{}') into have from public.alma_catalog
    where kind = 'role' and coalesce((mx->>metric)::numeric, 0) >= need;
  select coalesce(array_agg(id order by sort), '{}') into lg from public.alma_catalog
    where kind = 'logro' and coalesce((mx->>metric)::numeric, 0) >= need;

  select * into st from public.alma_state where user_id = u for update;
  if found then
    have := array(select distinct x from unnest(st.roles || have) x);
    lg := array(select distinct x from unnest(st.logros || lg) x);
  end if;

  select id into auto from public.alma_catalog where kind = 'role' and id = any(have)
    order by case rarity when 'secret' then 5 when 'mythic' then 4 when 'epic' then 3 when 'rare' then 2 else 1 end desc, sort desc limit 1;
  -- La próxima señal: el rol (no secreto) que tiene más cerca.
  select id into nxt from public.alma_catalog where kind = 'role' and rarity <> 'secret' and not (id = any(have))
    order by coalesce((mx->>metric)::numeric, 0) / need desc, need asc limit 1;

  if st.user_id is null then
    -- Primera vez: todo lo que ya tenía queda visto, salvo su mejor rol (se revela con la ceremonia).
    insert into public.alma_state (user_id, m, stats, up, snap, snap_at, layer, interference, roles, logros, seen, auto_title, next_role, computed_at)
    values (u, mx, s, '{f,f,f,f,f}', s, now(), lay, itf, have, lg, array(select x from unnest(have || lg) x where x is distinct from auto), auto, nxt, now())
    on conflict (user_id) do update set computed_at = now()
    returning * into st;
  else
    -- «subiendo» = creció desde el comienzo de la ventana de ~1 día (al cambiar de ventana, la base es lo guardado).
    if st.snap_at < now() - interval '1 day' then st.snap := st.stats; st.snap_at := now(); end if;
    update public.alma_state set m = mx, stats = s,
      up = array[s[1] > st.snap[1], s[2] > st.snap[2], s[3] > st.snap[3], s[4] > st.snap[4], s[5] > st.snap[5]],
      snap = st.snap, snap_at = st.snap_at,
      layer = lay, interference = itf, roles = have, logros = lg, auto_title = auto, next_role = nxt, computed_at = now()
    where user_id = u returning * into st;
  end if;
  return st;
end $$;
revoke all on function public._alma_metrics(uuid) from public, anon, authenticated;
revoke all on function public._alma_recompute(uuid) from public, anon, authenticated;

-- ── Lo que lee la app ────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.alma_me() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); st public.alma_state;
begin
  if me is null then return null; end if;
  select * into st from public.alma_state where user_id = me;
  if not found or st.computed_at < now() - interval '5 minutes' then st := public._alma_recompute(me); end if;
  return jsonb_build_object(
    'title', coalesce(st.title, st.auto_title), 'chosen', st.title, 'layer', st.layer,
    'freq', to_jsonb(array(select public._alma_pips(x) from unnest(st.stats) with ordinality t(x, i) order by i)),
    'up', to_jsonb(st.up), 'interference', st.interference,
    'roles', to_jsonb(st.roles), 'logros', to_jsonb(st.logros),
    'unseen', to_jsonb(array(select x from unnest(st.roles || st.logros) x where not (x = any(st.seen)))),
    'next', st.next_role);
end $$;

create or replace function public.alma_set_title(p_role text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  update public.alma_state set title = p_role
    where user_id = me and (p_role is null or p_role = '-' or p_role = any(roles));
  return found;
end $$;

create or replace function public.alma_seen(p_ids text[]) returns void
language sql security definer set search_path = public as $$
  update public.alma_state set seen = array(select distinct x from unnest(seen || coalesce(p_ids[1:200], '{}')) x)
  where user_id = auth.uid()
$$;

-- Pestaña Alma del dorso (cualquiera la ve): título, Layer, frecuencias, vitrina de roles y logros.
create or replace function public.alma_public(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.alma_state; t text;
begin
  if p_user is null or public.is_banned(p_user) then return null; end if;
  select * into st from public.alma_state where user_id = p_user;
  if not found or st.computed_at < now() - interval '1 day' then st := public._alma_recompute(p_user); end if;
  t := nullif(coalesce(st.title, st.auto_title), '-');
  return jsonb_build_object(
    'title', t, 'layer', st.layer,
    'freq', to_jsonb(array(select public._alma_pips(x) from unnest(st.stats) with ordinality q(x, i) order by i)),
    'showcase', to_jsonb(array(
      select c.id from public.alma_catalog c where c.kind = 'role' and c.id = any(st.roles)
      order by (c.id = t) desc, case c.rarity when 'secret' then 5 when 'mythic' then 4 when 'epic' then 3 when 'rare' then 2 else 1 end desc, c.sort desc
      limit 3)),
    'logros', to_jsonb(st.logros), 'roles_n', cardinality(st.roles));
end $$;

-- Título junto al @ (Feed, muros, respuestas): solo lee, hasta 100 cuentas por llamada.
create or replace function public.alma_titles(p_users uuid[]) returns table (user_id uuid, title text)
language sql stable security definer set search_path = public as $$
  select s.user_id, coalesce(s.title, s.auto_title) from public.alma_state s
  where s.user_id = any(p_users[1:100]) and coalesce(s.title, s.auto_title) is not null and coalesce(s.title, s.auto_title) <> '-'
$$;

revoke all on function public.alma_me() from public, anon;
revoke all on function public.alma_set_title(text) from public, anon;
revoke all on function public.alma_seen(text[]) from public, anon;
revoke all on function public.alma_public(uuid) from public;
revoke all on function public.alma_titles(uuid[]) from public;
grant execute on function public.alma_me() to authenticated;
grant execute on function public.alma_set_title(text) to authenticated;
grant execute on function public.alma_seen(text[]) to authenticated;
grant execute on function public.alma_public(uuid) to anon, authenticated;
grant execute on function public.alma_titles(uuid[]) to anon, authenticated;
