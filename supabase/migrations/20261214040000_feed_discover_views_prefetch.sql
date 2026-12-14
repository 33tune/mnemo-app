-- Feed › Descubrir: vistas del usuario leídas de una vez (2026-12-14, aplicada en producción).
-- feed_discover_v6 y feed_discover_reposts_v3 buscaban en feed_views (1,4 M filas) una fila por candidato
-- (~3.800 posts de 72 h / ~3.000 reposts de 48 h): miles de búsquedas sueltas en el índice por cada carga del Feed.
-- Ahora leen en un solo rango del índice (user_id, k) las vistas de ese tipo ('p:' o 'rp:'/'rr:') y hacen Hash Join.
-- Mismo resultado (misma lógica, mismas columnas); solo cambia cómo se buscan las vistas.
-- Medido con el usuario con más vistas (16 mil) y la misma semilla: ver CLAUDE.md › Optimización 2026-12-14.
-- Además (fuera de esta migración, por CONCURRENTLY): índice reposts_created_at_idx (los reposts de 48 h recorrían
-- entero el índice reposts_owner_at).
-- Revertir: volver a aplicar las definiciones anteriores (20261128234232_feed_discover_reposts y feed_twitter_v6_window /
-- las que estén en producción antes de esta migración); el índice: drop index concurrently public.reposts_created_at_idx.

set local lock_timeout = '3s';

create or replace function public.feed_discover_v6(p_seed double precision default null::double precision, p_limit integer default 12, p_exclude uuid[] default null::uuid[])
 returns table(id uuid, kind text, liked_by_favs bigint, score double precision, back boolean)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 12), 1), 30);
  ex uuid[] := coalesce((p_exclude)[1:300], '{}');
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (select fv.target_user_id u from public.favorites fv where fv.user_id = me),
  circ as (select * from public.my_circle(me)),
  -- Vistas de posts del usuario en un solo rango del índice ('p:' .. 'p;'), en vez de una búsqueda por candidato.
  vp as materialized (select v.k, v.n, v.at from public.feed_views v where v.user_id = me and v.k >= 'p:' and v.k < 'p;'),
  ids as (
    select s.* from public.feed_post_stats s
    where s.created_at > now() - interval '72 hours' and not (s.id = any (ex))
      and s.a <> coalesce(me, '00000000-0000-0000-0000-000000000000'::uuid)
      and not exists (select 1 from f where f.u = s.a)
  ),
  fl as (select l.comment_id id, count(*) n from public.comment_likes l
         where l.user_id in (select circ.u from circ) and l.created_at > now() - interval '72 hours' group by 1),
  fr as (select r.parent_id id, count(*) n from public.comments r
         where r.author_user_id in (select circ.u from circ) and r.parent_id is not null and r.created_at > now() - interval '72 hours' group by 1),
  mine as (
    select c.author_user_id a, count(*) n from public.feed_seen s join public.comments c on c.id = s.post_id
    where s.user_id = me and s.seen_at > now() - interval '3 days' group by c.author_user_id
  ),
  cand as (
    select i.id, i.a, i.created_at, i.likes, i.replies, i.reps, coalesce(fl.n, 0) + coalesce(fr.n, 0) favl, i.imp, i.recent,
      i.gan gan, coalesce(mine.n, 0) myn, coalesce(cw.w, 0) aff, v.k is not null back, i.pro
    from ids i
    left join fl on fl.id = i.id left join fr on fr.id = i.id
    left join mine on mine.a = i.a left join circ cw on cw.u = i.a
    left join vp v on v.k = 'p:' || i.id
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
           when sc.age_h < 48 and sc.imp < case when sc.pro then 30 else 20 end then 'fresh' end kind,
      (case when sc.acts >= 2 and sc.imp >= 5
             then ((sc.eng + 1.0) / (sc.imp + 5.0) * 10 + 1.5 * sc.recent) * power(0.5, sc.age_h / 12.0)
           else (1 + sc.eng) * power(0.5, sc.age_h / 6.0) * case when sc.acts = 0 and sc.imp >= 10 then 0.3 else 1 end end)
        * (1 + 0.5 * ln(1 + sc.aff)) / (1 + sc.gan / 300.0)
        * power(0.6, least(sc.myn, 8)) * case when sc.pro then 1.5 else 1 end w
    from sc
  ),
  r as (select k.*, -ln(greatest(random(), 1e-9)) / greatest(k.w, 1e-9) rk from k where k.kind is not null),
  one as (select r.*, row_number() over (partition by r.a order by r.rk) rn from r),
  z as (select one.*, row_number() over (partition by one.kind order by one.rk) kr from one where one.rn = 1)
  select z.id, z.kind, z.favl::bigint, z.w::double precision, z.back from z where z.kr <= lim order by z.kind, z.rk;
end $function$;

create or replace function public.feed_discover_reposts_v3(p_seed double precision default null::double precision, p_limit integer default 8, p_exclude uuid[] default null::uuid[])
 returns table(kind text, actor uuid, at timestamp with time zone, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
  -- Vistas de reposts del usuario ('rp:' y 'rr:') en un solo rango del índice, en vez de una búsqueda por candidato.
  vv as materialized (select v.k from public.feed_views v where v.user_id = me and v.k >= 'r' and v.k < 's'),
  cand as (
    select r.user_id a, r.created_at, r.kind k, r.post_id, r.owner_id, r.rkey, r.src
    from public.reposts r
    left join vv on vv.k = case when r.kind = 'post' then 'rp:' || r.user_id || ':' || r.post_id
                                else 'rr:' || r.user_id || ':' || r.owner_id || ':' || r.rkey end
    where r.created_at > now() - interval '48 hours'
      and vv.k is null
      and r.user_id not in (select u from f)
      and not (r.user_id = any (ex))
      and not public.is_banned(r.user_id) and not public.is_banned(r.owner_id)
      and (r.kind = 'post' or (r.kind = 'resource'
        and not coalesce((select m.removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
        and public.resource_src_ok(r.owner_id, r.src)))
      and (r.kind <> 'post' or exists (select 1 from public.comments c where c.id = r.post_id))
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
end $function$;
