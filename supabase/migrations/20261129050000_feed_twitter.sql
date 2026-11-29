-- Feed como Twitter (2026-11-29, pedido del usuario: "después de bajar un toque siempre te salen los mismos posts de
-- tus favoritos"; "los favoritos tienen prioridad pero una vez; una vez que recargas que no vuelvan a salir, a no ser
-- que el post esté subiendo mucho de comentarios y likes — un post de discusión"). APLICADA.
--   · Todo lo del Feed sale UNA vez (antes 3–4). Lo tuyo siempre.
--   · Un post ya visto vuelve solo si desde que lo viste sumó ≥ 3 interacciones de otros (likes, respuestas,
--     reposts): una discusión viva. Cuando deja de moverse, no vuelve más.
--   · Descubrimiento en TODAS las páginas: la app manda lo que ya mostró en esta visita (p_exclude) y cada tanda
--     trae otros. Nuevo (< 48 h, < 20 vistas) = vuelta de prueba; sin interacción a las 20 vistas deja de salir
--     (y desde las 10 vistas sin nada pesa menos); con interacción sube, y lo que se mueve en las últimas 6 h pesa
--     más (discusión). Hasta 72 h.
-- Funciones nuevas con otro nombre (my_feed_v6, feed_discover_v5, feed_discover_reposts_v3): las viejas quedan para
-- la versión anterior de la app mientras se despliega.

create index if not exists reposts_post_idx on public.reposts (post_id, created_at) where kind = 'post';
create index if not exists comment_likes_comment_at on public.comment_likes (comment_id, created_at);

create or replace function public.post_heat_since(p_post uuid, p_since timestamptz) returns int
language sql stable security definer set search_path = public as $$
  select (
    (select count(*) from public.comment_likes l join public.comments c on c.id = l.comment_id
       where l.comment_id = p_post and l.user_id <> c.author_user_id and l.created_at > p_since)
  + (select count(*) from public.comments r join public.comments c on c.id = r.parent_id
       where r.parent_id = p_post and r.author_user_id <> c.author_user_id and r.created_at > p_since)
  + (select count(*) from public.reposts rp where rp.kind = 'post' and rp.post_id = p_post and rp.created_at > p_since)
  )::int;
$$;
revoke all on function public.post_heat_since(uuid, timestamptz) from public, anon, authenticated;

create or replace function public.my_feed_v6(p_before timestamptz default null, p_limit int default 30)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() u),
  fav as (select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)),
  f as (select u from fav union select u from me where u is not null),
  adm as (select user_id u from public.feed_boost),
  v as (select k, n, at from public.feed_views where user_id = auth.uid())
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
  left join v on v.k = x.vk
  where not public.is_banned(x.actor)
    and (x.owner_id is null or not public.is_banned(x.owner_id))
    and (p_before is null or x.at < p_before)
    and (x.actor = (select u from me) or v.k is null
         or (x.post_id is not null and v.at > now() - interval '7 days' and public.post_heat_since(x.post_id, v.at) >= 3))
  order by x.at desc limit least(coalesce(p_limit, 30), 50);
$$;
grant execute on function public.my_feed_v6(timestamptz, int) to authenticated;

