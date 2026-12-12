-- Alma v4.1 (2026-12-12): stats medidas contra la comunidad y que bajan si no usas myLand.
--  - Cada stat suma lo de los últimos 30 días con peso exp(-días/10): lo de hoy vale 1, lo de hace 10 días 0,37,
--    lo de hace 30 días 0,05. Si dejas de usar myLand, en 2–3 semanas tu huella se achica sola.
--  - Puntaje por percentiles de las cuentas activas (medidos el 2026-12-12, `_alma4_scale()`):
--    mediana = 30, p75 = 50, p90 = 70, p99 = 90, 3 × p99 = 100. El 100 es raro.
--  - Explorer = personas distintas en 14 días.
--  - `days`: la huella de cada día (8 días) para las flechitas de «subió / bajó» contra hace una semana.
--  - `alma_public` ya no calcula: devuelve lo guardado al instante (+ `stale`); `alma_refresh` lo recalcula (solo stats,
--    sin títulos) si tiene más de 1 hora. Los títulos se calculan solo en tu propia Alma (`alma_me`).

alter table public.alma_state add column if not exists days jsonb not null default '{}';
alter table public.alma_state add column if not exists titles_at timestamptz;

create or replace function public._alma4_scale() returns jsonb language sql immutable as $$
  select '{"blogger":[0.85,1.75,3.6,14.5],"replier":[1.35,3.5,8.2,42],"friendly":[4.5,14,40,200],"explorer":[7,21,62,268],
           "reach":[3.1,8.1,17.6,73],"resonance":[2.8,8.5,28,180],"buzz":[1.07,2.6,5.2,18]}'::jsonb
$$;

-- x → 0..100 por tramos: 0, mediana 30, p75 50, p90 70, p99 90, 3×p99 100.
create or replace function public._alma4_score(x numeric, bp jsonb) returns int language sql immutable as $$
  select case
    when x <= 0 then 0
    when x < (bp->>0)::numeric then round(30 * x / (bp->>0)::numeric)
    when x < (bp->>1)::numeric then round(30 + 20 * (x - (bp->>0)::numeric) / ((bp->>1)::numeric - (bp->>0)::numeric))
    when x < (bp->>2)::numeric then round(50 + 20 * (x - (bp->>1)::numeric) / ((bp->>2)::numeric - (bp->>1)::numeric))
    when x < (bp->>3)::numeric then round(70 + 20 * (x - (bp->>2)::numeric) / ((bp->>3)::numeric - (bp->>2)::numeric))
    else least(100, round(90 + 10 * (x - (bp->>3)::numeric) / (2 * (bp->>3)::numeric)))
  end::int
$$;

-- Solo las stats (rápido): la usan tu Alma y el dorso de cualquiera.
create or replace function public._alma4_refresh(u uuid, force boolean default false) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  st public.alma_state;
  a timestamptz := now() - interval '30 days';
  sc jsonb := public._alma4_scale();
  w_posts numeric; w_rep numeric; n_posts int; n_rep int; w_lg numeric; n_lg int; w_fg numeric; n_fg int; n_people int;
  w_vis numeric; n_vis int; w_lr numeric; n_lr int; w_rr numeric; n_rr int; w_buzz numeric; n_buzz int;
  s jsonb; d text := to_char(public._alma_local(now()), 'YYYY-MM-DD');
begin
  select * into st from public.alma_state where user_id = u for update;
  if not found then
    insert into public.alma_state (user_id, v4) values (u, true) on conflict (user_id) do nothing;
    select * into st from public.alma_state where user_id = u for update;
  end if;
  if not force and st.stats_at is not null and st.stats_at > now() - interval '1 hour' and st.v4 then return st; end if;

  select coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)) filter (where parent_id is null and profile_user_id = u), 0),
         coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)) filter (where parent_id is not null or profile_user_id <> u), 0),
         count(*) filter (where parent_id is null and profile_user_id = u), count(*) filter (where parent_id is not null or profile_user_id <> u)
    into w_posts, w_rep, n_posts, n_rep from public.comments where author_user_id = u and created_at >= a;
  select coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)), 0), count(*) into w_lg, n_lg
    from public.comment_likes where user_id = u and created_at >= a;
  select coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)), 0), count(*) into w_fg, n_fg
    from public.favorites where user_id = u and created_at >= a;
  select count(*) into n_people from (
    select c.author_user_id x from public.comment_likes l join public.comments c on c.id = l.comment_id where l.user_id = u and l.created_at >= now() - interval '14 days'
    union select profile_user_id from public.comments where author_user_id = u and created_at >= now() - interval '14 days'
    union select target_user_id from public.favorites where user_id = u and created_at >= now() - interval '14 days'
  ) z where x is distinct from u;
  select coalesce(sum(exp(-extract(epoch from now() - viewed_at) / 864000.0)), 0), count(*) into w_vis, n_vis from (
    select viewed_at from public.profile_views where profile_user_id = u and viewer_user_id is distinct from u and viewed_at >= a limit 20000) v;
  select coalesce(sum(exp(-extract(epoch from now() - l.created_at) / 864000.0)), 0), count(*) into w_lr, n_lr
    from public.comment_likes l join public.comments c on c.id = l.comment_id
    where c.author_user_id = u and c.created_at >= a - interval '60 days' and l.created_at >= a and l.user_id <> u;
  select coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)), 0), count(*) into w_rr, n_rr
    from public.reposts where owner_id = u and user_id <> u and created_at >= a;
  select coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)), 0), count(*) into w_buzz, n_buzz
    from public.comments where profile_user_id = u and author_user_id <> u and created_at >= a;

  s := jsonb_build_object(
    'blogger', public._alma4_score(w_posts, sc->'blogger'), 'replier', public._alma4_score(w_rep, sc->'replier'),
    'friendly', public._alma4_score(w_lg + w_fg, sc->'friendly'), 'explorer', public._alma4_score(n_people, sc->'explorer'),
    'reach', public._alma4_score(w_vis, sc->'reach'), 'resonance', public._alma4_score(w_lr + w_rr, sc->'resonance'),
    'buzz', public._alma4_score(w_buzz, sc->'buzz'));

  -- Mes nuevo: la última huella del mes anterior pasa al historial.
  if st.stats is not null and st.stats_at is not null and date_trunc('month', public._alma_local(st.stats_at)) < date_trunc('month', public._alma_local(now())) then
    st.history := (select coalesce(jsonb_agg(h), '[]') from (
      select h from jsonb_array_elements(coalesce(st.history, '[]') || jsonb_build_array(jsonb_build_object('month', to_char(public._alma_local(st.stats_at), 'YYYY-MM'), 'stats', st.stats))) h
      offset greatest(0, jsonb_array_length(coalesce(st.history, '[]')) + 1 - 12)) z);
  end if;
  -- La huella de hoy (se guardan 8 días).
  st.days := (select coalesce(jsonb_object_agg(k, v), '{}') from (
    select key k, value v from jsonb_each(coalesce(st.days, '{}') || jsonb_build_object(d, s)) order by key desc limit 8) z);

  update public.alma_state set stats = s, stats_at = now(), history = st.history, days = st.days, v4 = true,
    counts = jsonb_build_object('blogger', n_posts, 'replier', n_rep, 'friendly', n_lg + n_fg, 'explorer', n_people,
                                'reach', n_vis, 'resonance', n_lr + n_rr, 'buzz', n_buzz)
    where user_id = u returning * into st;
  return st;
