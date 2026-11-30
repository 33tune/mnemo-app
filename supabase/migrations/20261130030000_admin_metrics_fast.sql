-- Resumen del admin de una pasada (2026-11-30, "canceling statement due to statement timeout" y Retención sin cargar):
-- antes contaba registros y visitas día por día recorriendo las tablas enteras (30 o 90 veces), el embudo con una
-- búsqueda por paso sobre 418k eventos y la retención cruzando cada usuario nuevo con toda la actividad. Ahora cada
-- tabla se lee UNA vez y se agrupa. Mismo resultado y mismas claves. Y el panel ya no calcula en vivo: si no hay nada
-- guardado todavía, admin_cached devuelve {"_pending": true} y la tarea de fondo lo completa. APLICADA.
create or replace function public.admin_metrics_live(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'auth' as $function$
declare
  nd int := greatest(1, least(coalesce(p_days, 30), 365));
  since timestamptz := now() - make_interval(days => nd);
  today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  first_day date := today - (nd - 1);
  r jsonb;
begin
  perform public.admin_guard();
  with
  ad as (select day, count(*) n, count(*) filter (where user_id is not null) nu from public.activity_days where day >= first_day group by day),
  su as (select (created_at at time zone 'America/Argentina/Buenos_Aires')::date d, count(*) n from auth.users
         where created_at >= first_day::timestamp at time zone 'America/Argentina/Buenos_Aires' group by 1),
  pv as (select (viewed_at at time zone 'America/Argentina/Buenos_Aires')::date d, count(*) n from public.profile_views
         where viewed_at >= first_day::timestamp at time zone 'America/Argentina/Buenos_Aires' group by 1),
  ev as (select name, count(*) n, count(distinct actor) actors from public.events where at >= since group by name),
  co as (select id, date_trunc('week', created_at) wk from auth.users where created_at >= date_trunc('week', now()) - interval '9 weeks'),
  sz as (select wk, count(*) size from co group by wk),
  act as (
    select co.wk, ((a.day - co.wk::date) / 7) n, count(distinct a.user_id) act
    from public.activity_days a join co on co.id = a.user_id
    where a.day >= (date_trunc('week', now()) - interval '9 weeks')::date
    group by co.wk, ((a.day - co.wk::date) / 7)
  )
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'users', (select count(*) from auth.users),
      'real_profiles', (select count(*) from public.profiles where onboarding_completed and handle not like 'temp\_%'),
      'banned', (select count(*) from public.banned_users),
      'new_in_range', (select count(*) from auth.users where created_at >= since),
      'notes_active', (select count(*) from public.notes where expires_at > now()),
      'favorites', (select count(*) from public.favorites),
      'views_in_range', (select count(*) from public.profile_views where viewed_at >= since)
    ),
    'active', jsonb_build_object(
      'dau', (select count(*) from public.activity_days where day = today),
      'wau', (select count(distinct actor) from public.activity_days where day > today - 7),
      'mau', (select count(distinct actor) from public.activity_days where day > today - 30),
      'dau_users', (select count(distinct user_id) from public.activity_days where day = today and user_id is not null),
      'wau_users', (select count(distinct user_id) from public.activity_days where day > today - 7 and user_id is not null),
      'mau_users', (select count(distinct user_id) from public.activity_days where day > today - 30 and user_id is not null)
    ),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', g.day::date, 'active', coalesce(ad.n, 0),
        'active_users', coalesce(ad.nu, 0), 'signups', coalesce(su.n, 0), 'views', coalesce(pv.n, 0)) order by g.day), '[]')
      from generate_series(first_day, today, interval '1 day') g(day)
      left join ad on ad.day = g.day::date left join su on su.d = g.day::date left join pv on pv.d = g.day::date),
    'funnel', (select coalesce(jsonb_agg(jsonb_build_object('step', f.step, 'n', coalesce(ev.actors, 0)) order by f.ord), '[]')
      from (values (1,'landing_view'),(2,'claim_click'),(3,'login_view'),(4,'signup_submit'),(5,'setup_done'),
                   (6,'editor_open'),(7,'tour_done'),(8,'publish')) f(ord, step)
      left join ev on ev.name = f.step),
    'events', (select coalesce(jsonb_object_agg(name, n), '{}') from ev),
    'retention', (select coalesce(jsonb_agg(jsonb_build_object('week', sz.wk::date, 'size', sz.size,
        'weeks', (select coalesce(jsonb_agg(round(100.0 * coalesce(act.act, 0) / sz.size) order by w.n), '[]'::jsonb)
                  from generate_series(1, 4) w(n) left join act on act.wk = sz.wk and act.n = w.n
                  where sz.wk + make_interval(weeks => w.n) <= now())) order by sz.wk), '[]'::jsonb) from sz),
    'top_profiles', (select coalesce(jsonb_agg(t), '[]') from (
      select p.handle, count(*) as views from public.profile_views v join public.profiles p on p.user_id = v.profile_user_id
      where v.viewed_at >= since group by p.handle order by count(*) desc limit 10
    ) t),
    'storage', jsonb_build_object(
      'db', pg_database_size(current_database()),
      'events', pg_total_relation_size('public.events'),
      'activity', pg_total_relation_size('public.activity_days'),
      'files', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'canvas-assets'),
      'file_count', (select count(*) from storage.objects where bucket_id = 'canvas-assets')
    )
  ) into r;
  return r;
end $function$;

-- The panel never computes the heavy ones live any more (that is what timed out): no saved answer yet = "pending".
create or replace function public.admin_cached(p_key text, p_sql text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v jsonb;
begin
  perform public.admin_guard();
  select val || jsonb_build_object('_cached_at', at) into v from public.admin_cache where key = p_key;
  if v is not null then return v; end if;
  if p_key like 'metrics:%' then return jsonb_build_object('_pending', true); end if;
  execute p_sql into v;
  insert into public.admin_cache (key, val, at) values (p_key, v, now())
    on conflict (key) do update set val = excluded.val, at = excluded.at;
  return v || jsonb_build_object('_cached_at', now());
end $$;
revoke all on function public.admin_cached(text, text) from public, anon, authenticated;

-- Explorar sin fotos rotas (also APLICADA, migración `explore_list_existing_thumbs`): explore_list solo devuelve cards
-- cuya foto (<uid>/explore-thumb.jpg) existe en el bucket (68 de 1.727 apuntaban a un archivo que ya no está).
