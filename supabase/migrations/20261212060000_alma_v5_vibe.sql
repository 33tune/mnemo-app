-- Alma v5 (2026-12-12): stats que se miden unas contra otras (no contadores) + Vibe + títulos por dificultad.
--
-- Todo con lo de los últimos 30 días pesado por antigüedad (exp(-días/10)): si dejas de usar myLand, todo baja.
-- Curva: _alma5_curve(x, ref, a) = 100 / (1 + (ref/x)^a): x = ref da 50, nunca llega a 100 (tope 99), así que
-- «más likes» sigue moviendo un poco pero no se llena como un contador. Referencias medidas en producción el 2026-12-12.
--
--  Vibe       = cuánta vida tiene tu Alma: actividad T = 3·posts + 2·respuestas + ½·likes + favoritos (ref 11 = p75).
--  Blogger / Replier / Friendly = qué parte de tu actividad es cada cosa (se reparten: si una sube, otra baja).
--             share × 150 (equilibrado = 50 cada una) × confianza T/(T+1).
--  Explorer   = amplitud: personas distintas / √interacciones (14 días). Si todo va a las mismas 3 personas, baja.
--  Resonance  = likes y reposts POR POST (suavizado hacia la media: con pocos posts no hay extremos). Publicar más sin
--             que te respondan más lo baja.
--  Buzz       = mensajes de otros en tu muro POR POST.
--  Reach      = gente que viene a ti / gente a la que vas tú (14 días, personas distintas). 1 = 50.

create or replace function public._alma5_curve(x numeric, ref numeric, a numeric) returns int language sql immutable as $$
  select case when x is null or x <= 0 then 0 else least(99, round(100 / (1 + power(ref / x, a))))::int end
$$;

