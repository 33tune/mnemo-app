-- Feed · Fase 1 (2026-12-16, con OK del usuario). Solo agrega: las funciones viejas (my_feed_v7,
-- feed_discover_reposts_v3, feed_discover_v6) quedan igual y la app cae a ellas si las nuevas fallan.
-- Volver atrás: docs/feed-fase1/rollback.sql.
--
-- 1) Un post se ve una vez, venga por donde venga: antes cada repost contaba aparte ('rp:<quien>:<post>'), así que el
--    mismo post volvía por cada persona que lo reposteaba (33,5% de las vistas de posts eran repetidas; máx. 41).
--    Ahora "ya visto" = feed_seen (cualquier camino, 7 días) o la clave 'p:' (30 días).
-- 2) Una imagen se ve una vez cada 3 días: feed_mark_views guarda además 'ri:<dueño>:<imagen>' al ver un repost o una
--    imagen nueva, y el Feed la saltea (antes: 260 imágenes = 12 mil vistas, la misma hasta 18 veces).
-- 3) Si una imagen sigue en la sala del dueño se guarda en reposts.src_ok / resource_events.src_ok (antes se leía el
--    JSON entero de la sala por cada imagen en cada carga: 245 de 268 ms de my_feed_v7). Lo revisa el cron de cada
--    10 min (feed-post-stats): filas nuevas, dueños que guardaron su sala hace poco y una rueda de las recientes.
--    Si está en null, se calcula en el momento como antes.

alter table public.reposts add column if not exists src_ok boolean, add column if not exists src_checked_at timestamptz;
alter table public.resource_events add column if not exists src_ok boolean, add column if not exists src_checked_at timestamptz;

-- ── Revisión de imágenes (la llama el cron feed-post-stats; nunca hace fallar al cron) ──
create or replace function public.feed_src_ok_refresh(p_max int default 150) returns int
language plpgsql security definer set search_path = public as $$
declare n1 int := 0; n2 int := 0;
begin
  begin
    with own as (select distinct c.user_id u from public.canvases c where c.type = 'space' and c.updated_at > now() - interval '15 minutes'),
    t as (
      select r.id from public.reposts r
      where r.kind = 'resource' and (r.src_ok is null or r.created_at > now() - interval '48 hours' or r.owner_id in (select u from own))
      order by (r.src_ok is null) desc, (r.owner_id in (select u from own)) desc, r.src_checked_at nulls first
      limit greatest(1, least(p_max, 2000)))
    update public.reposts r set src_ok = public.resource_src_ok(r.owner_id, r.src), src_checked_at = now()
    from t where r.id = t.id;
    get diagnostics n1 = row_count;

    with own as (select distinct c.user_id u from public.canvases c where c.type = 'space' and c.updated_at > now() - interval '15 minutes'),
    t as (
      select e.owner_id, e.rkey from public.resource_events e
      where not e.backfill and (e.src_ok is null or e.created_at > now() - interval '7 days' or e.owner_id in (select u from own))
      order by (e.src_ok is null) desc, (e.owner_id in (select u from own)) desc, e.src_checked_at nulls first
      limit greatest(1, least(p_max, 2000)))
    update public.resource_events e set src_ok = public.resource_src_ok(e.owner_id, e.src), src_checked_at = now()
    from t where e.owner_id = t.owner_id and e.rkey = t.rkey;
    get diagnostics n2 = row_count;
  exception when others then
    return -1;  -- nunca tirar abajo el cron de estadísticas del Feed
  end;
  return n1 + n2;
end $$;
revoke all on function public.feed_src_ok_refresh(int) from public, anon, authenticated;

