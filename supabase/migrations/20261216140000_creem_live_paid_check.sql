begin;

-- Creem REAL: Premium solo con el pago inicial verificado (2026-12-16, rama creem-live, pedido del usuario).
-- La primera compra real (bundle con la prueba en Free por error del producto) cobró 0 USD y dio Premium. Desde acá:
-- Premium (solo o en el bundle) se da únicamente si el pago inicial fue >= 4,99 USD antes de impuestos
-- (amount_paid - tax_amount, en USD). Con 0, menos o sin dato: no se da y queda una alerta en creem_alerts
-- (sin dato en un evento de la suscripción: espera a la orden del checkout). Pro de la suscripción sigue igual.
-- creem_ignored: ids de compras borradas a mano (sub / orden / transacción) cuyos avisos tardíos no hacen nada.
-- Solo agrega (tablas y columnas nuevas) y reemplaza creem_apply. No toca test, Paddle ni el puente.

alter table public.creem_subscriptions add column if not exists initial_paid integer;   -- centavos USD, sin impuestos
alter table public.creem_subscriptions add column if not exists initial_ok boolean;     -- null = todavía no se sabe

create table if not exists public.creem_alerts (
  id bigserial primary key,
  event_id text,
  user_id uuid,
  kind text not null,                  -- bundle_underpaid · premium_underpaid
  detail jsonb,
  created_at timestamptz not null default now()
);
alter table public.creem_alerts enable row level security;

