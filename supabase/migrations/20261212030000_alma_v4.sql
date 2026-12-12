-- Alma v4 (2026-12-12): tu huella en myLand. Se va el juego (layers, cartas, poderes, fragmentos, intro).
--  - 7 stats de 0 a 100 con los últimos 30 días: blogger, replier, friendly, explorer, reach, resonance, buzz.
--    Escala suave (logaritmo): 1 ya se nota, el tope está en `_alma4_caps()`.
--  - Títulos = logros: reglas fijas (texto en src/lib/almaGame.ts › TITLES). Una vez ganado, queda.
--  - Pines: hasta 3 títulos en el dorso (6 con Pro).
--  - Sin cron ni triggers: todo se calcula al leer, como mucho 1 vez por hora por cuenta (`stats_at`).
--    `alma_public` recalcula la de otra persona solo si alguien la mira y tiene más de 1 hora.
--  - Historial: al recalcular en un mes nuevo, la última huella del mes anterior queda en `history` (máx. 12).

alter table public.alma_state add column if not exists counts jsonb not null default '{}';
alter table public.alma_state add column if not exists progress jsonb not null default '{}';
alter table public.alma_state add column if not exists history jsonb not null default '[]';
alter table public.alma_state add column if not exists pins text[] not null default '{}';
alter table public.alma_state add column if not exists v4 boolean not null default false;

-- Lo viejo: el título, los vistos y los pines vuelven a empezar con las reglas nuevas (solo había cuentas de admins).
update public.alma_state set titles = '{}', title = null, seen = '{}', pins = '{}', stats = null, stats_at = null, v4 = true where not v4;

drop trigger if exists alma_state_stats_stale on public.alma_state;
drop function if exists public._alma_stats_stale();
drop function if exists public.alma_choose(text);
drop function if exists public.alma_equip(text[]);
drop function if exists public.alma_pick(text);
drop function if exists public.alma_reroll();
drop function if exists public.alma_start(text);
drop function if exists public.alma_vitrina(text[]);
drop function if exists public._alma_tick(uuid);
drop function if exists public._alma_mood(public.alma_state, timestamptz, integer, integer);
drop function if exists public._alma_stats(uuid, date, text, text[]);
drop function if exists public._alma_care_n(jsonb);
drop function if exists public._alma_care_need(text, text[]);
drop function if exists public._alma_low(jsonb);
drop function if exists public._alma_top(jsonb);
drop function if exists public._alma_recommend(uuid);
drop function if exists public._alma_slots(integer, uuid);
drop function if exists public._alma_draw();
drop function if exists public._alma_fx(public.alma_state);
drop function if exists public._alma_cfg();
drop function if exists public.alma_titles(uuid[]);
drop function if exists public.alma_seen(text[]);

-- Hora de Buenos Aires.
create or replace function public._alma_local(t timestamptz) returns timestamp language sql immutable as $$
  select t at time zone 'America/Argentina/Buenos_Aires'
$$;

create or replace function public._alma4_caps() returns jsonb language sql immutable as $$
  select '{"blogger":60,"replier":150,"friendly":400,"explorer":60,"reach":1000,"resonance":500,"buzz":150}'::jsonb
$$;

create or replace function public._alma4_pro(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pro_members where user_id = u and (until is null or until > now()))
$$;

-- Recalcula stats, números, progreso y títulos de una cuenta (si pasó 1 hora, o `force`). Devuelve la fila.
create or replace function public._alma4_tick(u uuid, force boolean default false) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  st public.alma_state;
  a timestamptz := now() - interval '30 days';
  c jsonb; p jsonb; s jsonb; caps jsonb := public._alma4_caps();
  n_posts int; n_rep int; n_lg int; n_fg int; n_people int; n_vis int; n_lr int; n_rr int; n_buzz int; n_fr int;
  got text[];
