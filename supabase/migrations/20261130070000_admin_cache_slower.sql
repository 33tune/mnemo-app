-- 2026-11-30 (pedido del usuario): el panel de admin se calculaba todo el día aunque se abra pocas veces
-- (~53 min/día de base solo en "fast"). Ahora: resumen + retención cada 3 h, en vivo + moderación cada 30 min,
-- espacio una vez por día; `admin_cache_refresh_now()` (solo admin) recalcula todo al tocar "Actualizar ahora".
create or replace function public.admin_cache_refresh(p_group text)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare k text; q text; v jsonb; adm uuid;
begin
  select user_id into adm from public.admins limit 1;
  if adm is null then return; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  for k, q in select t.k, t.q from (values
      ('metrics:7', 'select public.admin_metrics_live(7)', 'metrics'),
      ('metrics:30', 'select public.admin_metrics_live(30)', 'metrics'),
      ('metrics:90', 'select public.admin_metrics_live(90)', 'metrics'),
      ('online:7', 'select public.admin_online_live(7)', 'fast'),
      ('online:14', 'select public.admin_online_live(14)', 'fast'),
      ('online:30', 'select public.admin_online_live(30)', 'fast'),
      ('online:90', 'select public.admin_online_live(90)', 'fast'),
      ('moderation', 'select public.admin_moderation_stats_live()', 'fast'),
      ('space', 'select public.admin_space_live()', 'daily')
    ) t(k, q, g) where t.g = p_group or p_group = 'all'
  loop
    begin
      execute q into v;
      insert into public.admin_cache (key, val, at) values (k, v, now())
        on conflict (key) do update set val = excluded.val, at = excluded.at;
    exception when others then null;
    end;
  end loop;
end $function$;
revoke all on function public.admin_cache_refresh(text) from public, anon, authenticated;

-- "Actualizar ahora" del panel: solo un admin, como mucho una vez cada 2 minutos.
create or replace function public.admin_cache_refresh_now()
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if exists (select 1 from public.admin_cache where key = 'metrics:30' and at > now() - interval '2 minutes') then return; end if;
  perform public.admin_cache_refresh('all');
end $function$;
revoke all on function public.admin_cache_refresh_now() from public, anon;
grant execute on function public.admin_cache_refresh_now() to authenticated;

select cron.alter_job((select jobid from cron.job where jobname = 'admin-cache-fast'), schedule := '*/30 * * * *');
select cron.alter_job((select jobid from cron.job where jobname = 'admin-cache-metrics'), schedule := '7 */3 * * *');
select cron.unschedule(jobid) from cron.job where jobname = 'admin-cache-daily';
select cron.schedule('admin-cache-daily', '23 6 * * *', $$select public.admin_cache_refresh('daily')$$);