-- ── Vistas: además de la clave de cada repost, una por imagen ('ri:') ──
create or replace function public.feed_mark_views(p_keys text[]) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  if me is null then return; end if;
  insert into public.feed_views (user_id, k)
  select me, x from (select distinct x from unnest((p_keys)[1:80]) x where x ~ '^(p|rp|rr|nr):[A-Za-z0-9:_-]{1,190}$') q
  on conflict (user_id, k) do update set n = public.feed_views.n + 1, at = now();
  -- Fase 1: la imagen en sí, venga de quien venga ('rr:<quien>:<dueño>:<imagen>' o 'nr:<dueño>:<imagen>').
  insert into public.feed_views (user_id, k)
  select me, 'ri:' || m[1] || ':' || m[2] from (
    select distinct coalesce(regexp_match(x, '^rr:[^:]+:([^:]+):(.+)$'), regexp_match(x, '^nr:([^:]+):(.+)$')) m
    from unnest((p_keys)[1:80]) x where x ~ '^(rr|nr):[A-Za-z0-9:_-]{1,190}$'
  ) q where m is not null
  on conflict (user_id, k) do update set n = public.feed_views.n + 1, at = now();
  -- posts: also the reach table feed_discover reads. Una vista nueva (fila nueva) suma 1 al contador del post.
  with ins as (
    insert into public.feed_seen (user_id, post_id)
    select me, pid from (
      select distinct (regexp_match(x, '([0-9a-f-]{36})$'))[1]::uuid pid
      from unnest((p_keys)[1:80]) x where x ~ '^(p|rp):' and x ~ '[0-9a-f-]{36}$'
    ) q
    where exists (select 1 from public.comments c where c.id = q.pid and c.parent_id is null and c.author_user_id <> me)
    on conflict (user_id, post_id) do update set seen_at = now()
    returning post_id, (xmax = 0) fresh
  )
  insert into public.feed_post_imp (post_id, n)
  select post_id, count(*) from ins where fresh group by post_id
  on conflict (post_id) do update set n = public.feed_post_imp.n + excluded.n;
end $function$;

-- ── my_feed_v8 = my_feed_v7 + "ya visto" por post e imagen + src_ok guardado ──
create or replace function public.my_feed_v8(p_before timestamptz default null, p_limit int default 30)
returns table(kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean, back boolean)
language sql stable security definer set search_path to 'public' as $function$
  with me as (select auth.uid() u),
  fav as (select target_user_id u from public.favorites where user_id = auth.uid() and not coalesce(hidden, false)),
  f as (select u from fav union select u from me where u is not null),
  adm as (select user_id u from public.feed_boost),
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
         and coalesce(r.src_ok, public.resource_src_ok(r.owner_id, r.src))),
        'rr:' || r.user_id || ':' || r.owner_id || ':' || r.rkey
    from public.reposts r where r.kind = 'resource' and (p_before is null or r.created_at < p_before)
      and (r.user_id in (select u from f)
           or (r.user_id in (select u from adm) and public.admin_reach_ok(r.created_at) and r.created_at > now() - interval '3 days'))
    order by r.created_at desc limit 300),
  p4 as (
    select 'new_resource'::text, e.owner_id, e.created_at, null::uuid, e.owner_id, e.rkey, e.src, true, 'nr:' || e.owner_id || ':' || e.rkey
    from public.resource_events e where not e.backfill and e.owner_id in (select u from f) and (p_before is null or e.created_at < p_before)
      and coalesce(e.src_ok, public.resource_src_ok(e.owner_id, e.src)) and not public.resource_blocked(e.owner_id, e.rkey)
    order by e.created_at desc limit 300)
  select x.kind, x.actor, x.at, x.post_id, x.owner_id, x.rkey, x.src, x.ok, (v.k is not null or s.post_id is not null)
  from (
    select * from p1 union all select * from p2 union all select * from p3 union all select * from p4
  ) x (kind, actor, at, post_id, owner_id, rkey, src, ok, vk)
  left join public.feed_views v on v.user_id = auth.uid() and v.k = x.vk
  left join public.feed_seen s on x.post_id is not null and s.user_id = auth.uid() and s.post_id = x.post_id
  left join public.feed_views vi on x.rkey is not null and vi.user_id = auth.uid() and vi.k = 'ri:' || x.owner_id || ':' || x.rkey
  where not public.is_banned(x.actor)
    and (x.owner_id is null or not public.is_banned(x.owner_id))
    and (vi.k is null or vi.at <= now() - interval '3 days')
    and ((v.k is null and s.post_id is null)
         or (x.post_id is not null and greatest(v.at, s.seen_at) > now() - interval '7 days'
             and public.post_heat_since(x.post_id, greatest(v.at, s.seen_at)) >= 3 + 2 * (coalesce(v.n, 1) - 1)))
  order by x.at desc limit least(coalesce(p_limit, 30), 50);
$function$;

