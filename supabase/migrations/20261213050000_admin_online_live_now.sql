-- Admin › En vivo: "Conectados ahora" en vivo (2026-12-13).
-- admin_online leía todo del caché admin_cache ('online:<días>'). Con admin-cache-fast pausado
-- (20261213010000_feed_stats_incremental.sql) ese caché quedó congelado y cada botón de días mostraba
-- otro número viejo. Ahora sesiones y mapa siguen saliendo del caché y 'now' se calcula en cada llamada:
-- solo las sesiones de los últimos 3 minutos (Index Scan en presence_last_idx) + admin_handle por fila
-- (profiles_user_id_key). El panel lo pide al abrir la pestaña En vivo y cada 30 s mientras está abierta.

create or replace function public.admin_online_now()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
begin
  perform public.admin_guard();
  return (select coalesce(jsonb_agg(x order by x->>'last_seen' desc), '[]') from (
    select jsonb_build_object('handle', public.admin_handle(s.user_id), 'actor', left(s.actor, 6), 'device', s.device,
      'path', s.last_path, 'since', s.started_at, 'last_seen', s.last_seen) x
    from public.presence_sessions s where s.last_seen > now() - interval '3 minutes') q);
end $$;

revoke all on function public.admin_online_now() from public, anon;
grant execute on function public.admin_online_now() to authenticated;

create or replace function public.admin_online(p_days integer default 14)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare d int := greatest(1, least(coalesce(p_days, 14), 365));
begin
  return public.admin_cached('online:' || d, format('select public.admin_online_live(%s)', d))
    || jsonb_build_object('now', public.admin_online_now());
end $$;