create or replace function public._alma4_refresh(u uuid, force boolean default false) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  st public.alma_state;
  a timestamptz := now() - interval '30 days';
  a14 timestamptz := now() - interval '14 days';
  w_posts numeric; w_rep numeric; n_posts int; n_rep int; w_lg numeric; n_lg int; w_fg numeric; n_fg int;
  n_vis int; w_lr numeric; n_lr int; w_rr numeric; n_rr int; w_buzz numeric; n_buzz int;
  i14 int; d14 int; p_in int; p_out int; t numeric; cp numeric;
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
  select count(*) into n_vis from (
    select 1 from public.profile_views where profile_user_id = u and viewer_user_id is distinct from u and viewed_at >= a limit 20000) v;
  select coalesce(sum(exp(-extract(epoch from now() - l.created_at) / 864000.0)), 0), count(*) into w_lr, n_lr
    from public.comment_likes l join public.comments c on c.id = l.comment_id
    where c.author_user_id = u and c.created_at >= a - interval '60 days' and l.created_at >= a and l.user_id <> u;
  select coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)), 0), count(*) into w_rr, n_rr
    from public.reposts where owner_id = u and user_id <> u and created_at >= a;
  select coalesce(sum(exp(-extract(epoch from now() - created_at) / 864000.0)), 0), count(*) into w_buzz, n_buzz
    from public.comments where profile_user_id = u and author_user_id <> u and created_at >= a;

  -- Explorer (14 días): interacciones hacia otros y con cuántas personas distintas.
  select count(*), count(distinct p) filter (where p is distinct from u) into i14, d14 from (
    select c.author_user_id p from public.comment_likes l join public.comments c on c.id = l.comment_id where l.user_id = u and l.created_at >= a14
    union all select coalesce(pc.author_user_id, r.profile_user_id) from public.comments r left join public.comments pc on pc.id = r.parent_id
      where r.author_user_id = u and r.created_at >= a14 and (r.parent_id is not null or r.profile_user_id <> u)
    union all select target_user_id from public.favorites where user_id = u and created_at >= a14
  ) z where p is distinct from u;

  -- Reach (14 días): personas distintas que vinieron a ti / a las que fuiste tú.
  select count(*) into p_in from (
    select viewer_user_id x from (select viewer_user_id from public.profile_views where profile_user_id = u and viewed_at >= a14 limit 20000) v
    union select l.user_id from public.comment_likes l join public.comments c on c.id = l.comment_id where c.author_user_id = u and l.created_at >= a14
    union select author_user_id from public.comments where profile_user_id = u and created_at >= a14
    union select user_id from public.favorites where target_user_id = u and created_at >= a14
  ) z where x is not null and x <> u;
  select count(*) into p_out from (
    select profile_user_id x from (select profile_user_id from public.profile_views where viewer_user_id = u and viewed_at >= a14 limit 20000) v
    union select c.author_user_id from public.comment_likes l join public.comments c on c.id = l.comment_id where l.user_id = u and l.created_at >= a14
    union select profile_user_id from public.comments where author_user_id = u and created_at >= a14
    union select target_user_id from public.favorites where user_id = u and created_at >= a14
  ) z where x is not null and x <> u;

  t := 3 * w_posts + 2 * w_rep + 0.5 * w_lg + w_fg;
  cp := t / (t + 1);
  s := jsonb_build_object(
    'vibe', public._alma5_curve(t, 11, 0.8),
    'blogger', case when t > 0 then least(99, round(150 * 3 * w_posts / t * cp))::int else 0 end,
    'replier', case when t > 0 then least(99, round(150 * 2 * w_rep / t * cp))::int else 0 end,
    'friendly', case when t > 0 then least(99, round(150 * (0.5 * w_lg + w_fg) / t * cp))::int else 0 end,
    'explorer', case when i14 > 0 then round(public._alma5_curve(d14 / sqrt(i14::numeric), 3.2, 1.1) * i14 / (i14 + 4.0))::int else 0 end,
    'resonance', round(public._alma5_curve((w_lr + w_rr + 1.5 * 3.1) / (w_posts + 1.5), 3.1, 0.6) * w_posts / (w_posts + 0.5))::int,
    'buzz', round(public._alma5_curve((w_buzz + 1.5 * 0.6) / (w_posts + 1.5), 0.6, 0.6) * (w_posts + w_buzz) / (w_posts + w_buzz + 0.5))::int,
    'reach', round(public._alma5_curve((p_in + 5.0) / (p_out + 5.0), 1, 1.2) * (p_in + p_out) / (p_in + p_out + 5.0))::int);

  if st.stats is not null and st.stats_at is not null and date_trunc('month', public._alma_local(st.stats_at)) < date_trunc('month', public._alma_local(now())) then
    st.history := (select coalesce(jsonb_agg(h), '[]') from (
      select h from jsonb_array_elements(coalesce(st.history, '[]') || jsonb_build_array(jsonb_build_object('month', to_char(public._alma_local(st.stats_at), 'YYYY-MM'), 'stats', st.stats))) h
      offset greatest(0, jsonb_array_length(coalesce(st.history, '[]')) + 1 - 12)) z);
  end if;
  st.days := (select coalesce(jsonb_object_agg(k, v), '{}') from (
    select key k, value v from jsonb_each(coalesce(st.days, '{}') || jsonb_build_object(d, s)) order by key desc limit 8) z);

  update public.alma_state set stats = s, stats_at = now(), history = st.history, days = st.days, v4 = true,
    counts = jsonb_build_object('blogger', n_posts, 'replier', n_rep, 'friendly', n_lg + n_fg, 'explorer', d14,
                                'reach', n_vis, 'resonance', n_lr + n_rr, 'buzz', n_buzz, 'likes', n_lg, 'in', p_in, 'out', p_out)
    where user_id = u returning * into st;
  return st;
end $$;