-- ── feed_discover_reposts_v4 = v3 + "ya visto" por post e imagen + src_ok guardado ──
create or replace function public.feed_discover_reposts_v4(p_seed double precision default null, p_limit int default 8, p_exclude uuid[] default null)
returns table(kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language plpgsql security definer set search_path to 'public' as $function$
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
  vv as materialized (select v.k from public.feed_views v where v.user_id = me and v.k >= 'r' and v.k < 's'),
  -- Fase 1: posts ya vistos por cualquier camino e imágenes vistas en los últimos 3 días.
  sp as materialized (select s.post_id from public.feed_seen s where s.user_id = me
                      union select substr(v.k, 3)::uuid from public.feed_views v
                      where v.user_id = me and v.k >= 'p:' and v.k < 'p;' and v.at > now() - interval '7 days'
                        and v.k ~ '^p:[0-9a-f-]{36}$'),
  ri as materialized (select v.k from public.feed_views v where v.user_id = me and v.k >= 'ri:' and v.k < 'ri;' and v.at > now() - interval '3 days'),
  -- Baneados una sola vez (son pocos), en vez de is_banned() dos veces por cada repost de 48 h.
  bn as materialized (select b.user_id from public.banned_users b where b.user_id is not null),
  cand as (
    select r.user_id a, r.created_at, r.kind k, r.post_id, r.owner_id, r.rkey, r.src
    from public.reposts r
    left join vv on vv.k = case when r.kind = 'post' then 'rp:' || r.user_id || ':' || r.post_id
                                else 'rr:' || r.user_id || ':' || r.owner_id || ':' || r.rkey end
    left join sp on r.kind = 'post' and sp.post_id = r.post_id
    left join ri on r.kind = 'resource' and ri.k = 'ri:' || r.owner_id || ':' || r.rkey
    where r.created_at > now() - interval '48 hours'
      and vv.k is null and sp.post_id is null and ri.k is null
      and r.user_id not in (select u from f)
      and not (r.user_id = any (ex))
      and r.user_id not in (select bn.user_id from bn) and (r.owner_id is null or r.owner_id not in (select bn.user_id from bn))
      and (r.kind = 'post' or (r.kind = 'resource'
        and not coalesce((select m.removed from public.resource_meta m where m.owner_id = r.owner_id and m.rkey = r.rkey), false)
        and coalesce(r.src_ok, public.resource_src_ok(r.owner_id, r.src))))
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

-- ── feed_discover_v6b = v6 + "ya visto" por cualquier camino (antes solo la clave 'p:') ──
create or replace function public.feed_discover_v6b(p_seed double precision default null, p_limit int default 12, p_exclude uuid[] default null)
returns table(id uuid, kind text, liked_by_favs bigint, score double precision, back boolean)
language plpgsql security definer set search_path to 'public' as $function$
declare
  me uuid := auth.uid();
  lim int := least(greatest(coalesce(p_limit, 12), 1), 30);
  ex uuid[] := coalesce((p_exclude)[1:300], '{}');
begin
  perform setseed(least(0.999, greatest(-0.999, coalesce(p_seed, random()) * 2 - 1)));
  return query
  with f as (select fv.target_user_id u from public.favorites fv where fv.user_id = me),
  circ as (select * from public.my_circle(me)),
  vp as materialized (select v.k, v.n, v.at from public.feed_views v where v.user_id = me and v.k >= 'p:' and v.k < 'p;'),
  sp as materialized (select s.post_id, s.seen_at from public.feed_seen s where s.user_id = me and s.seen_at > now() - interval '80 hours'),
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
      i.gan gan, coalesce(mine.n, 0) myn, coalesce(cw.w, 0) aff, (v.k is not null or sp.post_id is not null) back, i.pro
    from ids i
    left join fl on fl.id = i.id left join fr on fr.id = i.id
    left join mine on mine.a = i.a left join circ cw on cw.u = i.a
    left join vp v on v.k = 'p:' || i.id
    left join sp on sp.post_id = i.id
    where (v.k is null and sp.post_id is null)
       -- Filtro barato antes de contar la conversación nueva: con menos de 3 interacciones en total no puede tener 3 nuevas.
       or ((i.likes + i.replies + i.reps) >= 3 + 2 * (coalesce(v.n, 1) - 1)
           and public.post_heat_since(i.id, greatest(v.at, sp.seen_at)) >= 3 + 2 * (coalesce(v.n, 1) - 1))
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

revoke all on function public.my_feed_v8(timestamptz, int) from public, anon;
revoke all on function public.feed_discover_reposts_v4(double precision, int, uuid[]) from public, anon;
revoke all on function public.feed_discover_v6b(double precision, int, uuid[]) from public, anon;
grant execute on function public.my_feed_v8(timestamptz, int) to authenticated, service_role;
grant execute on function public.feed_discover_reposts_v4(double precision, int, uuid[]) to authenticated, service_role;
grant execute on function public.feed_discover_v6b(double precision, int, uuid[]) to authenticated, service_role;
