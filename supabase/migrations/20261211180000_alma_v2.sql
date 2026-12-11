-- Alma v2 (2026-12-11): el juego. Reemplaza el MVP de 20261211120000_alma.sql (sus tablas eran de prueba, solo admins).
-- Sin historia escrita: cada persona elige una senda, llena su señal del día dando (likes, respuestas, muros, favoritos,
-- note its), junta fragmentos, abre lugares (Layer 01–13), elige títulos en bifurcaciones, saca 1 de 3 cartas por día,
-- equipa poderes y cuida su alma (una máscara que cambia de cara). Catálogo = src/lib/almaGame.ts (= _alma_cfg()).
--
-- Liviano: sin triggers ni cron. Todo se calcula al abrir Alma (alma_me) con conteos del día por índices que ya
-- existen (comments_author, comment_likes_user, note_its_author, favorites_unique). El Feed solo lee (alma_titles).
-- Solo admins hasta: update public.app_flags set enabled = true where key = 'alma_visible_all';
-- Para borrar todo: docs/alma/QUITAR.md.

-- ── Fuera el MVP (tablas de prueba de hoy) ───────────────────────────────────────────────────────────────────
drop function if exists public.alma_me();
drop function if exists public.alma_set_title(text);
drop function if exists public.alma_seen(text[]);
drop function if exists public.alma_public(uuid);
drop function if exists public.alma_titles(uuid[]);
drop function if exists public._alma_recompute(uuid);
drop function if exists public._alma_metrics(uuid);
drop function if exists public._alma_pips(int);
drop table if exists public.alma_catalog;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'alma_state' and column_name = 'auto_title') then
    drop table public.alma_state;
  end if;
end $$;

insert into public.app_flags (key, enabled) values ('alma_visible_all', false) on conflict (key) do nothing;

create or replace function public.ui_flags() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'admin', coalesce(public.is_admin(), false),
    'salas', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'salas_visible_all'), false),
    'widgets', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'widgets_visible_all'), false),
    'alma', coalesce(public.is_admin(), false) or coalesce((select enabled from public.app_flags where key = 'alma_visible_all'), false)
  )
$$;

create table if not exists public.alma_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  senda text check (senda in ('void', 'bond', 'hype', 'charm', 'craft')),
  started_at timestamptz not null default now(),
  layer smallint not null default 1,
  frags smallint not null default 0,
  credited date,                                   -- último día de juego que ya dio su fragmento
  checked date,                                    -- último día ya cerrado (no se vuelve a contar)
  titles text[] not null default '{}',
  title text,                                      -- elegido ('-' = sin título); null = el último ganado
  pending text[],                                  -- 2 títulos para elegir (Layer 6 y 11)
  powers text[] not null default '{}',
  equipped text[] not null default '{}',
  vitrina text[] not null default '{}',
  seen text[] not null default '{}',
  card_day date,
  hand text[],
  pick text,
  rerolled boolean not null default false,
  hint text,
  nights date[] not null default '{}',
  last_open timestamptz not null default now()
);
alter table public.alma_state enable row level security;
revoke all on public.alma_state from anon, authenticated;