end $$;

-- Tu Alma: stats + títulos (los títulos como mucho 1 vez por hora).
create or replace function public._alma4_tick(u uuid, force boolean default false) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  st public.alma_state;
  a timestamptz := now() - interval '30 days';
  p jsonb; got text[];
  n_posts int; n_rep int; n_lg int; n_people int; n_vis int; n_lr int; n_buzz int; n_fr int;
begin
  st := public._alma4_refresh(u, force);
  if not force and st.titles_at is not null and st.titles_at > now() - interval '1 hour' then return st; end if;
  n_posts := (st.counts->>'blogger')::int; n_rep := (st.counts->>'replier')::int; n_vis := (st.counts->>'reach')::int;
  n_buzz := (st.counts->>'buzz')::int;
  select count(*) into n_lg from public.comment_likes where user_id = u and created_at >= a;
  select count(*) into n_lr from public.comment_likes l join public.comments c on c.id = l.comment_id
    where c.author_user_id = u and c.created_at >= a - interval '60 days' and l.created_at >= a and l.user_id <> u;
  select count(*) into n_fr from public.favorites where target_user_id = u and user_id <> u and created_at >= a;
  select count(*) into n_people from (
    select c.author_user_id x from public.comment_likes l join public.comments c on c.id = l.comment_id where l.user_id = u and l.created_at >= a
    union select profile_user_id from public.comments where author_user_id = u and created_at >= a
    union select pc.author_user_id from public.comments r join public.comments pc on pc.id = r.parent_id where r.author_user_id = u and r.created_at >= a
    union select target_user_id from public.favorites where user_id = u and created_at >= a
  ) z where x is distinct from u;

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

  update public.alma_state set progress = p, titles = got, titles_at = now() where user_id = u returning * into st;
  return st;
end $$;

create or replace function public._alma4_json(st public.alma_state) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'stats', st.stats, 'counts', st.counts, 'history', st.history, 'titles', st.titles, 'progress', st.progress,
    'title', st.title, 'pins', st.pins, 'pinMax', case when public._alma4_pro(st.user_id) then 6 else 3 end,
    'week', (select value from jsonb_each(st.days) where key <= to_char(public._alma_local(now()) - interval '6 days', 'YYYY-MM-DD') order by key desc limit 1),
    'unseen', to_jsonb(array(select x from unnest(st.titles) x where not (x = any(st.seen)))))
$$;

-- El dorso: lo guardado, al instante. `stale` = tiene más de 1 hora (la app llama a alma_refresh en segundo plano).
create or replace function public.alma_public(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare st public.alma_state;
begin
  if p_user is null then return null; end if;
  select * into st from public.alma_state where user_id = p_user;
  if not found or st.stats is null or not st.v4 then
    if not exists (select 1 from auth.users where id = p_user) then return null; end if;
    st := public._alma4_refresh(p_user);
  end if;
  return jsonb_build_object('stats', st.stats, 'title', st.title, 'pins', st.pins, 'stale', st.stats_at is null or st.stats_at < now() - interval '1 hour');
end $$;

create or replace function public.alma_refresh(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare st public.alma_state;
begin
  if p_user is null or not exists (select 1 from public.alma_state where user_id = p_user) then return null; end if;
  st := public._alma4_refresh(p_user);
  return jsonb_build_object('stats', st.stats, 'title', st.title, 'pins', st.pins, 'stale', false);
end $$;

-- Las stats viejas (escala anterior) se recalculan al próximo pedido.
update public.alma_state set stats_at = null, titles_at = null;

drop function if exists public._alma4_caps();
revoke all on function public._alma4_refresh(uuid, boolean), public._alma4_tick(uuid, boolean), public._alma4_scale(), public._alma4_score(numeric, jsonb) from public, anon, authenticated;
grant execute on function public.alma_public(uuid), public.alma_refresh(uuid) to anon, authenticated;
