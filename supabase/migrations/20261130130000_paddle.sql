-- Pagos de myLand Pro con Paddle (2026-11-30, pedido del usuario).
-- El webhook (edge function `paddle-webhook`, con la clave service_role) llama a paddle_apply() con cada evento de
-- suscripción ya verificado. Esta función es la ÚNICA que escribe Pro desde un pago: guarda el evento una sola vez
-- (idempotente), ignora los que llegan desordenados y recalcula el Pro de la persona con TODAS sus suscripciones.
-- Una fila de pro_members puesta a mano (source = 'manual', p. ej. @nico Fundador #0001) nunca la toca un pago.

alter table public.pro_members add column if not exists source text not null default 'manual';

create table if not exists public.paddle_events (
  id text primary key,                 -- event_id de Paddle (evt_…)
  type text not null,
  occurred_at timestamptz not null,
  subscription_id text,
  user_id uuid,
  result text,
  payload jsonb not null,
  received_at timestamptz not null default now()
);
alter table public.paddle_events enable row level security;   -- sin policies: solo service_role

create table if not exists public.paddle_subscriptions (
  id text primary key,                 -- sub_…
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id text,
  price_id text,
  tier text not null check (tier in ('pro', 'founder')),
  status text not null,                -- active · trialing · past_due · paused · canceled
  period_end timestamptz,              -- hasta cuándo está pago el período actual
  cancel_at timestamptz,               -- si se canceló para el fin del período
  cancel_url text,                     -- links de Paddle para que la persona maneje su suscripción
  update_url text,
  last_event_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists paddle_subscriptions_user on public.paddle_subscriptions (user_id);
alter table public.paddle_subscriptions enable row level security;
drop policy if exists paddle_subs_read_own on public.paddle_subscriptions;
create policy paddle_subs_read_own on public.paddle_subscriptions for select to authenticated using (user_id = auth.uid());

-- Hasta cuándo da Pro una suscripción según su estado (con unos días de gracia para la renovación / los reintentos).
create or replace function public.paddle_access_until(p_status text, p_period_end timestamptz) returns timestamptz
language sql stable as $$
  select case
    when p_status in ('active', 'trialing') then coalesce(p_period_end, now() + interval '31 days') + interval '3 days'
    when p_status = 'past_due' then coalesce(p_period_end, now()) + interval '7 days'
    else now() end;
$$;

create or replace function public.paddle_apply(
  p_event_id text, p_type text, p_occurred timestamptz, p_payload jsonb,
  p_sub_id text, p_user uuid, p_customer text, p_price text, p_tier text, p_status text,
  p_period_end timestamptz, p_cancel_at timestamptz, p_cancel_url text, p_update_url text
) returns text
language plpgsql security definer set search_path = public as $$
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

  -- El Pro de la persona = su mejor suscripción (la vigente; Fundador antes que Pro).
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
end $$;
revoke all on function public.paddle_apply(text, text, timestamptz, jsonb, text, uuid, text, text, text, text,
  timestamptz, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.paddle_apply(text, text, timestamptz, jsonb, text, uuid, text, text, text, text,
  timestamptz, timestamptz, text, text) to service_role;
