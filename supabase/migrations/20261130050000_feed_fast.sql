-- Feed más rápido (2026-11-30, "siento que el feed tarda más"): medido con una cuenta activa, lo de favoritos 669 ms,
-- descubrimiento 475 ms (540 de eso: "cuánto se vio a cada autor hoy", recalculado en cada Feed abierto).
--   · author_reach: esa cuenta, una vez cada 10 min para todos (pg_cron `author-reach`); feed_discover_v6 la lee.
--   · my_feed_v7: cada tipo (posts, reposts, imágenes, stickers nuevos) toma solo sus 300 más nuevos antes de juntar y
--     ordenar (antes juntaba todo lo que tus favoritos hicieron desde siempre para quedarse con 31). APLICADA.
create table if not exists public.author_reach (a uuid primary key, n bigint not null, at timestamptz not null default now());
alter table public.author_reach enable row level security;
create or replace function public.author_reach_refresh() returns void
language sql volatile security definer set search_path = public as $$
  with x as (
    select c.author_user_id a, count(*) n from public.feed_seen s join public.comments c on c.id = s.post_id
    where s.seen_at > now() - interval '24 hours' group by c.author_user_id
  ), up as (
    insert into public.author_reach (a, n, at) select a, n, now() from x
    on conflict (a) do update set n = excluded.n, at = excluded.at returning a
  )
  delete from public.author_reach r where r.a not in (select a from up);
$$;
revoke all on function public.author_reach_refresh() from public, anon, authenticated;
select public.author_reach_refresh();
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'author-reach';
    perform cron.schedule('author-reach', '*/10 * * * *', $c$select public.author_reach_refresh()$c$);
  end if;
end $$;

create or replace function public.feed_discover_v6(p_seed double precision default null, p_limit int default 12, p_exclude uuid[] default null)
returns table (id uuid, kind text, liked_by_favs bigint, score double precision, back boolean)
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 12), 1), 30);
  ex uuid[] := coalesce((p_exclude)[1:300], '{}');
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (select fv.target_user_id u from public.favorites fv where fv.user_id = me),
  circ as (select * from public.my_circle(me)),
  ids as (
    select c.id, c.author_user_id a, c.created_at
    from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id
      and c.created_at > now() - interval '72 hours'
      and not (c.id = any (ex))
      and c.author_user_id <> coalesce(me, '00000000-0000-0000-0000-000000000000'::uuid)
      and c.author_user_id not in (select u from f)
      and not public.is_banned(c.author_user_id)
  ),
  lk as (
    select l.comment_id id, count(*) filter (where l.user_id <> i.a) likes,
      count(*) filter (where l.user_id in (select circ.u from circ)) favl,
      count(*) filter (where l.user_id <> i.a and l.created_at > now() - interval '6 hours') r6
    from public.comment_likes l join ids i on i.id = l.comment_id group by l.comment_id
  ),
  rpl as (
    select r.parent_id id, count(*) filter (where r.author_user_id <> i.a) replies,
      count(*) filter (where r.author_user_id in (select circ.u from circ)) circr,
      count(*) filter (where r.author_user_id <> i.a and r.created_at > now() - interval '6 hours') r6
    from public.comments r join ids i on i.id = r.parent_id group by r.parent_id
  ),
  rps as (
    select rp.post_id id, count(*) reps, count(*) filter (where rp.created_at > now() - interval '6 hours') r6
    from public.reposts rp join ids i on i.id = rp.post_id where rp.kind = 'post' group by rp.post_id
  ),
  im as (select s.post_id id, count(*) imp from public.feed_seen s join ids i on i.id = s.post_id group by s.post_id),
  -- attention each author already got: everyone's in 24 h, mine in 3 days.
  ga as (select r.a, r.n from public.author_reach r where r.a in (select ids.a from ids)),
  mine as (
    select c.author_user_id a, count(*) n from public.feed_seen s join public.comments c on c.id = s.post_id
    where s.user_id = me and s.seen_at > now() - interval '3 days' group by c.author_user_id
  ),
  cand as (
    select i.id, i.a, i.created_at, coalesce(lk.likes, 0) likes, coalesce(rpl.replies, 0) replies, coalesce(rps.reps, 0) reps,
      coalesce(lk.favl, 0) + coalesce(rpl.circr, 0) favl, coalesce(im.imp, 0) imp,
      coalesce(lk.r6, 0) + coalesce(rpl.r6, 0) + coalesce(rps.r6, 0) recent,
      coalesce(ga.n, 0) gan, coalesce(mine.n, 0) myn, coalesce(cw.w, 0) aff, v.k is not null back
    from ids i
    left join lk on lk.id = i.id left join rpl on rpl.id = i.id left join rps on rps.id = i.id left join im on im.id = i.id
    left join ga on ga.a = i.a left join mine on mine.a = i.a left join circ cw on cw.u = i.a
    left join public.feed_views v on v.user_id = me and v.k = 'p:' || i.id
    where v.k is null or public.post_heat_since(i.id, v.at) >= 3 + 2 * (v.n - 1)
  ),
  sc as (
    select cand.*, extract(epoch from now() - cand.created_at) / 3600.0 age_h,
      (cand.likes + 3 * cand.replies + 3 * cand.reps + 4 * cand.favl)::double precision eng,
      (cand.likes + cand.replies + cand.reps) acts
    from cand
  ),
  k as (
    select sc.id, sc.a, sc.favl, sc.back,
      case when sc.acts >= 2 and sc.imp >= 5 then 'rising'
           when sc.age_h < 48 and sc.imp < 20 then 'fresh' end kind,
      (case when sc.acts >= 2 and sc.imp >= 5
             then ((sc.eng + 1.0) / (sc.imp + 5.0) * 10 + 1.5 * sc.recent) * power(0.5, sc.age_h / 12.0)
           else (1 + sc.eng) * power(0.5, sc.age_h / 6.0) * case when sc.acts = 0 and sc.imp >= 10 then 0.3 else 1 end end)
        * (1 + 0.5 * ln(1 + sc.aff))
        / (1 + sc.gan / 300.0)
        * power(0.6, least(sc.myn, 8)) w
    from sc
  ),
  r as (select k.*, -ln(greatest(random(), 1e-9)) / greatest(k.w, 1e-9) rk from k where k.kind is not null),
  one as (select r.*, row_number() over (partition by r.a order by r.rk) rn from r),
  z as (select one.*, row_number() over (partition by one.kind order by one.rk) kr from one where one.rn = 1)
  select z.id, z.kind, z.favl, z.w::double precision, z.back from z where z.kr <= lim order by z.kind, z.rk;