-- ── Catálogo (copia exacta de ALMA_CFG en src/lib/almaGame.ts) ───────────────────────────────────────────────
create or replace function public._alma_cfg() returns jsonb language sql immutable as $cfg$
  select '{"need":[2,3,3,4,4,5,5,5,6,6,6,7],"trees":{"void":{"1":["lurker"],"3":["night-owl"],"6":["wifi-phantom","static-saint"],"9":["ghost-powerlines"],"11":["nobody-knows","airplane-mode-heart"],"13":["last-online"]},"bond":{"1":["mochi-heart"],"3":["bunny-byte"],"6":["heaven-sent","strawberry-milk"],"9":["cable-angel"],"11":["digital-saint","feather-light"],"13":["halo-chair"]},"hype":{"1":["party-starter"],"3":["hot-take"],"6":["fan-favorite","chaos-gremlin"],"9":["hype-machine"],"11":["agent-of-chaos","center-stage"],"13":["it-girl"]},"charm":{"1":["soft-glow"],"3":["bear-monitor"],"6":["pastel-menace","black-lace"],"9":["moon-poles"],"11":["glitter-gremlin","velvet-ruin"],"13":["fallen-halo"]},"craft":{"1":["sketchbook-ghost"],"3":["doodle-demon"],"6":["loose-line","color-thief"],"9":["ink-witch"],"11":["hand-screen","diary-leaker"],"13":["museum-ghost"]}},"powerAt":[1,2,4,5,7,8,10,12],"powers":{"void":["glitch-mask","circuit-omamori","cracked-mirror","static-hourglass","crt-lantern","shrine-rope-pole","static-tape","tied-floppy"],"bond":["red-string-cursor","usb-ribbon","heart-glasses","static-hourglass","dish-flower","circuit-omamori","static-lantern","shrine-rope-pole"],"hype":["static-lantern","flip-phone","cable-gate","static-hourglass","talisman-crt","glitch-mask","crt-lantern","tied-floppy"],"charm":["crt-lantern","heart-glasses","red-string-cursor","static-hourglass","talisman-crt","dish-flower","cracked-mirror","tied-floppy"],"craft":["static-tape","hair-plug","dish-flower","static-hourglass","talisman-crt","cable-gate","static-lantern","tied-floppy"]},"slots":{"base":2,"at":[5,10],"pro":1},"cards":{"hora-azul":10,"corazon":10,"nota":10,"brillo":10,"calma":10,"atajo":7,"senal-fuerte":7,"pista":7,"eco":7,"hallazgo":4,"doble":4,"aurora":4},"allPowers":["static-lantern","red-string-cursor","glitch-mask","cracked-mirror","talisman-crt","crt-lantern","static-tape","usb-ribbon","heart-glasses","dish-flower","cable-gate","flip-phone","hair-plug","static-hourglass","circuit-omamori","shrine-rope-pole","tied-floppy"],"secrets":["unknown-signal","error-404","last-train","insomnia","glitch-angel","afterglow"]}'::jsonb
$cfg$;

-- El día de juego va de 6:00 a 6:00 (hora de Buenos Aires).
create or replace function public._alma_day(t timestamptz) returns date language sql stable as $$
  select ((t at time zone 'America/Argentina/Buenos_Aires') - interval '6 hours')::date
$$;
create or replace function public._alma_from(d date) returns timestamptz language sql stable as $$
  select (d + time '06:00') at time zone 'America/Argentina/Buenos_Aires'
$$;

-- Cuánto llenó su señal ese día (dar a otros). El tope (need) lo pone _alma_need.
create or replace function public._alma_bat(u uuid, d date, pk text, eq text[]) returns int
language sql stable security definer set search_path = public as $$
  with w as (select public._alma_from(d) a, public._alma_from(d + 1) b),
  c as (
    select
      (select count(*) from public.comment_likes l, w where l.user_id = u and l.created_at >= w.a and l.created_at < w.b) as likes,
      (select count(*) from public.comments x, w where x.author_user_id = u and x.created_at >= w.a and x.created_at < w.b and x.parent_id is not null) as replies,
      (select count(*) from public.comments x, w where x.author_user_id = u and x.created_at >= w.a and x.created_at < w.b and x.parent_id is null and x.profile_user_id <> u) as wall,
      (select count(*) from public.comments x, w where x.author_user_id = u and x.created_at >= w.a and x.created_at < w.b and x.parent_id is null and x.profile_user_id = u) as posts,
      (select count(*) from public.favorites f, w where f.user_id = u and f.created_at >= w.a and f.created_at < w.b) as favs,
      (select count(*) from public.note_its n, w where n.author_user_id = u and n.owner_user_id <> u and n.created_at >= w.a and n.created_at < w.b) as notes
  )
  select (
    likes * (case when pk = 'corazon' then 2 else 1 end) * (case when 'flip-phone' = any(eq) and extract(isodow from d) in (6, 7) then 2 else 1 end)
    + replies * (2 * (case when pk = 'hora-azul' then 2 else 1 end) + (case when 'usb-ribbon' = any(eq) then 1 else 0 end))
    + wall * (2 + (case when 'cable-gate' = any(eq) then 1 else 0 end))
    + least(posts, case when 'hair-plug' = any(eq) then 4 else 2 end)
    + favs * (2 * (case when pk = 'senal-fuerte' then 3 else 1 end) + (case when 'heart-glasses' = any(eq) then 1 else 0 end))
    + notes * (2 * (case when pk = 'nota' then 2 else 1 end) + (case when 'dish-flower' = any(eq) then 1 else 0 end))
  )::int from c
