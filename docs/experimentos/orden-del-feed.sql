-- ¿El orden del Feed (src/lib/feedMix.ts) hace que la gente interactúe más y vuelva? Solo lee. Por día, hora de Argentina.
-- `feed_seen` guarda unos 8 días: correrla una vez por semana y anotar el resultado en orden-del-feed.md.
-- por_100: likes o respuestas cada 100 posts vistos. toco: % de gente del Feed que dio al menos un like o respuesta.
-- vuelve: % que abre el Feed al día siguiente. sin_nada: % de posts de ese día sin ninguna reacción a las 12 h (solo días cumplidos).
set statement_timeout = '50s';
with v as materialized (
  select s.user_id u, s.post_id p, s.seen_at t, (s.seen_at at time zone 'America/Argentina/Buenos_Aires')::date d
  from public.feed_seen s where s.seen_at > now() - interval '7 days'
), y as materialized (
  select v.*, exists (select 1 from public.comment_likes l where l.comment_id = v.p and l.user_id = v.u and l.created_at between v.t - interval '2 minutes' and v.t + interval '3 hours') lk,
    exists (select 1 from public.comments r where r.parent_id = v.p and r.author_user_id = v.u and r.created_at between v.t - interval '2 minutes' and v.t + interval '3 hours') rp
  from v
), g as (select u, d, count(*) n, count(*) filter (where lk or rp) i, count(*) filter (where rp) r from y group by 1, 2),
q as (
  select (c.created_at at time zone 'America/Argentina/Buenos_Aires')::date d, count(*) posts,
    round(100.0 * avg((not exists (select 1 from public.comment_likes l where l.comment_id = c.id and l.user_id <> c.author_user_id and l.created_at < c.created_at + interval '12 hours')
      and not exists (select 1 from public.comments r where r.parent_id = c.id and r.author_user_id <> c.author_user_id and r.created_at < c.created_at + interval '12 hours'))::int), 1) sin_nada
  from public.comments c where c.parent_id is null and c.author_user_id = c.profile_user_id and c.created_at > now() - interval '7 days' and c.created_at < now() - interval '12 hours' group by 1
)
select g.d dia, count(*) gente, round(avg(g.n)) vistos, round(100.0 * sum(g.i) / sum(g.n), 2) por_100, round(100.0 * sum(g.r) / sum(g.n), 2) resp_100,
  round(100.0 * avg((g.i > 0)::int), 1) toco, round(100.0 * avg((exists (select 1 from g h where h.u = g.u and h.d = g.d + 1))::int), 1) vuelve, max(q.posts) posts, max(q.sin_nada) sin_nada
from g left join q on q.d = g.d group by 1 order by 1;
