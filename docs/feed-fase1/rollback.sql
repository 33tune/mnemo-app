-- Feed · Fase 1 (2026-12-16) — volver atrás en segundos, sin deploy.
-- Las funciones viejas (my_feed_v7, feed_discover_reposts_v3, feed_discover_v6) NO se tocaron: siguen en la base.
-- La app llama a las nuevas y, si fallan, cae sola a las viejas. Para volver del todo, pegar esto en el SQL Editor:

-- 1) Las nuevas delegan en las viejas (mismo resultado que antes de la Fase 1).
create or replace function public.my_feed_v8(p_before timestamptz default null, p_limit int default 30)
returns table(kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean, back boolean)
language sql stable security definer set search_path = public as $$ select * from public.my_feed_v7(p_before, p_limit) $$;
create or replace function public.feed_discover_reposts_v4(p_seed double precision default null, p_limit int default 8, p_exclude uuid[] default null)
returns table(kind text, actor uuid, at timestamptz, post_id uuid, owner_id uuid, rkey text, src text, ok boolean)
language sql security definer set search_path = public as $$ select * from public.feed_discover_reposts_v3(p_seed, p_limit, p_exclude) $$;
create or replace function public.feed_discover_v6b(p_seed double precision default null, p_limit int default 12, p_exclude uuid[] default null)
returns table(id uuid, kind text, liked_by_favs bigint, score double precision, back boolean)
language sql security definer set search_path = public as $$ select * from public.feed_discover_v6(p_seed, p_limit, p_exclude) $$;

-- 2) feed_mark_views como estaba (sin las claves 'ri:' de imagen).
create or replace function public.feed_mark_views(p_keys text[]) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  if me is null then return; end if;
  insert into public.feed_views (user_id, k)
  select me, x from (select distinct x from unnest((p_keys)[1:80]) x where x ~ '^(p|rp|rr|nr):[A-Za-z0-9:_-]{1,190}$') q
  on conflict (user_id, k) do update set n = public.feed_views.n + 1, at = now();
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

-- 3) Sacar la revisión de imágenes del cron de cada 10 min.
select cron.alter_job((select jobid from cron.job where jobname = 'feed-post-stats'), command := 'select public.feed_post_stats_refresh()');

-- Las columnas src_ok / src_checked_at de reposts y resource_events pueden quedar: nadie más las lee.

-- ── Volver a la versión anterior de feed_src_ok_refresh (sin seguimiento incremental, 2026-12-16 19:00) ──
-- Las tablas feed_src_canvas / feed_src_cursor pueden quedar (la versión vieja no las usa).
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