$$;

create or replace function public._alma_need(pk text, eq text[]) returns int language sql immutable as $$
  select case when pk = 'atajo' then 6 when 'static-hourglass' = any(eq) then 8 else 10 end
$$;

create or replace function public._alma_slots(lay int, u uuid) returns int language sql stable security definer set search_path = public as $$
  select (c->'slots'->>'base')::int
    + (select count(*)::int from jsonb_array_elements_text(c->'slots'->'at') x where x::int <= lay)
    + case when public.pro_tier(u) is not null then (c->'slots'->>'pro')::int else 0 end
  from (select public._alma_cfg() c) k
$$;

create or replace function public._alma_draw() returns text[] language sql volatile as $$
  select array_agg(k) from (
    select k from jsonb_each_text(public._alma_cfg()->'cards') e(k, w) order by power(random(), 1.0 / w::numeric) desc limit 3
  ) x
$$;

-- Qué senda le recomienda Eco (lo que hizo en los últimos 60 días). Se usa una sola vez, al empezar.
create or replace function public._alma_recommend(u uuid) returns text
language sql stable security definer set search_path = public as $$
  with p as (
    select (created_at at time zone 'America/Argentina/Buenos_Aires') lt, parent_id, profile_user_id, style is not null st, attach is not null im
    from public.comments where author_user_id = u and created_at > now() - interval '60 days' order by created_at desc limit 2000
  ), s as (
    select
      3 * count(*) filter (where extract(hour from lt) < 5)
        + (select count(*) from (select 1 from public.comment_likes where user_id = u and created_at > now() - interval '60 days' limit 4000) q) / 8 as void,
      count(*) filter (where parent_id is not null) + 2 * count(*) filter (where parent_id is null and profile_user_id <> u)
        + (select count(*) from public.favorites where user_id = u) as bond,
      (select count(*) from (select 1 from public.comment_likes l join public.comments c on c.id = l.comment_id
         where c.author_user_id = u and c.created_at > now() - interval '60 days' and l.user_id <> u limit 4000) q) / 4 as hype,
      2 * (select count(*) from public.favorites where target_user_id = u and created_at > now() - interval '60 days')
        + 2 * (select count(*) from public.note_its where owner_user_id = u and created_at > now() - interval '60 days') as charm,
      3 * count(*) filter (where st) + 2 * count(*) filter (where im) + count(*) filter (where parent_id is null and profile_user_id = u) as craft
    from p
  )
  select k from s, lateral (values ('bond', s.bond, 1), ('void', s.void, 2), ('hype', s.hype, 3), ('charm', s.charm, 4), ('craft', s.craft, 5)) v(k, n, o)
  order by n desc, o limit 1
$$;

-- ── El corazón: suma fragmentos, sube de lugar, da títulos y poderes, reparte cartas, busca secretos ─────────
create or replace function public._alma_tick(u uuid) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  st public.alma_state; cfg jsonb := public._alma_cfg();
  today date := public._alma_day(now()); d date; pk text; nd int;
  lt timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  opts text[]; pw text; i int; ws text[] := '{}'; ats int[];
