-- Feed v4 (2026-11-28, pedido del usuario):
--   · lo que subo yo también sale en mi Feed;
--   · lo nuevo manda: el peso de un post se reduce a la mitad cada 6 h;
--   · "en subida" solo si es de las últimas 48 h y lo movieron ≥ 2 interacciones de otros;
--   · una imagen que el dueño borró sigue en el Feed / Fragmentos como "Imagen borrada" (ok = false).
--   · admin: los reposts de imágenes, con la imagen.

create or replace function public.my_feed_v4(p_before timestamptz default null, p_limit int default 30)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)
    union select auth.uid() where auth.uid() is not null
  )
  select * from (
    select 'post'::text, c.author_user_id, c.created_at, c.id, c.profile_user_id, null::text, null::text, true
      from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id and c.author_user_id in (select u from f)
    union all
    select 'repost_post', r.user_id, r.created_at, r.post_id, r.owner_id, null, null, true
      from public.reposts r where r.kind = 'post' and r.user_id in (select u from f)
    union all
    select 'repost_resource', r.user_id, r.created_at, null, r.owner_id, r.rkey, r.src,
        (not coalesce((select removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
         and public.resource_src_ok(r.owner_id, r.src))
      from public.reposts r where r.kind = 'resource' and r.user_id in (select u from f)
    union all
    select 'new_resource', e.owner_id, e.created_at, null, e.owner_id, e.rkey, e.src, true
      from public.resource_events e where not e.backfill and e.owner_id in (select u from f)
        and not public.resource_blocked(e.owner_id, e.rkey) and public.resource_src_ok(e.owner_id, e.src)
  ) x (kind, actor, at, post_id, owner_id, rkey, src, ok)
  where not public.is_banned(x.actor)
    and (x.owner_id is null or not public.is_banned(x.owner_id))
    and (p_before is null or x.at < p_before)
  order by x.at desc limit least(coalesce(p_limit, 30), 50);
$$;
grant execute on function public.my_feed_v4(timestamptz, int) to authenticated;

-- A card's reposted pictures, also the ones whose owner took them out (ok = false).
create or replace function public.reposts_of_v2(p_user uuid, p_before timestamptz default null, p_limit int default 30)
returns table (id uuid, owner_id uuid, rkey text, src text, created_at timestamptz, ok boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.owner_id, r.rkey, r.src, r.created_at,
    (not coalesce((select removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
     and public.resource_src_ok(r.owner_id, r.src))
  from public.reposts r
  where r.user_id = p_user and r.kind = 'resource'
    and not public.is_banned(r.user_id) and not public.is_banned(r.owner_id)
    and (p_before is null or r.created_at < p_before)
  order by r.created_at desc limit least(coalesce(p_limit, 30), 60);
$$;
grant execute on function public.reposts_of_v2(uuid, timestamptz, int) to anon, authenticated;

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
      and not exists (select 1 from public.feed_seen s where s.user_id = me and s.post_id = c.id and s.seen_at > now() - interval '3 days')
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

-- Admin › Comunidad: the latest picture reposts and the most reposted pictures.
create or replace function public.admin_resource_reposts(p_limit int default 60)
returns table (at timestamptz, who text, owner text, owner_id uuid, rkey text, src text, ok boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select r.created_at, public.admin_handle(r.user_id), public.admin_handle(r.owner_id), r.owner_id, r.rkey, r.src,
    (not coalesce((select removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
     and public.resource_src_ok(r.owner_id, r.src))
  from public.reposts r where r.kind = 'resource'
  order by r.created_at desc limit least(coalesce(p_limit, 60), 200);
end $$;
grant execute on function public.admin_resource_reposts(int) to authenticated;

create or replace function public.admin_top_resources(p_days int default 7, p_limit int default 24)
returns table (owner text, owner_id uuid, rkey text, src text, reposts bigint, likes bigint, views int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select public.admin_handle(x.owner_id), x.owner_id, x.rkey, max(x.src), count(*)::bigint,
    (select count(*) from public.resource_likes l where l.owner_id = x.owner_id and l.rkey = x.rkey)::bigint,
    coalesce((select e.views from public.resource_events e where e.owner_id = x.owner_id and e.rkey = x.rkey), 0)
  from public.reposts x
  where x.kind = 'resource' and x.created_at > now() - make_interval(days => greatest(coalesce(p_days, 7), 1))
  group by x.owner_id, x.rkey
  order by count(*) desc limit least(coalesce(p_limit, 24), 100);
end $$;
grant execute on function public.admin_top_resources(int, int) to authenticated;

create or replace function public.admin_attach_posts(p_limit int default 40)
returns table (at timestamptz, who text, body text, owner text, src text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select c.created_at, public.admin_handle(c.author_user_id), c.body, public.admin_handle((c.attach->>'o')::uuid), c.attach->>'s'
  from public.comments c where c.attach is not null
  order by c.created_at desc limit least(coalesce(p_limit, 40), 200);
end $$;
grant execute on function public.admin_attach_posts(int) to authenticated;
