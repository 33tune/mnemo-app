-- Alma v6 (2026-12-12): la «libretita». Nada de releer 30 días: cada acción suma +1 en una fila chica del día.
--
--  - `alma_day`: una fila por persona por día con contadores (posts, respuestas, likes dados/recibidos, visitas…).
--    La escriben triggers AFTER INSERT en comments, comment_likes, favorites, reposts, profile_views y note_its.
--    Cada trigger está protegido: si algo de Alma falla, el like/post/visita se guarda igual (nunca rompe myLand).
--  - `alma_pairs`: quién con quién HOY (para contar personas distintas por día). Se borra lo de ayer y antes.
--  - Las stats se calculan al abrir (sumar ≤ 30 filas): en vivo y livianas. Mismas fórmulas que v5 (`_alma5_curve`).
--  - Todo empieza en 0 el 2026-12-12 (pedido del usuario: no se carga el pasado).
--  - Se borran las funciones pesadas viejas (`_alma4_tick`, `_alma4_refresh`), que releían 30 días y tumbaban la base.

create table if not exists public.alma_day (
  user_id uuid not null,
  day date not null,
  posts int not null default 0, replies int not null default 0, walls int not null default 0,
  likes_g int not null default 0, favs_g int not null default 0, reposts_g int not null default 0, notes_g int not null default 0,
  likes_r int not null default 0, reposts_r int not null default 0, favs_r int not null default 0, notes_r int not null default 0,
  buzz int not null default 0, wall_r int not null default 0, visits int not null default 0,
  posts_img int not null default 0, posts_long int not null default 0, posts_design int not null default 0,
  posts_3am int not null default 0, night int not null default 0,
  people_out int not null default 0, people_in int not null default 0, liked int not null default 0, likers int not null default 0,
  wrote int not null default 0, writers int not null default 0, viewed int not null default 0, walls_d int not null default 0,
  primary key (user_id, day)
);
alter table public.alma_day enable row level security;

-- kind: 1 fui a (cualquier cosa) · 2 vino a mí · 3 le di like · 4 me dio like · 5 le escribí · 6 me escribió · 7 visité su card · 8 escribí en su muro
create table if not exists public.alma_pairs (
  user_id uuid not null, other uuid not null, kind smallint not null, day date not null,
  primary key (user_id, day, kind, other)
);
alter table public.alma_pairs enable row level security;
revoke all on public.alma_day, public.alma_pairs from anon, authenticated;

-- Último día con post de cada persona (para Wifi Phantom, sin buscar en comments).
create table if not exists public.alma_last (user_id uuid primary key, last_post date not null);
alter table public.alma_last enable row level security;
revoke all on public.alma_last from anon, authenticated;

