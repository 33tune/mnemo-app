-- Admin rápido (2026-11-30, "el admin me funciona re caído"): admin_metrics tardaba > 25 s (cuenta visitas / registros
-- día por día sobre tablas enteras; events tiene 418k filas) y admin_space / admin_online / admin_moderation_stats entre
-- 1 y 7 s. Ahora se calculan solos en segundo plano (pg_cron) y el panel lee el último resultado al instante
-- (`_cached_at` dice de cuándo es). Si todavía no hay uno guardado, se calcula en el momento como antes. APLICADA.
create table if not exists public.admin_cache (key text primary key, val jsonb not null, at timestamptz not null default now());
alter table public.admin_cache enable row level security;  -- sin policies: solo por las funciones

alter function public.admin_metrics(integer) rename to admin_metrics_live;
alter function public.admin_online(integer) rename to admin_online_live;
alter function public.admin_space() rename to admin_space_live;
alter function public.admin_moderation_stats() rename to admin_moderation_stats_live;
revoke execute on function public.admin_metrics_live(integer), public.admin_online_live(integer),
  public.admin_space_live(), public.admin_moderation_stats_live() from anon;

create or replace function public.admin_cached(p_key text, p_sql text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v jsonb;
begin
  perform public.admin_guard();
  select val || jsonb_build_object('_cached_at', at) into v from public.admin_cache where key = p_key;
  if v is not null then return v; end if;
  execute p_sql into v;
  insert into public.admin_cache (key, val, at) values (p_key, v, now())
    on conflict (key) do update set val = excluded.val, at = excluded.at;
  return v || jsonb_build_object('_cached_at', now());
end $$;
revoke all on function public.admin_cached(text, text) from public, anon, authenticated;

create or replace function public.admin_metrics(p_days integer default 30) returns jsonb
language sql volatile security definer set search_path = public as $$
  select public.admin_cached('metrics:' || greatest(1, least(coalesce(p_days, 30), 365)),
    format('select public.admin_metrics_live(%s)', greatest(1, least(coalesce(p_days, 30), 365))));
$$;
create or replace function public.admin_online(p_days integer default 14) returns jsonb
language sql volatile security definer set search_path = public as $$
  select public.admin_cached('online:' || greatest(1, least(coalesce(p_days, 14), 365)),
    format('select public.admin_online_live(%s)', greatest(1, least(coalesce(p_days, 14), 365))));
$$;
create or replace function public.admin_space() returns jsonb
language sql volatile security definer set search_path = public as $$
  select public.admin_cached('space', 'select public.admin_space_live()');
$$;
create or replace function public.admin_moderation_stats() returns jsonb
language sql volatile security definer set search_path = public as $$
  select public.admin_cached('moderation', 'select public.admin_moderation_stats_live()');
$$;
grant execute on function public.admin_metrics(integer), public.admin_online(integer), public.admin_space(),
  public.admin_moderation_stats() to authenticated;

-- Background refresh, as the first admin (admin_guard reads auth.uid()). One key failing never stops the others.
create or replace function public.admin_cache_refresh(p_group text) returns void
language plpgsql volatile security definer set search_path = public as $$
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
      ('space', 'select public.admin_space_live()', 'fast'),
      ('moderation', 'select public.admin_moderation_stats_live()', 'fast')
    ) t(k, q, g) where t.g = p_group
  loop
    begin
      execute q into v;
      insert into public.admin_cache (key, val, at) values (k, v, now())
        on conflict (key) do update set val = excluded.val, at = excluded.at;
    exception when others then null;
    end;
  end loop;
end $$;
revoke all on function public.admin_cache_refresh(text) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('admin-cache-fast', 'admin-cache-metrics');
    perform cron.schedule('admin-cache-fast', '*/10 * * * *', $c$select public.admin_cache_refresh('fast')$c$);
    perform cron.schedule('admin-cache-metrics', '7,37 * * * *', $c$select public.admin_cache_refresh('metrics')$c$);
  end if;
end $$;