begin
  select * into st from public.alma_state where user_id = u for update;
  if not found or st.senda is null then return st; end if;

  -- 1) Días con la señal llena → fragmentos (desde que empezó; como mucho los últimos 3 días).
  d := greatest(coalesce(st.checked, today - 1) + 1, coalesce(st.credited, today - 4) + 1, today - 3, public._alma_day(st.started_at));
  while d <= today loop
    pk := case when st.card_day = d then st.pick end;
    nd := public._alma_need(pk, st.equipped);
    if public._alma_bat(u, d, pk, st.equipped) >= nd then
      st.frags := st.frags + case when pk = 'doble' then 2 else 1 end;
      st.credited := d;
    end if;
    d := d + 1;
  end loop;
  st.checked := today - 1;
  -- Hoy ya dio su fragmento: no se vuelve a contar hasta mañana.
  if st.credited = today then st.checked := today; end if;

  -- 2) Subir de lugar (se frena si hay una bifurcación sin elegir).
  ats := array(select x::int from jsonb_array_elements_text(cfg->'powerAt') x);
  while st.layer < 13 and st.pending is null and st.frags >= (cfg->'need'->>(st.layer - 1))::int loop
    st.frags := st.frags - (cfg->'need'->>(st.layer - 1))::int;
    st.layer := st.layer + 1;
    opts := array(select jsonb_array_elements_text(cfg->'trees'->st.senda->(st.layer::text)));
    if cardinality(opts) = 1 then st.titles := st.titles || opts;
    elsif cardinality(opts) = 2 then st.pending := opts; end if;
    i := array_position(ats, st.layer::int);
    if i is not null then
      pw := cfg->'powers'->st.senda->>(i - 1);
      if pw is null or pw = any(st.powers) then
        pw := (select x from jsonb_array_elements_text(cfg->'allPowers') x where not (x = any(st.powers)) order by random() limit 1);
      end if;
      if pw is not null then
        st.powers := st.powers || pw;
        if cardinality(st.equipped) < public._alma_slots(st.layer, u) then st.equipped := st.equipped || pw; end if;
      end if;
    end if;
  end loop;

  -- 3) Las cartas del día.
  if st.card_day is distinct from today then
    st.card_day := today; st.pick := null; st.rerolled := false; st.hand := public._alma_draw();
  end if;

  -- 4) Secretos.
  if not ('unknown-signal' = any(st.titles)) and exists (select 1 from public.comments where author_user_id = u and created_at >= st.started_at
      and to_char(created_at at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') = '03:33') then ws := ws || 'unknown-signal'::text; end if;
  if not ('last-train' = any(st.titles)) and exists (select 1 from public.comments where author_user_id = u and created_at >= st.started_at
      and to_char(created_at at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') = '23:59') then ws := ws || 'last-train'::text; end if;
  if not ('glitch-angel' = any(st.titles)) and exists (select 1 from public.comments c where c.author_user_id = u and c.created_at >= st.started_at
      and c.parent_id is null and (select count(*) from public.comment_likes l where l.comment_id = c.id) >= 30) then ws := ws || 'glitch-angel'::text; end if;
  if not ('error-404' = any(st.titles)) and to_char(lt, 'HH24:MI') = '04:04' then ws := ws || 'error-404'::text; end if;
  if extract(hour from lt) = 3 and not (lt::date = any(st.nights)) then st.nights := (st.nights || lt::date)[1:10]; end if;
  if not ('insomnia' = any(st.titles)) and cardinality(st.nights) >= 3 then ws := ws || 'insomnia'::text; end if;
  if not ('afterglow' = any(st.titles)) and st.layer >= 13 then ws := ws || 'afterglow'::text; end if;
  if cardinality(ws) > 0 then
    st.titles := st.titles || ws;
    if st.hint = any(ws) then st.hint := null; end if;
    if not ('cursed-tape' = any(st.powers))
       and (select count(*) from unnest(st.titles) t where t = any(array(select jsonb_array_elements_text(cfg->'secrets')))) >= 3 then
      st.powers := st.powers || 'cursed-tape'::text;
    end if;
  end if;

  update public.alma_state set frags = st.frags, credited = st.credited, checked = st.checked, layer = st.layer, titles = st.titles,
    pending = st.pending, powers = st.powers, equipped = st.equipped, card_day = st.card_day, hand = st.hand, pick = st.pick,
    rerolled = st.rerolled, hint = st.hint, nights = st.nights, last_open = now()
  where user_id = u;
  return st;
end $$;

-- Cómo está tu alma (la cara de la máscara). Nunca se pierde nada: solo cambia la cara.
create or replace function public._alma_mood(u uuid, st public.alma_state, prev_open timestamptz, full_today boolean, half_today boolean) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  lt timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  pad int := case when 'circuit-omamori' = any(st.equipped) then 2 else 0 end;
  gave timestamptz; got timestamptz; dg numeric; dr numeric;
begin
  if exists (select 1 from unnest(st.titles || st.powers || ('L' || st.layer)) x where not (x = any(st.seen))) or st.pending is not null then return 'surprised'; end if;
  if extract(hour from lt) = 3 then return 'secret'; end if;
  if full_today then return 'happy'; end if;
  if st.card_day = public._alma_day(now()) and st.pick = 'calma' then return case when half_today then 'determined' else 'calm' end; end if;
  if prev_open < now() - interval '14 days' and not ('shrine-rope-pole' = any(st.equipped)) then return 'fading'; end if;
  gave := greatest(
    (select created_at from public.comment_likes where user_id = u order by created_at desc limit 1),
    (select created_at from public.comments where author_user_id = u and (parent_id is not null or profile_user_id <> u) order by created_at desc limit 1),
    (select max(created_at) from public.favorites where user_id = u),
    (select created_at from public.note_its where author_user_id = u order by created_at desc limit 1));
  got := greatest(
    (select created_at from public.favorites where target_user_id = u order by created_at desc limit 1),
    (select created_at from public.comments where profile_user_id = u and author_user_id <> u order by created_at desc limit 1),
    (select max(l.created_at) from public.comment_likes l join public.comments c on c.id = l.comment_id
       where c.author_user_id = u and c.created_at > now() - interval '30 days' and l.user_id <> u));
  dg := extract(epoch from now() - coalesce(gave, now() - interval '30 days')) / 86400;
  dr := extract(epoch from now() - coalesce(got, now() - interval '30 days')) / 86400;
  if dg >= 7 + pad then return 'glitch'; end if;
  if dr >= 4 + pad then return 'sad'; end if;
  if dg >= 2 + pad then return 'worried'; end if;
  if half_today then return 'determined'; end if;
  return 'calm';
end $$;

-- ── Lo que lee y hace la app ─────────────────────────────────────────────────────────────────────────────────
create or replace function public.alma_me() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); st public.alma_state; prev timestamptz; today date := public._alma_day(now());
  pk text; bat int; nd int; pro boolean; vmax int; cfg jsonb := public._alma_cfg();
begin
  if me is null then return null; end if;
  select last_open into prev from public.alma_state where user_id = me;
  st := public._alma_tick(me);
  if st.user_id is null or st.senda is null then
    return jsonb_build_object('started', false, 'recommend', public._alma_recommend(me));
  end if;
  pk := case when st.card_day = today then st.pick end;
  nd := public._alma_need(pk, st.equipped);
  bat := least(public._alma_bat(me, today, pk, st.equipped), nd);
  if st.credited = today then bat := nd; end if;
  pro := public.pro_tier(me) is not null;
  vmax := case when pro then 6 else 3 end + case when 'tied-floppy' = any(st.equipped) then 1 else 0 end;
  return jsonb_build_object(
    'started', true, 'senda', st.senda, 'layer', st.layer, 'frags', st.frags,
    'fragNeed', case when st.layer < 13 then (cfg->'need'->>(st.layer - 1))::int end,
    'bat', bat, 'batNeed', nd,
    'title', case when st.title = '-' then null else coalesce(st.title, st.titles[cardinality(st.titles)]) end, 'chosen', st.title,
    'titles', to_jsonb(st.titles), 'pending', to_jsonb(st.pending), 'powers', to_jsonb(st.powers), 'equipped', to_jsonb(st.equipped),
    'slots', public._alma_slots(st.layer, me), 'vitrina', to_jsonb(st.vitrina), 'vitMax', vmax,
    'hand', to_jsonb(st.hand), 'pick', pk,
    'canReroll', pro and not st.rerolled and pk is not null and pk not in ('pista', 'eco', 'hallazgo'),
    'pro', pro, 'hint', st.hint,
    'mood', public._alma_mood(me, st, coalesce(prev, now()), bat >= nd, bat * 2 >= nd),
    'unseen', to_jsonb(array(select x from unnest(st.titles || st.powers || ('L' || st.layer)) x where not (x = any(st.seen)))),
    'day', today);
end $$;

create or replace function public.alma_start(p_senda text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cfg jsonb := public._alma_cfg(); t text[]; pw text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if p_senda not in ('void', 'bond', 'hype', 'charm', 'craft') then raise exception 'bad_senda'; end if;
  t := array(select jsonb_array_elements_text(cfg->'trees'->p_senda->'1'));
  pw := cfg->'powers'->p_senda->>0;
  insert into public.alma_state (user_id, senda, started_at, titles, powers, equipped, checked, seen)
  values (me, p_senda, now(), t, array[pw], array[pw], public._alma_day(now()) - 1, '{}')
  on conflict (user_id) do update set senda = excluded.senda, started_at = now(), titles = excluded.titles, powers = excluded.powers,
    equipped = excluded.equipped, checked = excluded.checked, layer = 1, frags = 0, credited = null, pending = null, title = null, seen = '{}'
  where public.alma_state.senda is null;
  return public.alma_me();
end $$;

create or replace function public.alma_choose(p_title text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  update public.alma_state set titles = titles || p_title, pending = null, title = p_title
  where user_id = me and p_title = any(pending);
  if not found then raise exception 'bad_choice'; end if;
  return public.alma_me();
end $$;

create or replace function public.alma_set_title(p_title text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  update public.alma_state set title = p_title where user_id = me and (p_title is null or p_title = '-' or p_title = any(titles));
  return found;
end $$;

create or replace function public.alma_equip(p_ids text[]) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ids text[] := array(select distinct x from unnest(coalesce(p_ids, '{}')) x);
begin
  if me is null then raise exception 'not_signed_in'; end if;
  update public.alma_state set equipped = ids
  where user_id = me and ids <@ powers and cardinality(ids) <= public._alma_slots(layer, me);
  return found;
end $$;

create or replace function public.alma_vitrina(p_ids text[]) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ids text[] := array(select distinct x from unnest(coalesce(p_ids, '{}')) x);
begin
  if me is null then raise exception 'not_signed_in'; end if;
  update public.alma_state set vitrina = ids
  where user_id = me and ids <@ (titles || powers)
    and cardinality(ids) <= case when public.pro_tier(me) is not null then 6 else 3 end + case when 'tied-floppy' = any(equipped) then 1 else 0 end;
  return found;
end $$;

create or replace function public.alma_pick(p_card text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); st public.alma_state; pw text; sc text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into st from public.alma_state where user_id = me for update;
  if not found or st.card_day is distinct from public._alma_day(now()) or st.pick is not null or not (p_card = any(st.hand)) then raise exception 'bad_card'; end if;
  if p_card = 'eco' then st.frags := st.frags + 1; end if;
  if p_card = 'hallazgo' then
    pw := (select x from jsonb_array_elements_text(public._alma_cfg()->'allPowers') x where not (x = any(st.powers)) order by random() limit 1);
    if pw is not null then
      st.powers := st.powers || pw;
      if cardinality(st.equipped) < public._alma_slots(st.layer, me) then st.equipped := st.equipped || pw; end if;
    else st.frags := st.frags + 1; end if;
  end if;
  if p_card = 'pista' then
    sc := (select x from jsonb_array_elements_text(public._alma_cfg()->'secrets') x where not (x = any(st.titles)) order by random() limit 1);
    st.hint := sc;
  end if;
  update public.alma_state set pick = p_card, frags = st.frags, powers = st.powers, equipped = st.equipped, hint = st.hint where user_id = me;
  return public.alma_me();
end $$;

create or replace function public.alma_reroll() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.pro_tier(me) is null then raise exception 'pro_required'; end if;
  update public.alma_state set hand = public._alma_draw(), pick = null, rerolled = true
  where user_id = me and card_day = public._alma_day(now()) and not rerolled and pick is not null and pick not in ('pista', 'eco', 'hallazgo');
  if not found then raise exception 'cannot_reroll'; end if;
  return public.alma_me();
end $$;

create or replace function public.alma_seen(p_ids text[]) returns void
language sql security definer set search_path = public as $$
  update public.alma_state set seen = array(select distinct x from unnest(seen || coalesce(p_ids[1:100], '{}')) x)
  where user_id = auth.uid()
$$;

-- Lo que el título junto al @ lleva puesto: efectos de los poderes equipados y de la carta de hoy.
create or replace function public._alma_fx(st public.alma_state) returns text[] language sql stable as $$
  select array(select distinct f from (
    select case p when 'static-lantern' then 'glow' when 'red-string-cursor' then 'red' when 'glitch-mask' then 'ghost' when 'cracked-mirror' then 'night'
      when 'talisman-crt' then 'gold' when 'crt-lantern' then 'cyan' when 'static-tape' then 'scan' when 'cursed-tape' then 'static' end f
    from unnest(st.equipped) p
    union all select 'glow' where st.card_day = public._alma_day(now()) and st.pick in ('brillo', 'aurora')
    union all select 'gold' where st.card_day = public._alma_day(now()) and st.pick = 'aurora'
  ) x where f is not null)
$$;

-- Pestaña Alma del dorso (cualquiera la ve). Solo lee: no recalcula nada.
create or replace function public.alma_public(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare st public.alma_state;
begin
  if p_user is null or public.is_banned(p_user) then return null; end if;
  select * into st from public.alma_state where user_id = p_user;
  if not found or st.senda is null then return null; end if;
  return jsonb_build_object('senda', st.senda, 'layer', st.layer,
    'title', case when st.title = '-' then null else coalesce(st.title, st.titles[cardinality(st.titles)]) end,
    'equipped', to_jsonb(st.equipped), 'vitrina', to_jsonb(st.vitrina), 'titles_n', cardinality(st.titles),
    'powers_n', cardinality(st.powers), 'fx', to_jsonb(public._alma_fx(st)));
end $$;

-- Título junto al @ (Feed, muros, respuestas): solo lee, hasta 100 cuentas por llamada.
create or replace function public.alma_titles(p_users uuid[]) returns table (user_id uuid, title text, powers text[], fx text[])
language sql stable security definer set search_path = public as $$
  select s.user_id, case when s.title = '-' then null else coalesce(s.title, s.titles[cardinality(s.titles)]) end, s.equipped[1:3], public._alma_fx(s)
  from public.alma_state s
  where s.user_id = any(p_users[1:100]) and s.senda is not null and s.title is distinct from '-'
$$;

revoke all on function public._alma_cfg() from public, anon, authenticated;
revoke all on function public._alma_bat(uuid, date, text, text[]) from public, anon, authenticated;
revoke all on function public._alma_slots(int, uuid) from public, anon, authenticated;
revoke all on function public._alma_draw() from public, anon, authenticated;
revoke all on function public._alma_recommend(uuid) from public, anon, authenticated;
revoke all on function public._alma_tick(uuid) from public, anon, authenticated;
revoke all on function public._alma_mood(uuid, public.alma_state, timestamptz, boolean, boolean) from public, anon, authenticated;
revoke all on function public.alma_me() from public, anon;
revoke all on function public.alma_start(text) from public, anon;
revoke all on function public.alma_choose(text) from public, anon;
revoke all on function public.alma_set_title(text) from public, anon;
revoke all on function public.alma_equip(text[]) from public, anon;
revoke all on function public.alma_vitrina(text[]) from public, anon;
revoke all on function public.alma_pick(text) from public, anon;
revoke all on function public.alma_reroll() from public, anon;
revoke all on function public.alma_seen(text[]) from public, anon;
grant execute on function public.alma_me() to authenticated;
grant execute on function public.alma_start(text) to authenticated;
grant execute on function public.alma_choose(text) to authenticated;
grant execute on function public.alma_set_title(text) to authenticated;
grant execute on function public.alma_equip(text[]) to authenticated;
grant execute on function public.alma_vitrina(text[]) to authenticated;
grant execute on function public.alma_pick(text) to authenticated;
grant execute on function public.alma_reroll() to authenticated;
grant execute on function public.alma_seen(text[]) to authenticated;
grant execute on function public.alma_public(uuid) to anon, authenticated;
grant execute on function public.alma_titles(uuid[]) to anon, authenticated;