begin
  select * into st from public.alma_state where user_id = u for update;
  if not found then
    insert into public.alma_state (user_id, v4) values (u, true) on conflict (user_id) do nothing;
    select * into st from public.alma_state where user_id = u for update;
  end if;
  if not force and st.stats_at is not null and st.stats_at > now() - interval '1 hour' then return st; end if;

  -- Lo que escribes (posts en tu muro, respuestas y muros ajenos) en 30 días.
  select count(*) filter (where parent_id is null and profile_user_id = u),
         count(*) filter (where parent_id is not null or profile_user_id <> u)
    into n_posts, n_rep from public.comments where author_user_id = u and created_at >= a;
  select count(*) into n_lg from public.comment_likes where user_id = u and created_at >= a;
  select count(*) into n_fg from public.favorites where user_id = u and created_at >= a;
  select count(*) into n_people from (
    select c.author_user_id x from public.comment_likes l join public.comments c on c.id = l.comment_id where l.user_id = u and l.created_at >= a
    union select profile_user_id from public.comments where author_user_id = u and created_at >= a
    union select pc.author_user_id from public.comments r join public.comments pc on pc.id = r.parent_id where r.author_user_id = u and r.created_at >= a
    union select target_user_id from public.favorites where user_id = u and created_at >= a
  ) z where x is distinct from u;
  -- Lo que generas.
  select count(*) into n_vis from (select 1 from public.profile_views where profile_user_id = u and viewer_user_id is distinct from u and viewed_at >= a limit 5000) v;
  select count(*) into n_lr from public.comment_likes l join public.comments c on c.id = l.comment_id
    where c.author_user_id = u and c.created_at >= a - interval '60 days' and l.created_at >= a and l.user_id <> u;
  select count(*) into n_rr from public.reposts where owner_id = u and user_id <> u and created_at >= a;
  select count(*) into n_buzz from public.comments where profile_user_id = u and author_user_id <> u and created_at >= a;
  select count(*) into n_fr from public.favorites where target_user_id = u and user_id <> u and created_at >= a;

  c := jsonb_build_object('blogger', n_posts, 'replier', n_rep, 'friendly', n_lg + n_fg, 'explorer', n_people,
                          'reach', n_vis, 'resonance', n_lr + n_rr, 'buzz', n_buzz);
  select jsonb_object_agg(k, least(100, round(100 * ln(1 + (c ->> k)::numeric) / ln(1 + (caps ->> k)::numeric)))::int)
    into s from jsonb_object_keys(c) k;

  -- Progreso de los títulos (lo que se ve en la barra). Los de 30 días se miden con la misma ventana.
  p := jsonb_build_object(
    'feather-light', (select count(*) from (select 1 from public.comments where author_user_id = u and parent_id is null limit 1) x),
    'bunny-byte', (select count(distinct coalesce(pc.author_user_id, r.profile_user_id)) from public.comments r left join public.comments pc on pc.id = r.parent_id
                   where r.author_user_id = u and r.created_at >= a and (r.parent_id is not null or r.profile_user_id <> u) and coalesce(pc.author_user_id, r.profile_user_id) <> u),
    'mochi-heart', (select count(*) from public.favorites where user_id = u),
    'soft-glow', n_lr,
    'halo-chair', (select count(*) from public.note_its where author_user_id = u and owner_user_id <> u),
    'heaven-sent', (select count(distinct profile_user_id) from public.comments where author_user_id = u and profile_user_id <> u and parent_id is null and created_at >= a),
    'ink-witch', n_posts,
    'diary-leaker', (select count(*) from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a and length(body) > 400),
    'hand-screen', (select coalesce(max(n), 0) from (select count(*) n from (
                      select d, d - (row_number() over (order by d))::int g from (
                        select distinct public._alma_local(created_at)::date d from public.comments
                        where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a) dd) x group by g) y),
    'sketchbook-ghost', (select count(*) from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a and attach is not null),
    'pastel-menace', (select count(*) from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a and style is not null),
    'chaos-gremlin', (select coalesce(max(n), 0) from (select count(*) n from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a
                      group by public._alma_local(created_at)::date) x),
    'nobody-knows', case when n_vis < 10 then n_posts else 0 end,
    'cable-angel', n_rep,
    'doodle-demon', (select count(*) from public.note_its where author_user_id = u and owner_user_id <> u),
    'loose-line', (select coalesce(max(n), 0) from (select count(*) n from public.comments where author_user_id = u and (parent_id is not null or profile_user_id <> u) and created_at >= a
                   group by public._alma_local(created_at)::date) x),
    'static-saint', n_lg,
    'lurker', case when n_posts < 3 then n_lg else 0 end,
    'airplane-mode-heart', case when n_posts = 0 and n_rep = 0 then n_lg else 0 end,
    'color-thief', (select count(*) from public.reposts where user_id = u and created_at >= a),
    'agent-of-chaos', (select coalesce(max(n), 0) from (select count(*) n from public.reposts where user_id = u and created_at >= a group by public._alma_local(created_at)::date) x),
    'strawberry-milk', (select count(distinct c.author_user_id) from public.comment_likes l join public.comments c on c.id = l.comment_id
                        where l.user_id = u and l.created_at >= a and c.author_user_id <> u),
    'museum-ghost', (select count(distinct profile_user_id) from public.profile_views where viewer_user_id = u and profile_user_id <> u and viewed_at >= a),
    'digital-saint', n_people,
    'last-online', (select count(distinct d) from (
                      select public._alma_local(created_at)::date d from public.comments where author_user_id = u and created_at >= a
                      union select public._alma_local(created_at)::date from public.comment_likes where user_id = u and created_at >= a
                      union select public._alma_local(viewed_at)::date from public.profile_views where viewer_user_id = u and viewed_at >= a) x),
    'center-stage', n_vis,
    'it-girl', case when n_fr >= 30 then n_vis else least(n_vis, 999) end,
    'fan-favorite', (select count(*) from public.favorites where target_user_id = u and user_id <> u),
    'bear-monitor', (select count(*) from public.note_its where owner_user_id = u and author_user_id <> u),
    'hype-machine', n_lr,
    'hot-take', (select coalesce(max(n), 0) from (select count(*) n from public.reposts where owner_id = u and kind = 'post' and user_id <> u group by post_id) x),
    'glitch-angel', (select coalesce(max(n), 0) from (select count(*) n from public.comments c join public.comment_likes l on l.comment_id = c.id
                     where c.author_user_id = u and c.parent_id is null and c.created_at >= now() - interval '120 days' and l.user_id <> u group by c.id) x),
    'fallen-halo', (select count(distinct l.user_id) from public.comment_likes l join public.comments c on c.id = l.comment_id
                    where c.author_user_id = u and c.created_at >= a - interval '60 days' and l.created_at >= a and l.user_id <> u),
    'party-starter', (select coalesce(max(n), 0) from (select count(*) n from public.comments c join public.comments r on r.parent_id = c.id
                      where c.author_user_id = u and c.parent_id is null and c.created_at >= now() - interval '120 days' and r.author_user_id <> u group by c.id) x),
    'black-lace', (select count(*) from public.comments where profile_user_id = u and author_user_id <> u and parent_id is null and created_at >= a),
    'velvet-ruin', n_buzz,
    'glitter-gremlin', (select count(distinct author_user_id) from public.comments where profile_user_id = u and author_user_id <> u and created_at >= a),
    'night-owl', (select count(distinct d) from (
                    select public._alma_local(created_at)::date d, extract(hour from public._alma_local(created_at)) h from public.comments where author_user_id = u and created_at >= a
                    union all select public._alma_local(created_at)::date, extract(hour from public._alma_local(created_at)) from public.comment_likes where user_id = u and created_at >= a) x where h < 5),
    'insomnia', (select count(distinct public._alma_local(created_at)::date) from public.comments where author_user_id = u and extract(hour from public._alma_local(created_at)) = 3)
  );
  -- Los de un momento: 1 = lo hiciste alguna vez.
  p := p || jsonb_build_object(
    'ghost-powerlines', (select count(*) from (select 1 from public.comments where author_user_id = u and extract(hour from public._alma_local(created_at)) = 3 limit 1) x),
    'unknown-signal', (select count(*) from (select 1 from public.comments where author_user_id = u and to_char(public._alma_local(created_at), 'HH24:MI') = '03:33' limit 1) x),
    'error-404', (select count(*) from (select 1 from public.comments where author_user_id = u and to_char(public._alma_local(created_at), 'HH24:MI') = '04:04' limit 1) x),
    'last-train', (select count(*) from (select 1 from public.comments where author_user_id = u and to_char(public._alma_local(created_at), 'HH24:MI') = '23:59' limit 1) x),
    -- Luna llena: edad de la luna entre 13,8 y 15,8 días (luna nueva de referencia: 2000-01-06 18:14 UTC), de noche.
    'moon-poles', (select count(*) from (select 1 from public.comments where author_user_id = u
                     and mod((extract(epoch from created_at) - 947182440)::numeric / 86400, 29.530588853) between 13.8 and 15.8
                     and (extract(hour from public._alma_local(created_at)) >= 20 or extract(hour from public._alma_local(created_at)) < 6) limit 1) x),
    'wifi-phantom', (select count(*) from (select 1 from (
                       select created_at - lag(created_at) over (order by created_at) gap from (
                         select created_at from public.comments where author_user_id = u and parent_id is null order by created_at desc limit 500) l) g
                     where gap >= interval '30 days' limit 1) x)
  );

  -- Títulos ganados (con su meta; los de un momento piden 1). Se suman a los que ya tenías.
  select array_agg(id) into got from (values
    ('feather-light',1),('bunny-byte',10),('mochi-heart',30),('soft-glow',50),('halo-chair',10),('heaven-sent',10),('ink-witch',30),
    ('diary-leaker',10),('hand-screen',7),('sketchbook-ghost',10),('pastel-menace',25),('chaos-gremlin',10),('nobody-knows',20),
    ('cable-angel',100),('doodle-demon',30),('loose-line',20),('static-saint',500),('lurker',100),('airplane-mode-heart',50),
    ('color-thief',20),('agent-of-chaos',10),('strawberry-milk',30),('museum-ghost',100),('digital-saint',50),('last-online',25),
    ('center-stage',500),('it-girl',1000),('fan-favorite',50),('bear-monitor',10),('hype-machine',300),('hot-take',10),('glitch-angel',30),
    ('fallen-halo',50),('party-starter',20),('black-lace',30),('velvet-ruin',100),('glitter-gremlin',20),('night-owl',10),
    ('ghost-powerlines',1),('insomnia',3),('unknown-signal',1),('error-404',1),('last-train',1),('moon-poles',1),('wifi-phantom',1)
  ) t(id, need) where coalesce((p ->> id)::int, 0) >= need;
  got := array(select distinct x from unnest(coalesce(st.titles, '{}') || coalesce(got, '{}')) x);
  if cardinality(got) >= 30 and not ('afterglow' = any(got)) then got := got || 'afterglow'; end if;
  p := p || jsonb_build_object('afterglow', cardinality(got));

  -- Mes nuevo: la última huella del mes anterior pasa al historial.
  if st.stats is not null and st.stats_at is not null and date_trunc('month', public._alma_local(st.stats_at)) < date_trunc('month', public._alma_local(now())) then
    st.history := (select coalesce(jsonb_agg(h), '[]') from (
      select h from jsonb_array_elements(coalesce(st.history, '[]') || jsonb_build_array(jsonb_build_object('month', to_char(public._alma_local(st.stats_at), 'YYYY-MM'), 'stats', st.stats))) h
      offset greatest(0, jsonb_array_length(coalesce(st.history, '[]')) + 1 - 12)) z);
  end if;

  update public.alma_state set stats = s, counts = c, progress = p, titles = got, stats_at = now(), history = st.history, last_open = now(), v4 = true
    where user_id = u returning * into st;
  return st;
