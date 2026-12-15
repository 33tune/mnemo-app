-- Stub mínimo de producción para probar el puente: tablas de Paddle y paddle_apply / paddle_access_until tal cual
-- están en producción (2026-12-15).
create schema if not exists auth;
create table auth.users (id uuid primary key, created_at timestamptz default now());
create table public.pro_members (user_id uuid primary key references auth.users(id), tier text not null check (tier in ('pro','founder')),
  serial int, since timestamptz default now(), until timestamptz, prefs jsonb default '{}', source text default 'manual', lapse_done boolean);
create table public.paddle_events (id text primary key, type text not null, occurred_at timestamptz not null, subscription_id text,
  user_id uuid, result text, payload jsonb not null, received_at timestamptz not null default now());
create table public.paddle_subscriptions (id text primary key, user_id uuid not null, customer_id text, price_id text, tier text,
  status text, period_end timestamptz, cancel_at timestamptz, cancel_url text, update_url text, last_event_at timestamptz, updated_at timestamptz);

CREATE OR REPLACE FUNCTION public.paddle_access_until(p_status text, p_period_end timestamp with time zone)
 RETURNS timestamp with time zone LANGUAGE sql STABLE AS $function$
  select case
    when p_status in ('active', 'trialing') then coalesce(p_period_end, now() + interval '31 days') + interval '3 days'
    when p_status = 'past_due' then coalesce(p_period_end, now()) + interval '7 days'
    else now() end;
$function$;

CREATE OR REPLACE FUNCTION public.paddle_apply(p_event_id text, p_type text, p_occurred timestamp with time zone, p_payload jsonb, p_sub_id text, p_user uuid, p_customer text, p_price text, p_tier text, p_status text, p_period_end timestamp with time zone, p_cancel_at timestamp with time zone, p_cancel_url text, p_update_url text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  s public.paddle_subscriptions; uid uuid; best record; m public.pro_members; ser int; res text;
begin
  insert into public.paddle_events (id, type, occurred_at, subscription_id, user_id, payload)
  values (p_event_id, p_type, p_occurred, p_sub_id, p_user, p_payload)
  on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;
  if p_sub_id is null or p_tier is null or p_tier not in ('pro', 'founder') then
    update public.paddle_events set result = 'ignored' where id = p_event_id;
    return 'ignored';
  end if;
  select * into s from public.paddle_subscriptions where id = p_sub_id for update;
  if s.id is not null and s.last_event_at > p_occurred then
    update public.paddle_events set result = 'stale' where id = p_event_id;
    return 'stale';
  end if;
  uid := coalesce(s.user_id, p_user);
  if uid is null or not exists (select 1 from auth.users where id = uid) then
    update public.paddle_events set result = 'no_user' where id = p_event_id;
    return 'no_user';
  end if;
  insert into public.paddle_subscriptions as t (id, user_id, customer_id, price_id, tier, status, period_end, cancel_at,
    cancel_url, update_url, last_event_at, updated_at)
  values (p_sub_id, uid, p_customer, p_price, p_tier, p_status, p_period_end, p_cancel_at, p_cancel_url, p_update_url,
    p_occurred, now())
  on conflict (id) do update set
    customer_id = coalesce(excluded.customer_id, t.customer_id), price_id = excluded.price_id, tier = excluded.tier,
    status = excluded.status, period_end = coalesce(excluded.period_end, t.period_end), cancel_at = excluded.cancel_at,
    cancel_url = coalesce(excluded.cancel_url, t.cancel_url), update_url = coalesce(excluded.update_url, t.update_url),
    last_event_at = excluded.last_event_at, updated_at = now();
  select x.tier, public.paddle_access_until(x.status, x.period_end) as until into best
  from public.paddle_subscriptions x where x.user_id = uid
  order by (public.paddle_access_until(x.status, x.period_end) > now()) desc, (x.tier = 'founder') desc,
    public.paddle_access_until(x.status, x.period_end) desc
  limit 1;
  select * into m from public.pro_members where user_id = uid for update;
  if m.user_id is not null and m.source = 'manual' then
    res := 'manual';
  else
    ser := m.serial;
    if best.tier = 'founder' and ser is null then
      perform pg_advisory_xact_lock(hashtext('pro_founder_serial'));
      select coalesce(max(serial), 0) + 1 into ser from public.pro_members;
    end if;
    insert into public.pro_members (user_id, tier, serial, until, source)
    values (uid, best.tier, ser, best.until, 'paddle')
    on conflict (user_id) do update set tier = excluded.tier, serial = excluded.serial, until = excluded.until,
      source = 'paddle';
    res := 'applied';
  end if;
  update public.paddle_events set result = res, user_id = uid where id = p_event_id;
  return res;
end $function$;

-- premium_apply: solo lo que importa al puente (guarda el evento de ajuste en paddle_events).
create or replace function public.premium_apply(p_event_id text, p_type text, p_occurred timestamptz, p_payload jsonb, p_user uuid)
returns text language plpgsql as $$
begin
  insert into public.paddle_events (id, type, occurred_at, user_id, payload) values (p_event_id, p_type, p_occurred, p_user, p_payload)
  on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;
  return 'revoked';
end $$;