-- Metas de cada título (para ajustar sin tocar _alma4_tick). Tienen que coincidir con `need` en src/lib/almaGame.ts.
create or replace function public._alma5_needs() returns jsonb language sql immutable as $$
  select '{"feather-light":1,"mochi-heart":10,"soft-glow":25,"heaven-sent":5,"halo-chair":3,"bunny-byte":15,"ghost-powerlines":1,"ink-witch":40,"hand-screen":7,"sketchbook-ghost":10,"diary-leaker":8,"doodle-demon":20,"color-thief":60,"black-lace":80,"glitter-gremlin":40,"fan-favorite":100,"bear-monitor":10,"hot-take":25,"night-owl":10,"moon-poles":1,"wifi-phantom":1,"strawberry-milk":60,"cable-angel":400,"static-saint":600,"center-stage":1500,"hype-machine":1500,"glitch-angel":150,"party-starter":40,"velvet-ruin":400,"fallen-halo":150,"chaos-gremlin":20,"loose-line":60,"agent-of-chaos":25,"insomnia":5,"last-online":25,"unknown-signal":1,"error-404":1,"last-train":1,"pastel-menace":25,"lurker":300,"airplane-mode-heart":150,"museum-ghost":200,"nobody-knows":30,"it-girl":3000,"digital-saint":100}'::jsonb
$$;

-- Títulos: 4 dificultades (fácil / media / difícil / legendaria). Algunos dependen de tu forma de ser en myLand:
-- los «kawaii» piden escribirle a otros; los «misteriosos» piden casi no escribir. Si te mantienes de un lado, los del
-- otro no salen. Progreso compuesto = el lado que más falta.
create or replace function public._alma4_tick(u uuid, force boolean default false) returns public.alma_state
language plpgsql security definer set search_path = public as $$
declare
  st public.alma_state;
  a timestamptz := now() - interval '30 days';
  p jsonb; got text[]; s jsonb;
  n_posts int; n_rep int; n_lg int; n_vis int; n_lr int; n_buzz int; n_fr int; n_walls int; n_likedp int; n_viewed int;
  n_design int; n_people int;