create or replace function public.feed_discover_v5(p_seed double precision default null, p_limit int default 12, p_exclude uuid[] default null)
returns table (id uuid, kind text, liked_by_favs bigint, score double precision)
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 12), 1), 30);
  ex uuid[] := coalesce((p_exclude)[1:300], '{}');
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (select fv.target_user_id u from public.favorites fv where fv.user_id = me),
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
      count(*) filter (where l.user_id in (select u from f)) favl,
      count(*) filter (where l.user_id <> i.a and l.created_at > now() - interval '6 hours') r6
    from public.comment_likes l join ids i on i.id = l.comment_id group by l.comment_id
  ),
  rpl as (
    select r.parent_id id, count(*) filter (where r.author_user_id <> i.a) replies,
      count(*) filter (where r.author_user_id <> i.a and r.created_at > now() - interval '6 hours') r6
    from public.comments r join ids i on i.id = r.parent_id group by r.parent_id
  ),
  rps as (
    select rp.post_id id, count(*) reps, count(*) filter (where rp.created_at > now() - interval '6 hours') r6
    from public.reposts rp join ids i on i.id = rp.post_id where rp.kind = 'post' group by rp.post_id
  ),
  im as (select s.post_id id, count(*) imp from public.feed_seen s join ids i on i.id = s.post_id group by s.post_id),
  cand as (
    select i.id, i.a, i.created_at, coalesce(lk.likes, 0) likes, coalesce(rpl.replies, 0) replies, coalesce(rps.reps, 0) reps,
      coalesce(lk.favl, 0) favl, coalesce(im.imp, 0) imp, coalesce(lk.r6, 0) + coalesce(rpl.r6, 0) + coalesce(rps.r6, 0) recent
    from ids i
    left join lk on lk.id = i.id left join rpl on rpl.id = i.id left join rps on rps.id = i.id left join im on im.id = i.id
    left join public.feed_views v on v.user_id = me and v.k = 'p:' || i.id
    where v.k is null or public.post_heat_since(i.id, v.at) >= 3
  ),
  sc as (
    select cand.*, extract(epoch from now() - cand.created_at) / 3600.0 age_h,
      (cand.likes + 2 * cand.replies + 3 * cand.reps + 4 * cand.favl)::double precision eng,
      (cand.likes + cand.replies + cand.reps) acts
    from cand
  ),
  k as (
    select sc.id, sc.a, sc.favl,
      case when sc.acts >= 2 and sc.imp >= 5 then 'rising'
           when sc.age_h < 48 and sc.imp < 20 then 'fresh' end kind,
      case when sc.acts >= 2 and sc.imp >= 5
             then ((sc.eng + 1.0) / (sc.imp + 5.0) * 10 + 1.5 * sc.recent) * power(0.5, sc.age_h / 12.0)
           else (1 + sc.eng) * power(0.5, sc.age_h / 6.0) * case when sc.acts = 0 and sc.imp >= 10 then 0.3 else 1 end end w
    from sc
  ),
  r as (select k.*, -ln(greatest(random(), 1e-9)) / greatest(k.w, 1e-9) rk from k where k.kind is not null),
  one as (select r.*, row_number() over (partition by r.a order by r.rk) rn from r),
  z as (select one.*, row_number() over (partition by one.kind order by one.rk) kr from one where one.rn = 1)
  select z.id, z.kind, z.favl, z.w::double precision from z where z.kr <= lim order by z.kind, z.rk;
end $$;
grant execute on function public.feed_discover_v5(double precision, int, uuid[]) to authenticated;

create or replace function public.feed_discover_reposts_v3(p_seed double precision default null, p_limit int default 8, p_exclude uuid[] default null)
returns table (kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 8), 1), 20);
  ex uuid[] := coalesce((p_exclude)[1:300], '{}');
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
      and not (r.user_id = any (ex))
      and not public.is_banned(r.user_id) and not public.is_banned(r.owner_id)
      and (r.kind = 'post' or (r.kind = 'resource'
        and not coalesce((select m.removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
        and public.resource_src_ok(r.owner_id, r.src)))
      and (r.kind <> 'post' or exists (select 1 from public.comments c where c.id = r.post_id))
      and not exists (select 1 from public.feed_views v where v.user_id = me
        and v.k = case when r.kind = 'post' then 'rp:' || r.user_id || ':' || r.post_id
                       else 'rr:' || r.user_id || ':' || r.owner_id || ':' || r.rkey end)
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
revoke execute on function public.feed_discover_reposts_v3(double precision, int, uuid[]) from anon;
grant execute on function public.feed_discover_reposts_v3(double precision, int, uuid[]) to authenticated;
