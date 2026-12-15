-- Creem REAL (2026-12-16, rama creem-live, con OK del usuario). Queda APAGADO hasta que el usuario lo prenda:
-- nada lo usa mientras NEXT_PUBLIC_PAYMENTS no sea "creem_live" (Vercel) y creem-webhook no tenga sus secretos.
-- Copia de creem_test_* con nombres propios (creem_*), SIN lista de permitidos y solo con eventos reales (mode = 'prod',
-- confirmado en el SDK de Creem: EnvironmentMode = test | prod | sandbox). Un evento de test no entra nunca: otra edge
-- function (creem-webhook), otro secreto de firma, otros productos y esta función rechaza todo lo que no sea 'prod'.
-- Mismas reglas que el test: bundle (Premium + 30 días de Pro en un checkout), Premium solo, Pro solo, cancelación y
-- reembolso. premium_members.source = 'creem', pro_members.source = 'creem'.
-- Además: Pro vigente de Paddle o del puente → no puede comprar Pro acá (creem_status().paddle_pro y _creem_sync_pro
-- no lo pisa); al vencer un Pro de Creem, lo que sobra va a pro_locked como con Paddle (creem_lapse_tick, cron 10 min).
-- Solo agrega: no toca Paddle, el puente ni las tablas de test.
begin;

alter table public.premium_members drop constraint if exists premium_members_source_check;
alter table public.premium_members add constraint premium_members_source_check
  check (source in ('paddle', 'gift', 'pro', 'manual', 'creem_test', 'creem'));

create table if not exists public.creem_events (
  id text primary key,
  type text not null,
  mode text not null,
  created_at timestamptz not null,
  object_id text,
  user_id uuid,
  result text,
  normalized jsonb not null,
  payload jsonb,
  received_at timestamptz not null default now()
);
alter table public.creem_events enable row level security;

create table if not exists public.creem_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null,
  updated_at timestamptz not null default now()
);
alter table public.creem_customers enable row level security;

-- Órdenes de checkout (Premium = onetime; Pro = recurring). Una orden da Premium una sola vez.
create table if not exists public.creem_orders (
  id text primary key,                 -- ord_…
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('premium', 'pro', 'bundle')),
  product_id text,
  transaction_id text,
  subscription_id text,                -- Pro: la suscripción que abrió (un reembolso del 1.er cobro puede no traerla)
  amount_paid integer,
  currency text,
  status text,
  revoked_at timestamptz,              -- reembolso total o reclamo
  event_id text,
  created_at timestamptz not null default now()
);
create index if not exists creem_orders_txn on public.creem_orders (transaction_id) where transaction_id is not null;
alter table public.creem_orders enable row level security;

-- Suscripciones Pro. paid_until solo lo mueven subscription.paid y subscription.trialing; active / update /
-- scheduled_cancel solo sincronizan. access_until = hasta cuándo da Pro (creem_access_until).
create table if not exists public.creem_subscriptions (
  id text primary key,                 -- sub_…
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text,
  customer_id text,
  status text not null,                -- trialing · active · scheduled_cancel · past_due · unpaid · expired · paused · canceled · refunded
  period_start timestamptz,
  period_end timestamptz,
  paid_until timestamptz,
  access_until timestamptz,
  canceled_at timestamptz,
  trial boolean not null default false,
  bundle boolean not null default false,
  initial_txn text,                    -- bundle: el cobro inicial (4,99)
  last_event_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists creem_subscriptions_user on public.creem_subscriptions (user_id);
alter table public.creem_subscriptions enable row level security;
drop policy if exists creem_subs_read_own on public.creem_subscriptions;
create policy creem_subs_read_own on public.creem_subscriptions for select to authenticated using (user_id = auth.uid());

-- Cobros de Pro (subscription.paid), uno por transacción.
create table if not exists public.creem_payments (
  transaction_id text primary key,     -- tran_…
  subscription_id text,
  user_id uuid not null references auth.users(id) on delete cascade,
  period_end timestamptz,
  event_id text,
  created_at timestamptz not null default now()
);
alter table public.creem_payments enable row level security;

-- Reembolsos y reclamos, uno por id. Solo el total (lo reembolsado alcanza lo pagado) quita el acceso.
create table if not exists public.creem_refunds (
  id text primary key,                 -- ref_… / dis_…
  kind text not null check (kind in ('refund', 'dispute')),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_id text,
  order_id text,
  subscription_id text,
  amount integer,
  full_refund boolean not null,
  event_id text,
  created_at timestamptz not null default now()
);
create index if not exists creem_refunds_txn on public.creem_refunds (transaction_id) where transaction_id is not null;
alter table public.creem_refunds enable row level security;

-- La prueba de 30 días de Pro: una vez por persona.
create table if not exists public.creem_trials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscription_id text,
  started_at timestamptz not null default now()
);
alter table public.creem_trials enable row level security;

