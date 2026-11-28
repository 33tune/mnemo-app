-- Feed: lo mismo no sale siempre (2026-11-28, pedido del usuario: "si te sale un post, lo abrís y te vuelve a
-- salir el mismo; que salga 3 o 4 veces por persona y listo, dándole prioridad a los que tenés en favoritos").
--   · feed_views: cuántas veces vio cada persona cada cosa del Feed (una vez por visita al Feed, si estuvo ≥ 50 % en
--     pantalla 0,7 s). Claves: p:<post> · rp:<quien>:<post> · rr:<quien>:<dueño>:<recurso> · nr:<dueño>:<recurso>.
--   · Lo de tus favoritos deja de salir a las 4 vistas; lo de los demás (descubrimiento y la visibilidad de @nico)
--     a las 3. Lo tuyo nunca se esconde.
--   · feed_mark_views suma las vistas y sigue anotando feed_seen (alcance y "Nuevo" de feed_discover).

create table if not exists public.feed_views (
  user_id uuid not null references auth.users(id) on delete cascade,
  k text not null check (char_length(k) <= 200),
  n int not null default 1,
  at timestamptz not null default now(),
  primary key (user_id, k)
);
create index if not exists feed_views_at on public.feed_views (at);
alter table public.feed_views enable row level security;
-- Sin policies: solo por las funciones de abajo.

create or replace function public.feed_mark_views(p_keys text[]) returns void
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return; end if;
  insert into public.feed_views (user_id, k)
  select me, x from (select distinct x from unnest((p_keys)[1:80]) x where x ~ '^(p|rp|rr|nr):[A-Za-z0-9:_-]{1,190}$') q
  on conflict (user_id, k) do update set n = public.feed_views.n + 1, at = now();
  -- posts: also the reach table feed_discover reads.
  insert into public.feed_seen (user_id, post_id)
  select me, pid from (
    select distinct (regexp_match(x, '([0-9a-f-]{36})$'))[1]::uuid pid
    from unnest((p_keys)[1:80]) x where x ~ '^(p|rp):' and x ~ '[0-9a-f-]{36}$'
  ) q
  where exists (select 1 from public.comments c where c.id = q.pid and c.parent_id is null and c.author_user_id <> me)
  on conflict (user_id, post_id) do update set seen_at = now();
end $$;
grant execute on function public.feed_mark_views(text[]) to authenticated;

-- my_feed_v4 + the view cap.
create or replace function public.my_feed_v5(p_before timestamptz default null, p_limit int default 30)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() u),
  fav as (select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)),
  f as (select u from fav union select u from me where u is not null),
  adm as (select user_id u from public.feed_boost),
  v as (select k, n from public.feed_views where user_id = auth.uid())
  select x.kind, x.actor, x.at, x.post_id, x.owner_id, x.rkey, x.src, x.ok from (
    select 'post'::text, c.author_user_id, c.created_at, c.id, c.profile_user_id, null::text, null::text, true, 'p:' || c.id
      from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id
        and (c.author_user_id in (select u from f)
             or (c.author_user_id in (select u from adm) and public.admin_reach_ok(c.created_at) and c.created_at > now() - interval '3 days'))
    union all
    select 'repost_post', r.user_id, r.created_at, r.post_id, r.owner_id, null, null, true, 'rp:' || r.user_id || ':' || r.post_id
      from public.reposts r where r.kind = 'post'
        and (r.user_id in (select u from f)
             or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at) and r.created_at > now() - interval '3 days'))
    union all
    select 'repost_resource', r.user_id, r.created_at, null, r.owner_id, r.rkey, r.src,
        (not coalesce((select removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
         and public.resource_src_ok(r.owner_id, r.src)),
        'rr:' || r.user_id || ':' || r.owner_id || ':' || r.rkey
      from public.reposts r where r.kind = 'resource'
        and (r.user_id in (select u from f)
             or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at) and r.created_at > now() - interval '3 days'))
    union all
    select 'new_resource', e.owner_id, e.created_at, null, e.owner_id, e.rkey, e.src, true, 'nr:' || e.owner_id || ':' || e.rkey
      from public.resource_events e where not e.backfill and e.owner_id in (select u from f)
        and not public.resource_blocked(e.owner_id, e.rkey) and public.resource_src_ok(e.owner_id, e.src)
  ) x (kind, actor, at, post_id, owner_id, rkey, src, ok, vk)
  where not public.is_banned(x.actor)
    and (x.owner_id is null or not public.is_banned(x.owner_id))
    and (p_before is null or x.at < p_before)
    and (x.actor = (select u from me)
         or coalesce((select v.n from v where v.k = x.vk), 0) < case when x.actor in (select u from fav) then 4 else 3 end)
  order by x.at desc limit least(coalesce(p_limit, 30), 50);