create table if not exists public.creem_ignored (
  key text primary key,                -- sub_… / ord_… / tran_…
  user_id uuid,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.creem_ignored enable row level security;

-- 4,99 USD = 499 centavos, antes de impuestos.
create or replace function public._creem_pre_tax(t jsonb) returns integer
language sql immutable as $$
  select case when jsonb_typeof(t->'amount_paid') = 'number'
    then (t->>'amount_paid')::numeric::int - coalesce(case when jsonb_typeof(t->'tax_amount') = 'number' then (t->>'tax_amount')::numeric::int end, 0) end;
$$;

create or replace function public._creem_initial_ok(t jsonb) returns boolean
language sql immutable as $$
  select coalesce(upper(t->>'currency') = 'USD' and public._creem_pre_tax(t) >= 499, false);
$$;

create or replace function public._creem_alert(p_event text, p_uid uuid, p_kind text, p_detail jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.creem_alerts (event_id, user_id, kind, detail) values (p_event, p_uid, p_kind, p_detail);
$$;
revoke all on function public._creem_alert(text, uuid, text, jsonb) from public, anon, authenticated;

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
  v_prem text; res text; v_ok boolean; v_pre integer; v_evt_ok boolean; v_evt_pre integer;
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
  -- Compras borradas a mano (creem_ignored): sus avisos tardíos o reintentos no hacen nada.
  if exists (select 1 from public.creem_ignored i
             where i.key in (v_sub, o->>'id', o->>'transaction_id', rf->>'order_id', rf->>'transaction_id')) then
    update public.creem_events set result = 'ignored_reset', user_id = meta where id = v_id;
    return 'ignored_reset';
  end if;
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
        if public._creem_initial_ok(o) then
          res := public._creem_grant_premium(uid, o->>'id');
        else
          perform public._creem_alert(v_id, uid, 'premium_underpaid', jsonb_build_object('order', o->>'id', 'amount_paid', o->'amount_paid', 'tax_amount', o->'tax_amount', 'currency', o->'currency'));
          res := 'premium_underpaid';
        end if;
      elsif v_kind = 'bundle' then
        -- Premium + Pro de la prueba, aunque el evento de la suscripción no llegue (o llegue antes).
        select * into s from public.creem_subscriptions where id = sj->>'id' for update;
        if exists (select 1 from public.creem_refunds r where r.full_refund
                   and (r.order_id = o->>'id' or (o->>'transaction_id' is not null and r.transaction_id = o->>'transaction_id')
                        or (sj->>'id' is not null and r.subscription_id = sj->>'id'))) then
          res := 'bundle_refunded_before';
        else
          -- Premium solo con el pago inicial verificado (>= 4,99 USD antes de impuestos). Con 0 o menos: sin Premium y alerta.
          v_ok := public._creem_initial_ok(o);
          v_pre := public._creem_pre_tax(o);
          if not v_ok then
            perform public._creem_alert(v_id, uid, 'bundle_underpaid', jsonb_build_object('order', o->>'id', 'sub', sj->>'id',
              'amount_paid', o->'amount_paid', 'tax_amount', o->'tax_amount', 'currency', o->'currency'));
          end if;
          v_prem := case when s.status = 'refunded' then 'premium_skip_refunded'
                         when not v_ok then 'premium_underpaid'
                         else public._creem_grant_premium(uid, coalesce(sj->>'id', o->>'id')) end;
          if sj->>'id' is null then
            res := 'bundle:' || v_prem || ':no_sub';
          else
            insert into public.creem_trials (user_id, subscription_id) values (uid, sj->>'id') on conflict (user_id) do nothing;
            v_end := coalesce((sj->>'period_end')::timestamptz, v_at + interval '30 days');
            insert into public.creem_subscriptions as t (id, user_id, product_id, customer_id, status, period_start, period_end,
              paid_until, access_until, trial, bundle, initial_txn, initial_paid, initial_ok, last_event_at, updated_at)
            values (sj->>'id', uid, coalesce(sj->>'product_id', o->>'product_id'), p_n->>'customer_id', coalesce(sj->>'status', 'trialing'),
              (sj->>'period_start')::timestamptz, v_end, v_end, v_end, true, true, o->>'transaction_id', v_pre, v_ok, '-infinity', now())
            on conflict (id) do update set
              bundle = true, trial = true,
              -- La orden del checkout es la fuente del pago inicial: manda sobre lo que dijo un evento de la suscripción.
              initial_paid = coalesce(excluded.initial_paid, t.initial_paid), initial_ok = excluded.initial_ok,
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
      -- Pago inicial del bundle: lo dice la orden del checkout (s.initial_ok); si todavía no llegó, el cobro inicial
      -- expandido en este evento. Sin dato no se da Premium (espera al checkout).
      v_ok := s.initial_ok;
      if v_bundle and v_ok is null and v_type in ('subscription.trialing', 'subscription.paid')
         and v_txn is not null and v_txn = v_initial and jsonb_typeof(sj->'last_tx') = 'object' then
        v_evt_ok := public._creem_initial_ok(sj->'last_tx');
        v_evt_pre := public._creem_pre_tax(sj->'last_tx');
        v_ok := v_evt_ok;
        if not v_evt_ok then
          perform public._creem_alert(v_id, uid, 'bundle_underpaid', jsonb_build_object('sub', sj->>'id', 'transaction', v_txn,
            'amount_paid', sj->'last_tx'->'amount_paid', 'tax_amount', sj->'last_tx'->'tax_amount', 'currency', sj->'last_tx'->'currency'));
        end if;
      end if;

      if s.status = 'canceled' and v_type <> 'subscription.canceled' then
        if v_type = 'subscription.paid' and v_txn is not null then
          insert into public.creem_payments (transaction_id, subscription_id, user_id, period_end, event_id)
          values (v_txn, sj->>'id', uid, v_end, v_id) on conflict (transaction_id) do nothing;
        end if;
        res := 'after_cancel';
        -- El Premium del bundle es permanente: si el checkout no llegó, igual se da (salvo reembolso del inicial).
        if v_bundle and v_type in ('subscription.trialing', 'subscription.paid') and coalesce(v_ok, false)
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
          v_prem := case when v_ok then public._creem_grant_premium(uid, sj->>'id')
                         when v_ok is null then 'premium_pending' else 'premium_underpaid' end;
        end if;
        insert into public.creem_subscriptions as t (id, user_id, product_id, customer_id, status, period_start, period_end,
          paid_until, access_until, canceled_at, trial, bundle, initial_txn, initial_paid, initial_ok, last_event_at, updated_at)
        values (sj->>'id', uid, sj->>'product_id', p_n->>'customer_id', v_status, (sj->>'period_start')::timestamptz, v_end,
          v_paid, case when v_status in ('canceled', 'refunded') then now() else public.creem_access_until(v_status, v_paid) end,
          (sj->>'canceled_at')::timestamptz, v_type = 'subscription.trialing', v_bundle, v_initial, v_evt_pre, v_evt_ok, v_last, now())
        on conflict (id) do update set
          product_id = coalesce(excluded.product_id, t.product_id), customer_id = coalesce(excluded.customer_id, t.customer_id),
          status = excluded.status,
          period_start = case when v_newer then coalesce(excluded.period_start, t.period_start) else t.period_start end,
          period_end = case when v_newer then coalesce(excluded.period_end, t.period_end) else t.period_end end,
          paid_until = excluded.paid_until, access_until = excluded.access_until,
          canceled_at = coalesce(excluded.canceled_at, t.canceled_at),
          trial = t.trial or excluded.trial, bundle = t.bundle or excluded.bundle,
          initial_txn = coalesce(t.initial_txn, excluded.initial_txn),
          initial_paid = coalesce(t.initial_paid, excluded.initial_paid), initial_ok = coalesce(t.initial_ok, excluded.initial_ok),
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

commit;