create or replace function public.creem_access_until(p_status text, p_paid_until timestamptz) returns timestamptz
language sql immutable as $$
  select case
    when p_status in ('canceled', 'refunded') then null
    when p_status in ('past_due', 'unpaid', 'expired') then p_paid_until + interval '7 days'
    else p_paid_until end;
$$;

-- Pone en pro_members el mejor acceso de Creem de la persona. Nunca toca una fila 'manual' ni un Paddle vigente.
create or replace function public._creem_sync_pro(p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare best timestamptz; m public.pro_members;
begin
  select max(coalesce(s.access_until, '-infinity'::timestamptz)) into best
  from public.creem_subscriptions s where s.user_id = p_uid;
  select * into m from public.pro_members where user_id = p_uid for update;
  if m.user_id is not null and m.source = 'manual' then return 'pro_manual'; end if;
  if m.user_id is not null and m.tier = 'founder' and m.source <> 'creem' then return 'pro_founder'; end if;
  if m.user_id is not null and m.source = 'paddle' and (m.until is null or m.until > now()) then return 'pro_paddle'; end if;
  -- El puente de Paddle (pro_bridge) abierto también manda: eso se resuelve con pro_migration.
  if exists (select 1 from public.pro_bridge b where b.user_id = p_uid and b.closed_at is null and b.until > now()) then return 'pro_bridge'; end if;
  if best is null or best = '-infinity'::timestamptz then best := now(); end if;
  if m.user_id is null and best <= now() then return 'pro_none'; end if;
  insert into public.pro_members as t (user_id, tier, until, source)
  values (p_uid, 'pro', least(best, now() + interval '400 days'), 'creem')
  on conflict (user_id) do update set tier = 'pro', until = excluded.until, source = 'creem';
  return case when best > now() then 'pro_on' else 'pro_off' end;
end $$;

-- Premium por una orden pagada. Si ya es Premium por otra vía, la orden queda registrada y la fila no cambia.
create or replace function public._creem_grant_premium(p_uid uuid, p_order text) returns text
language plpgsql security definer set search_path = public as $$
declare pm public.premium_members;
begin
  select * into pm from public.premium_members where user_id = p_uid for update;
  if pm.user_id is null then
    insert into public.premium_members (user_id, source, txn_id) values (p_uid, 'creem', p_order);
    return 'premium';
  elsif pm.revoked_at is not null then
    update public.premium_members set source = 'creem', txn_id = p_order, revoked_at = null, gifted_by = null, since = now()
    where user_id = p_uid;
    return 'premium';
  end if;
  return 'premium_already';
end $$;

create or replace function public._creem_revoke_premium_keys(p_uid uuid, p_keys text[]) returns text
language plpgsql security definer set search_path = public as $$
begin
  update public.premium_members set revoked_at = now()
  where user_id = p_uid and source = 'creem' and txn_id = any(p_keys) and revoked_at is null;
  if not found then return 'premium_not_from_order'; end if;
  update public.canvases cv set data = jsonb_set(cv.data, '{published}',
      public._trim_room_to(cv.data->'published', public._room_limits(cv.user_id)))
  where cv.user_id = p_uid and cv.type = 'space' and jsonb_typeof(cv.data->'published') = 'object'
    and public._room_limits(cv.user_id) is not null
    and exists (select 1 from auth.users u where u.id = cv.user_id and u.created_at >= public._premium_from());
  return 'premium_revoked';
end $$;
revoke all on function public._creem_revoke_premium_keys(uuid, text[]) from public, anon, authenticated;

create or replace function public.creem_apply(p_n jsonb, p_payload jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id text := p_n->>'id';
  v_type text := p_n->>'type';
  v_mode text := p_n->>'mode';
  v_at timestamptz := (p_n->>'created_at')::timestamptz;
  v_kind text := p_n->>'kind';
  o jsonb := p_n->'order';
  sj jsonb := p_n->'sub';
  rf jsonb := p_n->'refund';
  uid uuid; meta uuid; s public.creem_subscriptions; s2 public.creem_subscriptions; ord public.creem_orders;
  v_status text; v_paid timestamptz; v_end timestamptz; v_sub text; v_txn text; v_total bigint; v_paid_amt bigint;
  v_full boolean; v_newer boolean; v_last timestamptz; v_bundle boolean; v_initial text; v_bord text; v_is_initial boolean;
  v_prem text; res text;
begin
  if v_id is null or v_type is null or v_at is null then return 'bad_event'; end if;
  -- Solo eventos REALES (Creem: mode = 'prod'). test / sandbox / local nunca llegan a dar acceso acá.
  if v_mode is distinct from 'prod' then return 'bad_mode'; end if;

  insert into public.creem_events (id, type, mode, created_at, object_id, normalized, payload)
  values (v_id, v_type, v_mode, v_at, p_n->>'object_id', p_n, p_payload)
  on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;

  begin meta := (p_n->>'user_id')::uuid; exception when others then meta := null; end;
  v_sub := coalesce(sj->>'id', rf->>'subscription_id');
  select user_id into uid from public.creem_subscriptions where id = v_sub;
  if uid is null then select user_id into uid from public.creem_orders where id = coalesce(o->>'id', rf->>'order_id'); end if;
  if uid is null and rf->>'transaction_id' is not null then
    select user_id into uid from public.creem_orders where transaction_id = rf->>'transaction_id' limit 1;
    if uid is null then select user_id into uid from public.creem_payments where transaction_id = rf->>'transaction_id'; end if;
    if uid is null then select user_id into uid from public.creem_subscriptions where initial_txn = rf->>'transaction_id' limit 1; end if;
  end if;
  if uid is null then select user_id into uid from public.creem_customers where customer_id = p_n->>'customer_id' limit 1; end if;
  uid := coalesce(uid, meta);

  if uid is null then res := 'no_user';
  elsif not exists (select 1 from auth.users u where u.id = uid) then res := 'no_user';
  end if;
  if res is not null then
    update public.creem_events set result = res, user_id = uid where id = v_id;
    return res;
  end if;

  if p_n->>'customer_id' is not null then
    insert into public.creem_customers as c (user_id, customer_id) values (uid, p_n->>'customer_id')
    on conflict (user_id) do update set customer_id = excluded.customer_id, updated_at = now();
  end if;

  -- ── checkout.completed ──
  if v_type = 'checkout.completed' then
    if o is null or v_kind is null then res := 'ignored_product';
    elsif coalesce(o->>'status', '') <> 'paid' and v_kind in ('premium', 'bundle') then res := 'order_unpaid';
    else
      insert into public.creem_orders (id, user_id, kind, product_id, transaction_id, subscription_id, amount_paid, currency, status, event_id)
      values (o->>'id', uid, v_kind, o->>'product_id', o->>'transaction_id', sj->>'id', (o->>'amount_paid')::int, o->>'currency', o->>'status', v_id)
      on conflict (id) do nothing;
      if not found then res := 'duplicate_order';
      elsif v_kind = 'premium' and coalesce(o->>'type', 'onetime') = 'onetime' then
        res := public._creem_grant_premium(uid, o->>'id');
      elsif v_kind = 'bundle' then
        -- Premium + Pro de la prueba, aunque el evento de la suscripción no llegue (o llegue antes).
        select * into s from public.creem_subscriptions where id = sj->>'id' for update;
        if exists (select 1 from public.creem_refunds r where r.full_refund
                   and (r.order_id = o->>'id' or (o->>'transaction_id' is not null and r.transaction_id = o->>'transaction_id')
                        or (sj->>'id' is not null and r.subscription_id = sj->>'id'))) then
          res := 'bundle_refunded_before';
        else
          v_prem := case when s.status = 'refunded' then 'premium_skip_refunded'
                         else public._creem_grant_premium(uid, coalesce(sj->>'id', o->>'id')) end;
          if sj->>'id' is null then
            res := 'bundle:' || v_prem || ':no_sub';
          else
            insert into public.creem_trials (user_id, subscription_id) values (uid, sj->>'id') on conflict (user_id) do nothing;
            v_end := coalesce((sj->>'period_end')::timestamptz, v_at + interval '30 days');
            insert into public.creem_subscriptions as t (id, user_id, product_id, customer_id, status, period_start, period_end,
              paid_until, access_until, trial, bundle, initial_txn, last_event_at, updated_at)
            values (sj->>'id', uid, coalesce(sj->>'product_id', o->>'product_id'), p_n->>'customer_id', coalesce(sj->>'status', 'trialing'),
              (sj->>'period_start')::timestamptz, v_end, v_end, v_end, true, true, o->>'transaction_id', '-infinity', now())
            on conflict (id) do update set
              bundle = true, trial = true,
              initial_txn = coalesce(t.initial_txn, excluded.initial_txn),
              customer_id = coalesce(t.customer_id, excluded.customer_id),
              period_end = coalesce(t.period_end, excluded.period_end),
              -- canceled es terminal y un reembolso ya cortó: no se extiende nada.
              paid_until = case when t.status in ('canceled', 'refunded') then t.paid_until else greatest(t.paid_until, excluded.paid_until) end,
              access_until = case when t.status in ('canceled', 'refunded') then t.access_until
                else public.creem_access_until(t.status, greatest(t.paid_until, excluded.paid_until)) end,
              updated_at = now();
            res := 'bundle:' || v_prem || ':' || public._creem_sync_pro(uid);
          end if;
        end if;
      else
        if sj is not null and sj->>'id' is not null then
          insert into public.creem_subscriptions (id, user_id, product_id, customer_id, status, period_start, period_end, last_event_at)
          values (sj->>'id', uid, coalesce(sj->>'product_id', o->>'product_id'), p_n->>'customer_id', coalesce(sj->>'status', 'pending'),
            (sj->>'period_start')::timestamptz, (sj->>'period_end')::timestamptz, '-infinity')
          on conflict (id) do nothing;
        end if;
        res := 'pro_checkout';
      end if;
    end if;

  -- ── subscription.* (Pro y bundle) ──
  -- canceled es terminal. paid y trialing nunca se descartan por viejos. En el bundle, trialing / paid también dan
  -- Premium (una vez; nunca después de un reembolso del pago inicial).
  elsif v_type like 'subscription.%' then
    if v_kind is null or v_kind not in ('pro', 'bundle') then res := 'ignored_product';
    else
      select * into s from public.creem_subscriptions where id = sj->>'id' for update;
      v_bundle := v_kind = 'bundle' or coalesce(s.bundle, false);
      v_end := (sj->>'period_end')::timestamptz;
      v_newer := s.id is null or v_at >= s.last_event_at;
      v_last := greatest(coalesce(s.last_event_at, '-infinity'::timestamptz), v_at);
      v_paid := s.paid_until;
      v_status := coalesce(s.status, 'pending');
      v_txn := sj->>'last_transaction_id';
      v_initial := coalesce(s.initial_txn, case when v_bundle and (v_type = 'subscription.trialing' or s.paid_until is null) then v_txn end);

      if s.status = 'canceled' and v_type <> 'subscription.canceled' then
        if v_type = 'subscription.paid' and v_txn is not null then
          insert into public.creem_payments (transaction_id, subscription_id, user_id, period_end, event_id)
          values (v_txn, sj->>'id', uid, v_end, v_id) on conflict (transaction_id) do nothing;
        end if;
        res := 'after_cancel';
        -- El Premium del bundle es permanente: si el checkout no llegó, igual se da (salvo reembolso del inicial).
        if v_bundle and v_type in ('subscription.trialing', 'subscription.paid')
           and not exists (select 1 from public.creem_refunds r where r.full_refund and r.subscription_id = sj->>'id') then
          res := res || ':' || public._creem_grant_premium(uid, sj->>'id');
        end if;
      elsif v_type = 'subscription.paid' then
        if v_txn is not null then
          insert into public.creem_payments (transaction_id, subscription_id, user_id, period_end, event_id)
          values (v_txn, sj->>'id', uid, v_end, v_id) on conflict (transaction_id) do nothing;
          if not found then res := 'duplicate_payment'; end if;
        end if;
        if res is null then
          v_paid := greatest(v_paid, v_end);
          if v_newer or s.status = 'refunded' or s.id is null then v_status := 'active'; end if;
          res := case when v_newer then 'paid' else 'paid_late' end;
        end if;
      elsif v_type = 'subscription.trialing' then
        v_paid := greatest(v_paid, v_end);
        insert into public.creem_trials (user_id, subscription_id) values (uid, sj->>'id') on conflict (user_id) do nothing;
        if v_newer and coalesce(s.status, '') <> 'refunded' then v_status := 'trialing'; end if;
        res := case when v_newer then 'trialing' else 'trialing_late' end;
      elsif not v_newer then res := 'stale';
      elsif v_type = 'subscription.expired' and v_paid is not null and v_end is not null and v_end < v_paid then
        res := 'stale_expired';
      else
        v_status := case v_type
          when 'subscription.scheduled_cancel' then 'scheduled_cancel'
          when 'subscription.past_due' then 'past_due'
          when 'subscription.unpaid' then 'unpaid'
          when 'subscription.expired' then 'expired'
          when 'subscription.canceled' then 'canceled'
          when 'subscription.paused' then 'paused'
          else coalesce(sj->>'status', s.status, 'active') end;
        if s.status = 'refunded' and v_status <> 'canceled' then v_status := 'refunded'; end if;
        res := 'synced';
      end if;

      if res not in ('duplicate_payment', 'stale', 'stale_expired') and res not like 'after_cancel%' then
        -- Premium del bundle: con el primer trialing / paid (el checkout puede llegar después o nunca).
        if v_bundle and v_type in ('subscription.trialing', 'subscription.paid') and coalesce(s.status, '') <> 'refunded'
           and not exists (select 1 from public.creem_refunds r where r.full_refund and r.subscription_id = sj->>'id') then
          v_prem := public._creem_grant_premium(uid, sj->>'id');
        end if;
        insert into public.creem_subscriptions as t (id, user_id, product_id, customer_id, status, period_start, period_end,
          paid_until, access_until, canceled_at, trial, bundle, initial_txn, last_event_at, updated_at)
        values (sj->>'id', uid, sj->>'product_id', p_n->>'customer_id', v_status, (sj->>'period_start')::timestamptz, v_end,
          v_paid, case when v_status in ('canceled', 'refunded') then now() else public.creem_access_until(v_status, v_paid) end,
          (sj->>'canceled_at')::timestamptz, v_type = 'subscription.trialing', v_bundle, v_initial, v_last, now())
        on conflict (id) do update set
          product_id = coalesce(excluded.product_id, t.product_id), customer_id = coalesce(excluded.customer_id, t.customer_id),
          status = excluded.status,
          period_start = case when v_newer then coalesce(excluded.period_start, t.period_start) else t.period_start end,
          period_end = case when v_newer then coalesce(excluded.period_end, t.period_end) else t.period_end end,
          paid_until = excluded.paid_until, access_until = excluded.access_until,
          canceled_at = coalesce(excluded.canceled_at, t.canceled_at),
          trial = t.trial or excluded.trial, bundle = t.bundle or excluded.bundle,
          initial_txn = coalesce(t.initial_txn, excluded.initial_txn),
          last_event_at = excluded.last_event_at, updated_at = now();
        res := res || ':' || public._creem_sync_pro(uid) || coalesce(':' || v_prem, '');
      end if;
    end if;

  -- ── refund.created / dispute.created ──
  elsif v_type in ('refund.created', 'dispute.created') then
    if rf is null then res := 'bad_refund';
    elsif v_type = 'refund.created' and coalesce(rf->>'status', '') <> 'succeeded' then res := 'refund_not_succeeded';
    else
      v_txn := rf->>'transaction_id';
      select * into ord from public.creem_orders
      where id = rf->>'order_id' or (v_txn is not null and transaction_id = v_txn) limit 1;
      v_paid_amt := coalesce((rf->>'transaction_amount')::bigint, ord.amount_paid);
      select coalesce(sum(amount), 0) into v_total from public.creem_refunds where transaction_id = v_txn and kind = 'refund';
      v_total := greatest(v_total + coalesce((rf->>'amount')::bigint, 0), coalesce((rf->>'transaction_refunded')::bigint, 0));
      v_full := v_type = 'dispute.created' or (v_paid_amt is not null and v_paid_amt > 0 and v_total >= v_paid_amt);
      v_sub := coalesce(nullif(rf->>'subscription_id', ''),
        (select p.subscription_id from public.creem_payments p where p.transaction_id = v_txn),
        case when ord.kind in ('pro', 'bundle') then ord.subscription_id end,
        (select x.id from public.creem_subscriptions x where v_txn is not null and x.initial_txn = v_txn and x.user_id = uid limit 1));

      insert into public.creem_refunds (id, kind, user_id, transaction_id, order_id, subscription_id, amount, full_refund, event_id)
      values (rf->>'id', case when v_type = 'dispute.created' then 'dispute' else 'refund' end, uid, v_txn,
        coalesce(rf->>'order_id', ord.id), v_sub, (rf->>'amount')::int, v_full, v_id)
      on conflict (id) do nothing;
      if not found then res := 'duplicate_refund';
      elsif not v_full then res := 'partial_refund';
      elsif ord.id is not null and ord.kind = 'premium' then
        update public.creem_orders set revoked_at = now() where id = ord.id and revoked_at is null;
        res := public._creem_revoke_premium_keys(uid, array[ord.id]);
      else
        if v_sub is not null then select * into s2 from public.creem_subscriptions where id = v_sub and user_id = uid; end if;
        v_bundle := ord.kind = 'bundle' or coalesce(s2.bundle, false);
        if v_bundle then
          -- ¿Es el pago inicial (los 4,99)? Con la transacción conocida, se compara; si no, la orden del bundle lo dice.
          select bo.id into v_bord from public.creem_orders bo
          where bo.kind = 'bundle' and bo.user_id = uid and (bo.id = ord.id or (v_sub is not null and bo.subscription_id = v_sub)) limit 1;
          v_initial := coalesce(s2.initial_txn, (select bo.transaction_id from public.creem_orders bo where bo.id = v_bord));
          v_is_initial := case when v_txn is not null and v_initial is not null then v_txn = v_initial else ord.kind = 'bundle' end;
        end if;
        if v_bundle and v_is_initial then
          if v_bord is not null then update public.creem_orders set revoked_at = now() where id = v_bord and revoked_at is null; end if;
          v_prem := public._creem_revoke_premium_keys(uid, array_remove(array[v_sub, v_bord], null));
          if v_sub is not null then
            update public.creem_subscriptions set status = 'refunded', access_until = now(), updated_at = now()
            where id = v_sub and user_id = uid;
          end if;
          res := 'bundle_refunded:' || v_prem || ':' || public._creem_sync_pro(uid);
        elsif v_sub is not null then
          update public.creem_subscriptions set status = 'refunded', access_until = now(), updated_at = now()
          where id = v_sub and user_id = uid;
          if ord.id is not null and ord.kind = 'pro' then update public.creem_orders set revoked_at = now() where id = ord.id and revoked_at is null; end if;
          res := 'pro_refunded:' || public._creem_sync_pro(uid);
        else
          res := 'refund_unmatched';
        end if;
      end if;
    end if;

  else
    res := 'skipped';
  end if;

  update public.creem_events set result = res, user_id = uid where id = v_id;
  return res;
end $$;
revoke all on function public.creem_apply(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.creem_apply(jsonb, jsonb) to service_role;

create or replace function public.creem_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then jsonb_build_object('allowed', false) else jsonb_build_object(
    'allowed', true,
    'premium', public.premium_of(auth.uid()),
    'pro', public.pro_tier(auth.uid()) is not null,
    'customer', exists (select 1 from public.creem_customers c where c.user_id = auth.uid()),
    -- Premium + 30 días de Pro en un checkout: sin Premium, sin Pro y sin prueba ni suscripción antes.
    'bundle_ok', not public.premium_of(auth.uid()) and public.pro_tier(auth.uid()) is null
      and not exists (select 1 from public.creem_trials t where t.user_id = auth.uid())
      and not exists (select 1 from public.creem_subscriptions s where s.user_id = auth.uid())
      and not exists (select 1 from public.paddle_subscriptions p where p.user_id = auth.uid()),
    -- Pro vigente de Paddle o del puente: todavía no puede comprar Pro en Creem (va con pro_migration).
    'paddle_pro', exists (select 1 from public.pro_members m where m.user_id = auth.uid() and m.source = 'paddle'
        and (m.until is null or m.until > now()))
      or exists (select 1 from public.pro_bridge b where b.user_id = auth.uid() and b.closed_at is null and b.until > now())
  ) end;
$$;
revoke all on function public.creem_status() from public, anon;
grant execute on function public.creem_status() to authenticated;

create or replace function public.creem_my_customer() returns text
language sql stable security definer set search_path = public as $$
  select c.customer_id from public.creem_customers c
  where c.user_id = auth.uid();
$$;
revoke all on function public.creem_my_customer() from public, anon;
grant execute on function public.creem_my_customer() to authenticated;

-- Al vencer un Pro de Creem: lo que sobra va a pro_locked 3 días (misma lógica que premium_lapse_tick para Paddle,
-- que no se toca).
create or replace function public.creem_lapse_tick() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; c record; lim jsonb; xd record; xp record; n int := 0;
begin
  for r in
    select m.user_id, m.until from public.pro_members m
    where m.source = 'creem' and m.until is not null and m.until < now() and m.until > now() - interval '30 days'
      and m.lapse_done is distinct from m.until
    limit 200
  loop
    lim := public._room_limits(r.user_id);
    if lim is not null then
      select cv.id, cv.data into c from public.canvases cv
      where cv.user_id = r.user_id and cv.type = 'space' order by cv.created_at limit 1;
      if c.id is not null then
        select * into xd from public._room_extras(c.data, lim);
        select * into xp from public._room_extras(c.data->'published', lim);
        if jsonb_array_length(xd.images) + jsonb_array_length(xp.images) + jsonb_array_length(xd.stickers)
           + jsonb_array_length(xp.stickers) > 0 or xd.music is not null or xp.music is not null then
          insert into public.pro_locked as l (user_id, images, stickers, music, until)
          values (r.user_id,
            (select coalesce(jsonb_agg(distinct e), '[]') from jsonb_array_elements(xd.images || xp.images) e),
            (select coalesce(jsonb_agg(distinct e), '[]') from jsonb_array_elements(xd.stickers || xp.stickers) e),
            coalesce(xd.music, xp.music), now() + interval '3 days')
          on conflict (user_id) do update set
            images = l.images || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(excluded.images) x
              where not exists (select 1 from jsonb_array_elements(l.images) y where y->>'id' = x->>'id')),
            stickers = l.stickers || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(excluded.stickers) x
              where not exists (select 1 from jsonb_array_elements(l.stickers) y where y->>'id' = x->>'id')),
            music = coalesce(excluded.music, l.music),
            until = greatest(l.until, excluded.until);
          update public.canvases set data = case when jsonb_typeof(public._trim_room_to(data, lim)->'published') = 'object'
              then jsonb_set(public._trim_room_to(data, lim), '{published}', public._trim_room_to(data->'published', lim))
              else public._trim_room_to(data, lim) end
          where id = c.id;
          n := n + 1;
        end if;
      end if;
    end if;
    update public.pro_members set lapse_done = r.until where user_id = r.user_id;
  end loop;
  return n;
end $$;
revoke all on function public.creem_lapse_tick() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'creem-lapse') then perform cron.unschedule('creem-lapse'); end if;
  perform cron.schedule('creem-lapse', '*/10 * * * *', 'select public.creem_lapse_tick()');
end $$;

commit;