$$;
grant execute on function public.my_feed_v5(timestamptz, int) to authenticated;

-- feed_discover: a post can come back until it was seen 3 times (before: never again once seen).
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
      (select count(*) from public.comment_likes l where l.comment_id = c.id and l.user_id <> c.author_user_id) likes,
      (select count(*) from public.comments r where r.parent_id = c.id and r.author_user_id <> c.author_user_id) replies,
      (select count(*) from public.reposts rp where rp.kind = 'post' and rp.post_id = c.id) reps,
      (select count(*) from public.comment_likes l where l.comment_id = c.id and l.user_id in (select u from f)) favl,
      (select count(*) from public.feed_seen s where s.post_id = c.id) imp
    from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id
      and c.created_at > now() - interval '48 hours'
      and c.author_user_id <> coalesce(me, '00000000-0000-0000-0000-000000000000'::uuid)
      and c.author_user_id not in (select u from f)
      and not public.is_banned(c.author_user_id)
      and coalesce((select v.n from public.feed_views v where v.user_id = me and v.k = 'p:' || c.id), 0) < 3
  ),
  sc as (
    select cand.*, extract(epoch from now() - cand.created_at) / 3600.0 age_h,
      (cand.likes + 2 * cand.replies + 3 * cand.reps + 4 * cand.favl)::double precision eng,
      (cand.likes + cand.replies + cand.reps) acts
    from cand
  ),
  k as (
    select sc.id, sc.a, sc.favl,
      case when sc.acts >= 2 and sc.imp >= 5 then 'rising' when sc.imp < 20 then 'fresh' end kind,
      case when sc.acts >= 2 and sc.imp >= 5 then (sc.eng + 1.0) / (sc.imp + 5.0) * 10 * power(0.5, sc.age_h / 6.0)
           else (1 + sc.eng) * power(0.5, sc.age_h / 6.0) end w
    from sc
  ),
  r as (select k.*, -ln(greatest(random(), 1e-9)) / greatest(k.w, 1e-9) rk from k where k.kind is not null),
  one as (select r.*, row_number() over (partition by r.a order by r.rk) rn from r),
  z as (select one.*, row_number() over (partition by one.kind order by one.rk) kr from one where one.rn = 1)
  select z.id, z.kind, z.favl, z.w::double precision from z where z.kr <= lim order by z.kind, z.rk;
end $$;

-- feed_discover_reposts: same cap (3 views).
create or replace function public.feed_discover_reposts(p_seed double precision default null, p_limit int default 8)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 8), 1), 20);
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (
    select fv.target_user_id u from public.favorites fv where fv.user_id = me and not coalesce(fv.hidden, false)
    union select me where me is not null
    union select b.user_id from public.feed_boost b
  ),
  cand as (
    select r.user_id a, r.created_at, r.kind k, r.post_id, r.owner_id, r.rkey, r.src
    from public.reposts r
    where r.created_at > now() - interval '48 hours'
      and r.user_id not in (select u from f)
      and not public.is_banned(r.user_id) and not public.is_banned(r.owner_id)
      and (r.kind = 'post' or (r.kind = 'resource'
        and not coalesce((select m.removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
        and public.resource_src_ok(r.owner_id, r.src)))
      and (r.kind <> 'post' or exists (select 1 from public.comments c where c.id = r.post_id))
      and coalesce((select v.n from public.feed_views v where v.user_id = me
        and v.k = case when r.kind = 'post' then 'rp:' || r.user_id || ':' || r.post_id
                       else 'rr:' || r.user_id || ':' || r.owner_id || ':' || r.rkey end), 0) < 3
  ),
  pick as (
    select distinct on (cand.a) cand.a, cand.created_at last_at,
      -ln(greatest(random(), 1e-9)) / greatest(power(0.5, extract(epoch from now() - cand.created_at) / 3600.0 / 6.0), 1e-9) rk
    from cand order by cand.a, cand.created_at desc
  ),
  chosen as (select pick.a from pick order by pick.rk limit lim)
  select case when c.k = 'post' then 'repost_post' else 'repost_resource' end, c.a, c.created_at, c.post_id, c.owner_id,
    case when c.k = 'post' then null else c.rkey end, case when c.k = 'post' then null else c.src end, true
  from cand c join pick p on p.a = c.a
  where c.a in (select chosen.a from chosen) and c.created_at > p.last_at - interval '30 minutes'
  order by c.created_at desc
  limit lim * 8;
end $$;

-- Views are kept 30 days (older favorites' things would come back otherwise).
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'feed-views-gc';
    perform cron.schedule('feed-views-gc', '41 6 * * *', $c$delete from public.feed_views where at < now() - interval '30 days'$c$);
  end if;
end $$;