begin
  st := public._alma4_refresh(u, force);
  if not force and st.titles_at is not null and st.titles_at > now() - interval '1 hour' then return st; end if;
  s := st.stats;
  n_posts := (st.counts->>'blogger')::int; n_rep := (st.counts->>'replier')::int; n_vis := (st.counts->>'reach')::int;
  n_buzz := (st.counts->>'buzz')::int; n_lg := coalesce((st.counts->>'likes')::int, 0);
  select count(*) into n_lr from public.comment_likes l join public.comments c on c.id = l.comment_id
    where c.author_user_id = u and c.created_at >= a - interval '60 days' and l.created_at >= a and l.user_id <> u;
  select count(*) into n_fr from public.favorites where target_user_id = u and user_id <> u and created_at >= a;
  select count(distinct profile_user_id) into n_walls from public.comments where author_user_id = u and profile_user_id <> u and parent_id is null and created_at >= a;
  select count(distinct c.author_user_id) into n_likedp from public.comment_likes l join public.comments c on c.id = l.comment_id
    where l.user_id = u and l.created_at >= a and c.author_user_id <> u;
  select count(distinct profile_user_id) into n_viewed from (select profile_user_id from public.profile_views where viewer_user_id = u and profile_user_id <> u and viewed_at >= a limit 5000) v;
  select count(*) into n_design from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a and style is not null;
  select count(distinct l.user_id) into n_people from public.comment_likes l join public.comments c on c.id = l.comment_id
    where c.author_user_id = u and c.created_at >= a - interval '60 days' and l.created_at >= a and l.user_id <> u;

  p := jsonb_build_object(
    -- Fácil
    'feather-light', (select count(*) from (select 1 from public.comments where author_user_id = u and parent_id is null limit 1) x),
    'mochi-heart', (select count(*) from public.favorites where user_id = u),
    'soft-glow', n_lr,
    'heaven-sent', n_walls,
    'halo-chair', (select count(*) from public.note_its where author_user_id = u and owner_user_id <> u),
    -- Media
    'bunny-byte', (select count(distinct coalesce(pc.author_user_id, r.profile_user_id)) from public.comments r left join public.comments pc on pc.id = r.parent_id
                   where r.author_user_id = u and r.created_at >= a and (r.parent_id is not null or r.profile_user_id <> u) and coalesce(pc.author_user_id, r.profile_user_id) <> u),
    'ghost-powerlines', (select count(*) from (select 1 from public.comments where author_user_id = u and extract(hour from public._alma_local(created_at)) = 3 limit 1) x),
    'ink-witch', n_posts,
    'hand-screen', (select coalesce(max(n), 0) from (select count(*) n from (
                      select d, d - (row_number() over (order by d))::int g from (
                        select distinct public._alma_local(created_at)::date d from public.comments
                        where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a) dd) x group by g) y),
    'sketchbook-ghost', (select count(*) from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a and attach is not null),
    'diary-leaker', (select count(*) from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a and length(body) > 400),
    'doodle-demon', (select count(*) from public.note_its where author_user_id = u and owner_user_id <> u),
    'color-thief', (select count(*) from public.reposts where user_id = u and created_at >= a),
    'black-lace', (select count(*) from public.comments where profile_user_id = u and author_user_id <> u and parent_id is null and created_at >= a),
    'glitter-gremlin', (select count(distinct author_user_id) from public.comments where profile_user_id = u and author_user_id <> u and created_at >= a),
    'fan-favorite', (select count(*) from public.favorites where target_user_id = u and user_id <> u),
    'bear-monitor', (select count(*) from public.note_its where owner_user_id = u and author_user_id <> u),
    'hot-take', (select coalesce(max(n), 0) from (select count(*) n from public.reposts where owner_id = u and kind = 'post' and user_id <> u group by post_id) x),
    'night-owl', (select count(distinct d) from (
                    select public._alma_local(created_at)::date d, extract(hour from public._alma_local(created_at)) h from public.comments where author_user_id = u and created_at >= a
                    union all select public._alma_local(created_at)::date, extract(hour from public._alma_local(created_at)) from public.comment_likes where user_id = u and created_at >= a) x where h < 5),
    'moon-poles', (select count(*) from (select 1 from public.comments where author_user_id = u
                     and mod((extract(epoch from created_at) - 947182440)::numeric / 86400, 29.530588853) between 13.8 and 15.8
                     and (extract(hour from public._alma_local(created_at)) >= 20 or extract(hour from public._alma_local(created_at)) < 6) limit 1) x),
    'wifi-phantom', (select count(*) from (select 1 from (
                       select created_at - lag(created_at) over (order by created_at) gap from (
                         select created_at from public.comments where author_user_id = u and parent_id is null order by created_at desc limit 500) l) g
                     where gap >= interval '30 days' limit 1) x),
    -- Kawaii: likes a 60 personas Y escribir en 15 muros ajenos.
    'strawberry-milk', floor(60 * least(1, n_likedp / 60.0, n_walls / 15.0)),
    -- Difícil
    'cable-angel', n_rep,
    'static-saint', n_lg,
    'center-stage', n_vis,
    'hype-machine', n_lr,
    'glitch-angel', (select coalesce(max(n), 0) from (select count(*) n from public.comments c join public.comment_likes l on l.comment_id = c.id
                     where c.author_user_id = u and c.parent_id is null and c.created_at >= now() - interval '120 days' and l.user_id <> u group by c.id) x),
    'party-starter', (select coalesce(max(n), 0) from (select count(*) n from public.comments c join public.comments r on r.parent_id = c.id
                      where c.author_user_id = u and c.parent_id is null and c.created_at >= now() - interval '120 days' and r.author_user_id <> u group by c.id) x),
    'velvet-ruin', n_buzz,
    'fallen-halo', n_people,
    'chaos-gremlin', (select coalesce(max(n), 0) from (select count(*) n from public.comments where author_user_id = u and parent_id is null and profile_user_id = u and created_at >= a
                      group by public._alma_local(created_at)::date) x),
    'loose-line', (select coalesce(max(n), 0) from (select count(*) n from public.comments where author_user_id = u and (parent_id is not null or profile_user_id <> u) and created_at >= a
                   group by public._alma_local(created_at)::date) x),
    'agent-of-chaos', (select coalesce(max(n), 0) from (select count(*) n from public.reposts where user_id = u and created_at >= a group by public._alma_local(created_at)::date) x),
    'insomnia', (select count(distinct public._alma_local(created_at)::date) from public.comments where author_user_id = u and extract(hour from public._alma_local(created_at)) = 3),
    'last-online', (select count(distinct d) from (
                      select public._alma_local(created_at)::date d from public.comments where author_user_id = u and created_at >= a
                      union select public._alma_local(created_at)::date from public.comment_likes where user_id = u and created_at >= a) x),
    'unknown-signal', (select count(*) from (select 1 from public.comments where author_user_id = u and to_char(public._alma_local(created_at), 'HH24:MI') = '03:33' limit 1) x),
    'error-404', (select count(*) from (select 1 from public.comments where author_user_id = u and to_char(public._alma_local(created_at), 'HH24:MI') = '04:04' limit 1) x),
    'last-train', (select count(*) from (select 1 from public.comments where author_user_id = u and to_char(public._alma_local(created_at), 'HH24:MI') = '23:59' limit 1) x),
    -- Kawaii difícil: 25 posts con diseño y Friendly 50+.
    'pastel-menace', case when coalesce((s->>'friendly')::int, 0) >= 50 then n_design else least(n_design, 24) end,
    -- Misteriosos: casi sin escribir.
    'lurker', case when n_posts < 2 and n_rep <= 5 then n_lg else 0 end,
    'airplane-mode-heart', case when n_posts = 0 and n_rep = 0 then n_lg else 0 end,
    'museum-ghost', case when n_posts + n_rep <= 5 then n_viewed else 0 end,
    'nobody-knows', case when n_vis < 15 then n_posts else 0 end,
    -- Legendaria
    'it-girl', case when coalesce((s->>'reach')::int, 0) >= 90 then n_vis else least(n_vis, 2999) end,
    'digital-saint', floor(100 * least(1, coalesce((s->>'vibe')::int, 0) / 95.0, coalesce((s->>'explorer')::int, 0) / 90.0, coalesce((s->>'reach')::int, 0) / 50.0))
  );

  select array_agg(key) into got from jsonb_each_text(public._alma5_needs()) where coalesce((p ->> key)::int, 0) >= value::int;
  got := array(select distinct x from unnest(coalesce(st.titles, '{}') || coalesce(got, '{}')) x);
  if cardinality(got) >= 30 and not ('afterglow' = any(got)) then got := got || 'afterglow'; end if;
  p := p || jsonb_build_object('afterglow', cardinality(got));

  update public.alma_state set progress = p, titles = got, titles_at = now() where user_id = u returning * into st;
  return st;
end $$;

revoke all on function public._alma4_tick(uuid, boolean) from public, anon, authenticated;
revoke all on function public._alma4_refresh(uuid, boolean) from public, anon, authenticated;
revoke all on function public._alma5_curve(numeric, numeric, numeric) from public, anon;

-- Escala y títulos nuevos: se empieza de cero (Alma está en prueba, solo admins). Los títulos se vuelven a ganar con las
-- reglas nuevas; el historial y los días viejos eran de otra escala.
update public.alma_state set stats_at = null, titles_at = null, titles = '{}', seen = '{}', title = null, pins = '{}',
  progress = '{}', days = '{}', history = '[]';
