-- Feed v3 (2026-11-28, pedido del usuario: "que lo que postee la gente tenga más
-- visibilidad, que salgan posts random, que los que interactúan lleguen a más
-- personas, con prioridad a tus favoritos pero rotando").
--
--   feed_seen       quién vio qué post (una fila por persona y post; 7 días).
--                   Sirve para medir el alcance de cada post y para no repetir.
--   feed_mark_seen  el Feed avisa qué posts se vieron en pantalla.
--   feed_discover   los posts de descubrimiento (gente que NO está en tus favoritos):
--     · 'fresh'  — vuelta de prueba: todo post de las últimas 48 h que vieron menos
--                  de 20 personas, aunque no tenga ni un like;
--     · 'rising' — en subida: interacción POR VISTA (likes + 2·respuestas +
--                  3·reposts + 4·likes de tus favoritos, sobre las vistas), que
--                  se reduce a la mitad cada 24 h. Una cuenta chica con buena
--                  respuesta le gana a una grande con mucha vista y poco like.
--   Sorteo ponderado nuevo en cada visita (p_seed), un solo post por persona,
--   nunca lo que viste en los últimos 3 días.

create table if not exists public.feed_seen (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.comments(id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists feed_seen_post on public.feed_seen (post_id);
create index if not exists feed_seen_at on public.feed_seen (seen_at);
alter table public.feed_seen enable row level security;
-- Sin policies: solo se toca por las funciones de abajo.

create or replace function public.feed_mark_seen(p_ids uuid[]) returns void
language sql volatile security definer set search_path = public as $$
  insert into public.feed_seen (user_id, post_id)
  select auth.uid(), x from unnest((p_ids)[1:60]) x
  where auth.uid() is not null
    and exists (select 1 from public.comments c where c.id = x and c.parent_id is null and c.author_user_id <> auth.uid())
  on conflict (user_id, post_id) do update set seen_at = now();
$$;
grant execute on function public.feed_mark_seen(uuid[]) to authenticated;

create or replace function public.feed_discover(p_seed double precision default null, p_limit int default 12)
returns table (id uuid, kind text, liked_by_favs bigint, score double precision)
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 12), 1), 30);
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (select fv.target_user_id u from public.favorites fv where fv.user_id = me),
  cand as (
    select c.id, c.author_user_id a, c.created_at,
      (select count(*) from public.comment_likes l where l.comment_id = c.id) likes,
      (select count(*) from public.comments r where r.parent_id = c.id) replies,
      (select count(*) from public.reposts rp where rp.kind = 'post' and rp.post_id = c.id) reps,
      (select count(*) from public.comment_likes l where l.comment_id = c.id and l.user_id in (select u from f)) favl,
      (select count(*) from public.feed_seen s where s.post_id = c.id) imp
    from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id
      and c.created_at > now() - interval '7 days'
      and c.author_user_id <> coalesce(me, '00000000-0000-0000-0000-000000000000'::uuid)
      and c.author_user_id not in (select u from f)
      and not public.is_banned(c.author_user_id)
      and not exists (select 1 from public.feed_seen s where s.user_id = me and s.post_id = c.id and s.seen_at > now() - interval '3 days')
  ),
  sc as (
    select cand.*, extract(epoch from now() - cand.created_at) / 3600.0 age_h,
      (cand.likes + 2 * cand.replies + 3 * cand.reps + 4 * cand.favl)::double precision eng
    from cand
  ),
  k as (
    select sc.id, sc.a, sc.favl,
      case when sc.age_h <= 48 and sc.imp < 20 then 'fresh' when sc.eng >= 1 then 'rising' end kind,
      case when sc.age_h <= 48 and sc.imp < 20 then (1 + 2 * exp(-sc.age_h / 12.0)) * (1 + sc.eng)
           else (sc.eng + 1.0) / (sc.imp + 5.0) * power(0.5, sc.age_h / 24.0) * 10 end w
    from sc
  ),
  r as (select k.*, -ln(greatest(random(), 1e-9)) / greatest(k.w, 1e-6) rk from k where k.kind is not null),
  one as (select r.*, row_number() over (partition by r.a order by r.rk) rn from r),
  z as (select one.*, row_number() over (partition by one.kind order by one.rk) kr from one where one.rn = 1)
  select z.id, z.kind, z.favl, z.w from z where z.kr <= lim order by z.kind, z.rk;
end $$;
grant execute on function public.feed_discover(double precision, int) to authenticated;

-- Alcance de los posts (panel de admin › Comunidad).
create or replace function public.admin_feed_reach() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.admin_guard();
  with p as (
    select c.id, (select count(*) from public.feed_seen s where s.post_id = c.id) imp
    from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id and c.created_at > now() - interval '7 days'
  )
  select jsonb_build_object(
    'posts_7d', (select count(*) from p),
    'reached', (select count(*) from p where imp > 0),
    'trial_done', (select count(*) from p where imp >= 20),
    'avg_views', (select round(avg(imp), 1) from p),
    'median_views', (select percentile_cont(0.5) within group (order by imp) from p),
    'views_7d', (select count(*) from public.feed_seen where seen_at > now() - interval '7 days'),
    'viewers_7d', (select count(distinct user_id) from public.feed_seen where seen_at > now() - interval '7 days')
  ) into r;
  return r;
end $$;
grant execute on function public.admin_feed_reach() to authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'feed-seen-gc';
    perform cron.schedule('feed-seen-gc', '23 8 * * *', $c$delete from public.feed_seen where seen_at < now() - interval '7 days'$c$);
  end if;
end $$;