end $$;

create or replace function public._alma4_json(st public.alma_state) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'stats', st.stats, 'counts', st.counts, 'history', st.history, 'titles', st.titles, 'progress', st.progress,
    'title', st.title, 'pins', st.pins, 'pinMax', case when public._alma4_pro(st.user_id) then 6 else 3 end,
    'unseen', to_jsonb(array(select x from unnest(st.titles) x where not (x = any(st.seen)))))
$$;

create or replace function public.alma_me() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then return null; end if;
  return public._alma4_json(public._alma4_tick(u));
end $$;

create or replace function public.alma_public(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare st public.alma_state;
begin
  if p_user is null or not exists (select 1 from auth.users where id = p_user) then return null; end if;
  st := public._alma4_tick(p_user);
  return jsonb_build_object('stats', st.stats, 'title', st.title, 'pins', st.pins);
end $$;

create or replace function public.alma_titles(p_users uuid[]) returns table (user_id uuid, title text)
language sql stable security definer set search_path = public as $$
  select s.user_id, s.title from public.alma_state s where s.user_id = any(p_users[1:100]) and s.title is not null
$$;

create or replace function public.alma_set_title(p_title text) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then return false; end if;
  update public.alma_state set title = case when p_title = any(titles) then p_title end
    where user_id = u and (p_title is null or p_title = any(titles));
  return found;
end $$;

create or replace function public.alma_set_pins(p_ids text[]) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); mx int;
begin
  if u is null then return false; end if;
  mx := case when public._alma4_pro(u) then 6 else 3 end;
  update public.alma_state set pins = array(select x from unnest(coalesce(p_ids, '{}')) with ordinality t(x, o) where x = any(titles) group by x order by min(o) limit mx)
    where user_id = u;
  return found;
end $$;

create or replace function public.alma_seen(p_ids text[]) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null then return false; end if;
  update public.alma_state set seen = array(select distinct x from unnest(seen || coalesce(p_ids, '{}')) x) where user_id = u;
  return found;
end $$;

revoke all on function public._alma4_tick(uuid, boolean), public._alma4_json(public.alma_state), public._alma4_pro(uuid), public._alma4_caps(), public._alma_local(timestamptz) from public, anon, authenticated;
revoke all on function public.alma_me(), public.alma_set_title(text), public.alma_set_pins(text[]), public.alma_seen(text[]) from public, anon;
grant execute on function public.alma_me(), public.alma_set_title(text), public.alma_set_pins(text[]), public.alma_seen(text[]) to authenticated;
grant execute on function public.alma_public(uuid), public.alma_titles(uuid[]) to anon, authenticated;
