-- feed_post_stats_refresh sin plan cuadrático (2026-12-14, aplicada en producción).
-- Caída de la base 02:01–03:09 UTC del 14/12: el cron feed-post-stats tardaba 70 s con la app vacía y 100–200 s en
-- el pico (muchas veces cortado por statement_timeout), y crecía con el cuadrado de los posts de 72 h
-- (25 s el 11/12, 40 s el 12/12, 70 s el 13/12).
-- Causa: el CTE `ids` (posts de 72 h) se estimaba en ~13 filas (el filtro author_user_id = profile_user_id e
-- is_banned() hunden la estimación) cuando eran ~3.800. Con esa estimación Postgres elegía Nested Loop que recorría
-- el CTE entero por cada post: 3.836 × 3.836 = 14,7 M búsquedas en feed_post_imp (44 M bloques leídos).
-- Arreglo: los ids van a una tabla temporal con primary key + ANALYZE, así el planificador sabe cuántos son y usa
-- Hash/Merge Join. Mismo resultado; medido: 190 ms en vez de 70 s.
-- create or replace conserva los permisos (revoke de 20261213010000_feed_stats_incremental.sql).

set local lock_timeout = '3s';

create or replace function public.feed_post_stats_refresh()
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  -- Posts de las últimas 72 h en tabla temporal con estadísticas reales:
  -- sin esto Postgres estima ~13 filas en vez de miles y elige un plan cuadrático.
  create temp table if not exists _fps_ids (id uuid primary key, a uuid, created_at timestamptz) on commit drop;
  truncate _fps_ids;
  insert into _fps_ids (id, a, created_at)
    select c.id, c.author_user_id, c.created_at from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id
      and c.created_at > now() - interval '72 hours' and not public.is_banned(c.author_user_id);
  analyze _fps_ids;

  create temp table if not exists _fps (like public.feed_post_stats) on commit drop;
  truncate _fps;
  insert into _fps (id, a, created_at, likes, replies, reps, imp, recent, gan, pro)
  with
  lk as (select l.comment_id id, count(*) filter (where l.user_id <> i.a) n,
           count(*) filter (where l.user_id <> i.a and l.created_at > now() - interval '6 hours') r6
         from public.comment_likes l join _fps_ids i on i.id = l.comment_id group by 1),
  rpl as (select r.parent_id id, count(*) filter (where r.author_user_id <> i.a) n,
            count(*) filter (where r.author_user_id <> i.a and r.created_at > now() - interval '6 hours') r6
          from public.comments r join _fps_ids i on i.id = r.parent_id group by 1),
  rps as (select rp.post_id id, count(*) n, count(*) filter (where rp.created_at > now() - interval '6 hours') r6
          from public.reposts rp join _fps_ids i on i.id = rp.post_id where rp.kind = 'post' group by 1),
  au as (select d.a, public.pro_tier(d.a) is not null pro from (select distinct a from _fps_ids) d)
  select i.id, i.a, i.created_at, coalesce(lk.n, 0), coalesce(rpl.n, 0), coalesce(rps.n, 0), coalesce(p.n, 0),
    coalesce(lk.r6, 0) + coalesce(rpl.r6, 0) + coalesce(rps.r6, 0), coalesce(ga.n, 0), coalesce(au.pro, false)
  from _fps_ids i
  left join lk on lk.id = i.id
  left join rpl on rpl.id = i.id
  left join rps on rps.id = i.id
  left join public.feed_post_imp p on p.post_id = i.id
  left join public.author_reach ga on ga.a = i.a
  left join au on au.a = i.a;

  delete from public.feed_post_stats s where not exists (select 1 from _fps f where f.id = s.id);
  insert into public.feed_post_stats as s select * from _fps
    on conflict (id) do update set likes = excluded.likes, replies = excluded.replies, reps = excluded.reps, imp = excluded.imp,
      recent = excluded.recent, gan = excluded.gan, pro = excluded.pro
    where (s.likes, s.replies, s.reps, s.imp, s.recent, s.gan, s.pro)
      is distinct from (excluded.likes, excluded.replies, excluded.reps, excluded.imp, excluded.recent, excluded.gan, excluded.pro);
  -- Contadores que ya no hacen falta: posts fuera del ranking (más de 80 h) o borrados.
  delete from public.feed_post_imp p where not exists (
    select 1 from public.comments c where c.id = p.post_id and c.created_at > now() - interval '80 hours');
end $function$;