-- +n en las columnas de `j` (jsonb col → n) de la fila de hoy.
create or replace function public._alma6_bump(u uuid, d date, j jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if u is null then return; end if;
  insert into public.alma_day as a (user_id, day, posts, replies, walls, likes_g, favs_g, reposts_g, notes_g, likes_r, reposts_r, favs_r,
    notes_r, buzz, wall_r, visits, posts_img, posts_long, posts_design, posts_3am, night, people_out, people_in, liked, likers, wrote,
    writers, viewed, walls_d)
  values (u, d, coalesce((j->>'posts')::int, 0), coalesce((j->>'replies')::int, 0), coalesce((j->>'walls')::int, 0),
    coalesce((j->>'likes_g')::int, 0), coalesce((j->>'favs_g')::int, 0), coalesce((j->>'reposts_g')::int, 0), coalesce((j->>'notes_g')::int, 0),
    coalesce((j->>'likes_r')::int, 0), coalesce((j->>'reposts_r')::int, 0), coalesce((j->>'favs_r')::int, 0), coalesce((j->>'notes_r')::int, 0),
    coalesce((j->>'buzz')::int, 0), coalesce((j->>'wall_r')::int, 0), coalesce((j->>'visits')::int, 0),
    coalesce((j->>'posts_img')::int, 0), coalesce((j->>'posts_long')::int, 0), coalesce((j->>'posts_design')::int, 0),
    coalesce((j->>'posts_3am')::int, 0), coalesce((j->>'night')::int, 0), coalesce((j->>'people_out')::int, 0),
    coalesce((j->>'people_in')::int, 0), coalesce((j->>'liked')::int, 0), coalesce((j->>'likers')::int, 0), coalesce((j->>'wrote')::int, 0),
    coalesce((j->>'writers')::int, 0), coalesce((j->>'viewed')::int, 0), coalesce((j->>'walls_d')::int, 0))
  on conflict (user_id, day) do update set
    posts = a.posts + excluded.posts, replies = a.replies + excluded.replies, walls = a.walls + excluded.walls,
    likes_g = a.likes_g + excluded.likes_g, favs_g = a.favs_g + excluded.favs_g, reposts_g = a.reposts_g + excluded.reposts_g,
    notes_g = a.notes_g + excluded.notes_g, likes_r = a.likes_r + excluded.likes_r, reposts_r = a.reposts_r + excluded.reposts_r,
    favs_r = a.favs_r + excluded.favs_r, notes_r = a.notes_r + excluded.notes_r, buzz = a.buzz + excluded.buzz,
    wall_r = a.wall_r + excluded.wall_r, visits = a.visits + excluded.visits, posts_img = a.posts_img + excluded.posts_img,
    posts_long = a.posts_long + excluded.posts_long, posts_design = a.posts_design + excluded.posts_design,
    posts_3am = a.posts_3am + excluded.posts_3am, night = a.night + excluded.night, people_out = a.people_out + excluded.people_out,
    people_in = a.people_in + excluded.people_in, liked = a.liked + excluded.liked, likers = a.likers + excluded.likers,
    wrote = a.wrote + excluded.wrote, writers = a.writers + excluded.writers, viewed = a.viewed + excluded.viewed,
    walls_d = a.walls_d + excluded.walls_d;
end $$;

-- ¿Es la primera vez hoy que `u` tiene a `o` en este tipo? (1 = sí)
create or replace function public._alma6_pair(u uuid, o uuid, k smallint, d date) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if u is null or o is null or u = o then return 0; end if;
  insert into public.alma_pairs (user_id, other, kind, day) values (u, o, k, d) on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Una persona (`a`) hizo algo con otra (`b`): cuenta personas distintas de los dos lados.
create or replace function public._alma6_meet(a uuid, b uuid, d date, k_out smallint, col_out text, k_in smallint, col_in text) returns void
language plpgsql security definer set search_path = public as $$
declare jo jsonb := '{}'; ji jsonb := '{}';
begin
  if a is null or b is null or a = b then return; end if;
  if public._alma6_pair(a, b, 1::smallint, d) = 1 then jo := jo || '{"people_out":1}'; end if;
  if public._alma6_pair(b, a, 2::smallint, d) = 1 then ji := ji || '{"people_in":1}'; end if;
  if k_out is not null and public._alma6_pair(a, b, k_out, d) = 1 then jo := jo || jsonb_build_object(col_out, 1); end if;
  if k_in is not null and public._alma6_pair(b, a, k_in, d) = 1 then ji := ji || jsonb_build_object(col_in, 1); end if;
  if jo <> '{}' then perform public._alma6_bump(a, d, jo); end if;
  if ji <> '{}' then perform public._alma6_bump(b, d, ji); end if;
end $$;

-- Títulos de un momento (3:33, luna llena…): se dan en el instante.
create or replace function public._alma6_grant(u uuid, t text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.alma_state as s (user_id, v4, titles) values (u, true, array[t])
  on conflict (user_id) do update set titles = case when t = any(s.titles) then s.titles else s.titles || t end;
end $$;

-- ── Triggers (todos AFTER INSERT y protegidos) ────────────────────────────────────────────────────────────────
create or replace function public._alma6_on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid := new.author_user_id; lt timestamp := public._alma_local(new.created_at); d date := lt::date;
  h int := extract(hour from lt); hm text := to_char(lt, 'HH24:MI'); tgt uuid; lp date;
begin
  begin
    if new.parent_id is null and new.profile_user_id = a then
      perform public._alma6_bump(a, d, jsonb_build_object('posts', 1,
        'posts_img', (new.attach is not null)::int, 'posts_long', (length(coalesce(new.body, '')) > 400)::int,
        'posts_design', (new.style is not null)::int, 'posts_3am', (h = 3)::int, 'night', (h < 5)::int));
      if hm = '03:33' then perform public._alma6_grant(a, 'unknown-signal'); end if;
      if hm = '04:04' then perform public._alma6_grant(a, 'error-404'); end if;
      if hm = '23:59' then perform public._alma6_grant(a, 'last-train'); end if;
      if (h >= 20 or h < 6) and mod((extract(epoch from new.created_at) - 947182440)::numeric / 86400, 29.530588853) between 13.8 and 15.8 then
        perform public._alma6_grant(a, 'moon-poles');
      end if;
      -- Último día con post: 1 fila por persona (sin buscar en comments).
      select last_post into lp from public.alma_last where user_id = a;
      if lp is not null and d - lp >= 30 then perform public._alma6_grant(a, 'wifi-phantom'); end if;
      insert into public.alma_last (user_id, last_post) values (a, d)
        on conflict (user_id) do update set last_post = excluded.last_post where public.alma_last.last_post < excluded.last_post;
    else
      if new.parent_id is not null then select author_user_id into tgt from public.comments where id = new.parent_id;
      else tgt := new.profile_user_id; end if;
      perform public._alma6_bump(a, d, jsonb_build_object('replies', 1, 'walls', (new.parent_id is null)::int, 'night', (h < 5)::int));
      perform public._alma6_meet(a, tgt, d, 5::smallint, 'wrote', 6::smallint, 'writers');
      if new.parent_id is null and public._alma6_pair(a, new.profile_user_id, 8::smallint, d) = 1 then
        perform public._alma6_bump(a, d, '{"walls_d":1}');
      end if;
    end if;
    if new.profile_user_id is distinct from a then
      perform public._alma6_bump(new.profile_user_id, d, jsonb_build_object('buzz', 1, 'wall_r', (new.parent_id is null)::int));
    end if;
  exception when others then null;
  end;
  return null;
end $$;

create or replace function public._alma6_on_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare lt timestamp := public._alma_local(new.created_at); d date := lt::date; au uuid;
begin
  begin
    select author_user_id into au from public.comments where id = new.comment_id;
    if au is not null and au <> new.user_id then
      perform public._alma6_bump(new.user_id, d, jsonb_build_object('likes_g', 1, 'night', (extract(hour from lt) < 5)::int));
      perform public._alma6_bump(au, d, '{"likes_r":1}');
      perform public._alma6_meet(new.user_id, au, d, 3::smallint, 'liked', 4::smallint, 'likers');
    end if;
  exception when others then null;
  end;
  return null;
end $$;

create or replace function public._alma6_on_fav() returns trigger
language plpgsql security definer set search_path = public as $$
declare d date := public._alma_local(new.created_at)::date;
begin
  begin
    if new.target_user_id is distinct from new.user_id then
      perform public._alma6_bump(new.user_id, d, '{"favs_g":1}');
      perform public._alma6_bump(new.target_user_id, d, '{"favs_r":1}');
      perform public._alma6_meet(new.user_id, new.target_user_id, d, null, null, null, null);
    end if;
  exception when others then null;
  end;
  return null;
end $$;

create or replace function public._alma6_on_repost() returns trigger
language plpgsql security definer set search_path = public as $$
declare d date := public._alma_local(new.created_at)::date;
begin
  begin
    perform public._alma6_bump(new.user_id, d, '{"reposts_g":1}');
    if new.owner_id is distinct from new.user_id then
      perform public._alma6_bump(new.owner_id, d, '{"reposts_r":1}');
      perform public._alma6_meet(new.user_id, new.owner_id, d, null, null, null, null);
    end if;
  exception when others then null;
  end;
  return null;
end $$;

create or replace function public._alma6_on_view() returns trigger
language plpgsql security definer set search_path = public as $$
declare d date := public._alma_local(new.viewed_at)::date;
begin
  begin
    if new.viewer_user_id is distinct from new.profile_user_id then
      perform public._alma6_bump(new.profile_user_id, d, '{"visits":1}');
      -- Las visitas cuentan para Reach (vienen a ti / vas tú), no para Explorer.
      if new.viewer_user_id is not null then
        if public._alma6_pair(new.viewer_user_id, new.profile_user_id, 7::smallint, d) = 1 then
          perform public._alma6_bump(new.viewer_user_id, d, '{"viewed":1}');
        end if;
        if public._alma6_pair(new.profile_user_id, new.viewer_user_id, 2::smallint, d) = 1 then
          perform public._alma6_bump(new.profile_user_id, d, '{"people_in":1}');
        end if;
      end if;
    end if;
  exception when others then null;
  end;
  return null;
end $$;

create or replace function public._alma6_on_note() returns trigger
language plpgsql security definer set search_path = public as $$
declare d date := public._alma_local(new.created_at)::date;
begin
  begin
    if new.owner_user_id is distinct from new.author_user_id then
      perform public._alma6_bump(new.author_user_id, d, '{"notes_g":1}');
      perform public._alma6_bump(new.owner_user_id, d, '{"notes_r":1}');
    end if;
  exception when others then null;
  end;
  return null;
end $$;

drop trigger if exists alma6_comment on public.comments;
create trigger alma6_comment after insert on public.comments for each row execute function public._alma6_on_comment();
drop trigger if exists alma6_like on public.comment_likes;
create trigger alma6_like after insert on public.comment_likes for each row execute function public._alma6_on_like();
drop trigger if exists alma6_fav on public.favorites;
create trigger alma6_fav after insert on public.favorites for each row execute function public._alma6_on_fav();
drop trigger if exists alma6_repost on public.reposts;
create trigger alma6_repost after insert on public.reposts for each row execute function public._alma6_on_repost();
drop trigger if exists alma6_view on public.profile_views;
create trigger alma6_view after insert on public.profile_views for each row execute function public._alma6_on_view();
drop trigger if exists alma6_note on public.note_its;
create trigger alma6_note after insert on public.note_its for each row execute function public._alma6_on_note();

-- ── Lectura (sumar ≤ 30 filas) ────────────────────────────────────────────────────────────────────────────────
create or replace function public._alma6_sums(u uuid, as_of date) returns jsonb
language sql stable security definer set search_path = public as $$
  with r as (select *, exp(-(as_of - day) / 10.0) w, (as_of - day) age from public.alma_day
             where user_id = u and day <= as_of and day > as_of - 30)
  select jsonb_build_object(
    'w_posts', coalesce(sum(w * posts), 0), 'w_rep', coalesce(sum(w * replies), 0), 'w_lg', coalesce(sum(w * likes_g), 0),
    'w_fg', coalesce(sum(w * favs_g), 0), 'w_lr', coalesce(sum(w * (likes_r + reposts_r)), 0), 'w_buzz', coalesce(sum(w * buzz), 0),
    'i14', coalesce(sum(likes_g + replies + favs_g) filter (where age < 14), 0), 'd14', coalesce(sum(people_out) filter (where age < 14), 0),
    'p_in', coalesce(sum(people_in) filter (where age < 14), 0), 'v14', coalesce(sum(viewed) filter (where age < 14), 0),
    'posts', coalesce(sum(posts), 0), 'replies', coalesce(sum(replies), 0), 'likes_g', coalesce(sum(likes_g), 0),
    'favs_g', coalesce(sum(favs_g), 0), 'reposts_g', coalesce(sum(reposts_g), 0), 'notes_g', coalesce(sum(notes_g), 0),
    'likes_r', coalesce(sum(likes_r), 0), 'reposts_r', coalesce(sum(reposts_r), 0), 'favs_r', coalesce(sum(favs_r), 0),
    'notes_r', coalesce(sum(notes_r), 0), 'buzz', coalesce(sum(buzz), 0), 'wall_r', coalesce(sum(wall_r), 0),
    'visits', coalesce(sum(visits), 0), 'posts_img', coalesce(sum(posts_img), 0), 'posts_long', coalesce(sum(posts_long), 0),
    'posts_design', coalesce(sum(posts_design), 0), 'liked', coalesce(sum(liked), 0), 'likers', coalesce(sum(likers), 0),
    'wrote', coalesce(sum(wrote), 0), 'writers', coalesce(sum(writers), 0), 'viewed', coalesce(sum(viewed), 0),
    'walls_d', coalesce(sum(walls_d), 0), 'people_out30', coalesce(sum(people_out), 0), 'people_in30', coalesce(sum(people_in), 0),
    'max_posts', coalesce(max(posts), 0), 'max_rep', coalesce(max(replies), 0), 'max_rp', coalesce(max(reposts_g), 0),
    'night_days', count(*) filter (where night > 0), 'n3_days', count(*) filter (where posts_3am > 0),
    'active_days', count(*) filter (where posts + replies + likes_g + favs_g + reposts_g + notes_g > 0),
    'rows', count(*))
  from r
$$;

-- Las 8 stats a partir de las sumas (mismas fórmulas y referencias que v5).
create or replace function public._alma6_stats(x jsonb) returns jsonb language plpgsql immutable as $$
declare
  wp numeric := (x->>'w_posts')::numeric; wr numeric := (x->>'w_rep')::numeric; wl numeric := (x->>'w_lg')::numeric;
  wf numeric := (x->>'w_fg')::numeric; wlr numeric := (x->>'w_lr')::numeric; wb numeric := (x->>'w_buzz')::numeric;
  i14 numeric := (x->>'i14')::numeric; d14 numeric := (x->>'d14')::numeric; pin numeric := (x->>'p_in')::numeric;
  pout numeric := d14 + coalesce((x->>'v14')::numeric, 0);
  t numeric; cp numeric;
begin
  t := 3 * wp + 2 * wr + 0.5 * wl + wf;
  cp := t / (t + 1);
  return jsonb_build_object(
    'vibe', public._alma5_curve(t, 11, 0.8),
    'blogger', case when t > 0 then least(99, round(150 * 3 * wp / t * cp))::int else 0 end,
    'replier', case when t > 0 then least(99, round(150 * 2 * wr / t * cp))::int else 0 end,
    'friendly', case when t > 0 then least(99, round(150 * (0.5 * wl + wf) / t * cp))::int else 0 end,
    'explorer', case when i14 > 0 then round(public._alma5_curve(least(d14, i14) / sqrt(i14), 3.2, 1.1) * i14 / (i14 + 4))::int else 0 end,
    'resonance', round(public._alma5_curve((wlr + 1.5 * 3.1) / (wp + 1.5), 3.1, 0.6) * wp / (wp + 0.5))::int,
    'buzz', round(public._alma5_curve((wb + 1.5 * 0.6) / (wp + 1.5), 0.6, 0.6) * (wp + wb) / (wp + wb + 0.5))::int,
    'reach', round(public._alma5_curve((pin + 5) / (pout + 5), 1, 1.2) * (pin + pout) / (pin + pout + 5))::int);
end $$;

create or replace function public._alma6_today() returns date language sql stable as $$ select public._alma_local(now())::date $$;

-- El dorso de cualquiera: en vivo, sin escribir nada.
create or replace function public.alma_public(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('stats', public._alma6_stats(public._alma6_sums(p_user, public._alma6_today())),
    'title', s.title, 'pins', coalesce(s.pins, '{}'), 'stale', false)
  from (select 1) one left join public.alma_state s on s.user_id = p_user
  where p_user is not null
$$;
create or replace function public.alma_refresh(p_user uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select public.alma_public(p_user)
$$;

-- Tu Alma: stats en vivo + títulos (todo con tus ≤ 30 filas y, para los de «un post con…», los posts desde el arranque).
create or replace function public.alma_me() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid(); d date := public._alma6_today(); x jsonb; s jsonb; wk jsonb := null; st public.alma_state;
  p jsonb; got text[]; streak int; mx record; n int;
begin
  if u is null then return null; end if;
  x := public._alma6_sums(u, d);
  s := public._alma6_stats(x);
  if exists (select 1 from public.alma_day where user_id = u and day <= d - 7) then
    wk := public._alma6_stats(public._alma6_sums(u, d - 7));
  end if;
  select coalesce(max(c), 0) into streak from (select count(*) c from (
    select day - (row_number() over (order by day))::int g from public.alma_day where user_id = u and posts > 0 and day > d - 30) z group by g) y;
  select coalesce(max(likes), 0) l, coalesce(max(replies), 0) r, coalesce(max(reps), 0) p into mx
    from public.feed_post_stats where a = u and created_at >= timestamptz '2026-12-12 00:00:00-03';

  p := jsonb_build_object(
    'feather-light', least(1, (x->>'posts')::int), 'mochi-heart', x->'favs_g', 'soft-glow', x->'likes_r', 'heaven-sent', x->'walls_d',
    'halo-chair', x->'notes_g', 'bunny-byte', x->'wrote', 'ghost-powerlines', least(1, (x->>'n3_days')::int), 'ink-witch', x->'posts',
    'hand-screen', streak, 'sketchbook-ghost', x->'posts_img', 'diary-leaker', x->'posts_long', 'doodle-demon', x->'notes_g',
    'color-thief', x->'reposts_g', 'fan-favorite', x->'favs_r', 'bear-monitor', x->'notes_r', 'night-owl', x->'night_days',
    'strawberry-milk', floor(60 * least(1, (x->>'liked')::numeric / 60, (x->>'walls_d')::numeric / 15)),
    'cable-angel', x->'replies', 'loose-line', x->'max_rep', 'chaos-gremlin', x->'max_posts', 'static-saint', x->'likes_g',
    'agent-of-chaos', x->'max_rp', 'last-online', x->'active_days', 'center-stage', x->'visits', 'hype-machine', x->'likes_r',
    'fallen-halo', x->'likers', 'glitch-angel', mx.l, 'hot-take', mx.p, 'party-starter', mx.r, 'black-lace', x->'wall_r',
    'velvet-ruin', x->'buzz', 'glitter-gremlin', x->'writers', 'insomnia', x->'n3_days',
    'pastel-menace', case when (s->>'friendly')::int >= 50 then (x->>'posts_design')::int else least((x->>'posts_design')::int, 24) end,
    'lurker', case when (x->>'posts')::int < 2 and (x->>'replies')::int <= 5 then (x->>'likes_g')::int else 0 end,
    'airplane-mode-heart', case when (x->>'posts')::int = 0 and (x->>'replies')::int = 0 then (x->>'likes_g')::int else 0 end,
    'museum-ghost', case when (x->>'posts')::int + (x->>'replies')::int <= 5 then (x->>'viewed')::int else 0 end,
    'nobody-knows', case when (x->>'visits')::int < 15 then (x->>'posts')::int else 0 end,
    'it-girl', case when (s->>'reach')::int >= 90 then (x->>'visits')::int else least((x->>'visits')::int, 2999) end,
    'digital-saint', floor(100 * least(1, (s->>'vibe')::numeric / 95, (s->>'explorer')::numeric / 90, (s->>'reach')::numeric / 50)));

  insert into public.alma_state (user_id, v4) values (u, true) on conflict (user_id) do nothing;
  select * into st from public.alma_state where user_id = u;
  select array_agg(key) into got from jsonb_each_text(public._alma5_needs()) where coalesce((p ->> key)::numeric, 0) >= value::numeric;
  got := array(select distinct t from unnest(coalesce(st.titles, '{}') || coalesce(got, '{}')) t);
  if cardinality(got) >= 30 and not ('afterglow' = any(got)) then got := got || 'afterglow'; end if;
  p := p || jsonb_build_object('afterglow', cardinality(got));
  if got is distinct from st.titles then
    update public.alma_state set titles = got where user_id = u returning * into st;
  end if;

  return jsonb_build_object('stats', s,
    'counts', jsonb_build_object('blogger', x->'posts', 'replier', x->'replies', 'friendly', (x->>'likes_g')::int + (x->>'favs_g')::int,
      'explorer', x->'people_out30', 'reach', x->'visits', 'resonance', (x->>'likes_r')::int + (x->>'reposts_r')::int, 'buzz', x->'buzz',
      'in', x->'people_in30', 'out', (x->>'people_out30')::int + (x->>'viewed')::int),
    'history', '[]'::jsonb, 'titles', to_jsonb(st.titles), 'progress', p, 'title', st.title, 'pins', to_jsonb(st.pins),
    'pinMax', case when public._alma4_pro(u) then 6 else 3 end, 'week', wk,
    'unseen', to_jsonb(array(select t from unnest(st.titles) t where not (t = any(coalesce(st.seen, '{}'))))));
end $$;

-- Limpieza diaria: las parejas de ayer y antes, y los días de más de 35 días.
do $$ begin
  perform cron.unschedule('alma-gc') where exists (select 1 from cron.job where jobname = 'alma-gc');
  perform cron.schedule('alma-gc', '17 7 * * *',
    $c$delete from public.alma_pairs where day < public._alma6_today(); delete from public.alma_day where day < public._alma6_today() - 35;$c$);
end $$;

-- Lo viejo y pesado, fuera.
drop function if exists public._alma4_tick(uuid, boolean);
drop function if exists public._alma4_refresh(uuid, boolean);
drop function if exists public._alma4_scale();
drop function if exists public._alma4_score(numeric, jsonb);

revoke all on function public._alma6_bump(uuid, date, jsonb), public._alma6_pair(uuid, uuid, smallint, date),
  public._alma6_meet(uuid, uuid, date, smallint, text, smallint, text), public._alma6_grant(uuid, text),
  public._alma6_sums(uuid, date) from public, anon, authenticated;
grant execute on function public.alma_public(uuid), public.alma_refresh(uuid) to anon, authenticated;
revoke all on function public.alma_me() from public, anon;
grant execute on function public.alma_me() to authenticated;

-- Empieza de 0 hoy para todos (los títulos ya se habían reiniciado; se limpian stats viejas guardadas).
update public.alma_state set stats = null, counts = '{}', progress = '{}', days = '{}', history = '[]', titles = '{}', seen = '{}',
  title = null, pins = '{}';