end $$;

create or replace function public.my_feed_v7(p_before timestamptz default null, p_limit int default 30)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean, back boolean)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() u),
  fav as (select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)),
  f as (select u from fav union select u from me where u is not null),
  adm as (select user_id u from public.feed_boost),
  v as (select k, n, at from public.feed_views where user_id = auth.uid()),
  p1 as (
    select 'post'::text kind, c.author_user_id actor, c.created_at at, c.id post_id, c.profile_user_id owner_id, null::text rkey, null::text src, true ok, 'p:' || c.id vk
    from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id
      and (p_before is null or c.created_at < p_before)
      and (c.author_user_id in (select u from f)
           or (c.author_user_id in (select u from adm) and public.admin_reach_ok(c.created_at) and c.created_at > now() - interval '3 days'))
    order by c.created_at desc limit 300),
  p2 as (
    select 'repost_post'::text, r.user_id, r.created_at, r.post_id, r.owner_id, null::text, null::text, true, 'rp:' || r.user_id || ':' || r.post_id
    from public.reposts r where r.kind = 'post' and (p_before is null or r.created_at < p_before)
      and (r.user_id in (select u from f)
           or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at) and r.created_at > now() - interval '3 days'))
    order by r.created_at desc limit 300),
  p3 as (
    select 'repost_resource'::text, r.user_id, r.created_at, null::uuid, r.owner_id, r.rkey, r.src,
        (not coalesce((select removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
         and public.resource_src_ok(r.owner_id, r.src)),
        'rr:' || r.user_id || ':' || r.owner_id || ':' || r.rkey
    from public.reposts r where r.kind = 'resource' and (p_before is null or r.created_at < p_before)
      and (r.user_id in (select u from f)
           or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at) and r.created_at > now() - interval '3 days'))
    order by r.created_at desc limit 300),
  p4 as (
    select 'new_resource'::text, e.owner_id, e.created_at, null::uuid, e.owner_id, e.rkey, e.src, true, 'nr:' || e.owner_id || ':' || e.rkey
    from public.resource_events e where not e.backfill and e.owner_id in (select u from f) and (p_before is null or e.created_at < p_before)
      and not public.resource_blocked(e.owner_id, e.rkey) and public.resource_src_ok(e.owner_id, e.src)
    order by e.created_at desc limit 300)
  select x.kind, x.actor, x.at, x.post_id, x.owner_id, x.rkey, x.src, x.ok, v.k is not null from (
    select * from p1 union all select * from p2 union all select * from p3 union all select * from p4
  ) x (kind, actor, at, post_id, owner_id, rkey, src, ok, vk)
  left join v on v.k = x.vk
  where not public.is_banned(x.actor)
    and (x.owner_id is null or not public.is_banned(x.owner_id))
    and (v.k is null
         or (x.post_id is not null and v.at > now() - interval '7 days'
             and public.post_heat_since(x.post_id, v.at) >= 3 + 2 * (v.n - 1)))
  order by x.at desc limit least(coalesce(p_limit, 30), 50);
$$;
