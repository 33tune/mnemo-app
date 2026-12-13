-- Rendimiento de producción (2026-12-13): la base agotaba su Disk IO Budget.
--
-- 1) Mitigación reversible:
--    · `feed-post-stats` pasa de cada 2 min a cada 10 min.
--      Volver: select cron.alter_job(jobid, schedule := '*/2 * * * *') from cron.job where jobname = 'feed-post-stats';
--    · `admin-cache-*` (métricas de /admin) en pausa.
--      Volver: select cron.alter_job(jobid, active := true) from cron.job where jobname like 'admin-cache%';
--
-- 2) feed_post_stats_refresh incremental, mismo ranking:
--    · `imp` (personas distintas que vieron el post) ya no se recuenta en feed_seen para todos los posts de 72 h en
--      cada pasada: lo lleva un contador (`feed_post_imp`) que feed_mark_views suma SOLO cuando la vista es nueva
--      (fila nueva en feed_seen; volver a ver el mismo post no suma, igual que antes, porque feed_seen tiene
--      PK (user_id, post_id)). Es el mismo número que count(*) de feed_seen por post: feed_seen solo recibe filas
--      desde feed_mark_views y la limpieza de 7 días nunca toca vistas de posts de menos de 72 h.
--    · El contador arranca con el `imp` ya calculado en feed_post_stats (la última pasada).
--    · La pasada solo reescribe las filas de feed_post_stats que cambiaron (antes reescribía todas cada vez).

-- ── 1) Mitigación ──────────────────────────────────────────────────────────────────────────────────────────────
select cron.alter_job(jobid, schedule := '*/10 * * * *') from cron.job where jobname = 'feed-post-stats';
select cron.alter_job(jobid, active := false) from cron.job where jobname like 'admin-cache%';

-- ── 2) Contador de vistas por post ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.feed_post_imp (
  post_id uuid primary key,   -- sin clave foránea: chequear cada fila contra comments costaba disco
  n int not null default 0
);
alter table public.feed_post_imp enable row level security;
revoke all on public.feed_post_imp from anon, authenticated;

insert into public.feed_post_imp (post_id, n)
select s.id, s.imp from public.feed_post_stats s
on conflict (post_id) do nothing;

create or replace function public.feed_mark_views(p_keys text[]) returns void
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return; end if;
  insert into public.feed_views (user_id, k)
  select me, x from (select distinct x from unnest((p_keys)[1:80]) x where x ~ '^(p|rp|rr|nr):[A-Za-z0-9:_-]{1,190}$') q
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
end $$;
grant execute on function public.feed_mark_views(text[]) to authenticated;

-- ── 3) La pasada, igual que antes salvo `im` (del contador) y escribir solo lo que cambió ───────────────────────
create or replace function public.feed_post_stats_refresh()
returns void language plpgsql security definer set search_path = public as $$
begin
  create temp table if not exists _fps (like public.feed_post_stats) on commit drop;
  truncate _fps;
  insert into _fps (id, a, created_at, likes, replies, reps, imp, recent, gan, pro)
  with ids as (
    select c.id, c.author_user_id a, c.created_at from public.comments c
    where c.parent_id is null and c.author_user_id = c.profile_user_id
      and c.created_at > now() - interval '72 hours' and not public.is_banned(c.author_user_id)
  ),
  lk as (select l.comment_id id, count(*) filter (where l.user_id <> i.a) n,
           count(*) filter (where l.user_id <> i.a and l.created_at > now() - interval '6 hours') r6
         from public.comment_likes l join ids i on i.id = l.comment_id group by 1),
  rpl as (select r.parent_id id, count(*) filter (where r.author_user_id <> i.a) n,
            count(*) filter (where r.author_user_id <> i.a and r.created_at > now() - interval '6 hours') r6
          from public.comments r join ids i on i.id = r.parent_id group by 1),
  rps as (select rp.post_id id, count(*) n, count(*) filter (where rp.created_at > now() - interval '6 hours') r6
          from public.reposts rp join ids i on i.id = rp.post_id where rp.kind = 'post' group by 1),
  im as (select p.post_id id, p.n from public.feed_post_imp p join ids i on i.id = p.post_id),
  au as (select d.a, public.pro_tier(d.a) is not null pro from (select distinct ids.a from ids) d)
  select i.id, i.a, i.created_at, coalesce(lk.n, 0), coalesce(rpl.n, 0), coalesce(rps.n, 0), coalesce(im.n, 0),
    coalesce(lk.r6, 0) + coalesce(rpl.r6, 0) + coalesce(rps.r6, 0), coalesce(ga.n, 0), coalesce(au.pro, false)
  from ids i
  left join lk on lk.id = i.id left join rpl on rpl.id = i.id left join rps on rps.id = i.id left join im on im.id = i.id
  left join public.author_reach ga on ga.a = i.a left join au on au.a = i.a;
  delete from public.feed_post_stats s where not exists (select 1 from _fps f where f.id = s.id);
  insert into public.feed_post_stats as s select * from _fps
    on conflict (id) do update set likes = excluded.likes, replies = excluded.replies, reps = excluded.reps, imp = excluded.imp,
      recent = excluded.recent, gan = excluded.gan, pro = excluded.pro
    where (s.likes, s.replies, s.reps, s.imp, s.recent, s.gan, s.pro)
      is distinct from (excluded.likes, excluded.replies, excluded.reps, excluded.imp, excluded.recent, excluded.gan, excluded.pro);
  -- Contadores que ya no hacen falta: posts fuera del ranking (más de 80 h) o borrados.
  delete from public.feed_post_imp p where not exists (
    select 1 from public.comments c where c.id = p.post_id and c.created_at > now() - interval '80 hours');
end $$;
revoke all on function public.feed_post_stats_refresh() from public, anon, authenticated;
