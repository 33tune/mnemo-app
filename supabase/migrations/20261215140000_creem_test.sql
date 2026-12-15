-- Creem en MODO TEST (2026-12-15, rama creem-test, con OK del usuario). SOLO AGREGA:
--   · premium_members.source acepta además 'creem_test' (el check se amplía; ninguna fila cambia).
--   · tablas creem_test_* y funciones creem_test_* / _creem_test_*.
-- No toca paddle-webhook, paddle_apply, premium_apply, Fundador ni ninguna fila existente.
-- Los eventos de test solo pueden cambiar cuentas de creem_test_allowlist: cualquier otra queda 'not_allowed'.
-- Volver atrás: docs/creem-test/rollback.sql.
begin;

-- ── 1. premium_members.source + 'creem_test' (una transacción; el check nuevo valida las filas, no las cambia) ──────
alter table public.premium_members drop constraint if exists premium_members_source_check;
alter table public.premium_members add constraint premium_members_source_check
  check (source in ('paddle', 'gift', 'pro', 'manual', 'creem_test'));

-- ── 2. Tablas (sin policies = solo service_role; las que la persona lee tienen "solo lo suyo") ──────────────────────
-- Cuentas que los eventos de test pueden tocar. Se cargan a mano (SQL Editor). Obligatoria.
create table if not exists public.creem_test_allowlist (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  added_at timestamptz not null default now()
);
alter table public.creem_test_allowlist enable row level security;

-- Cada evento una sola vez (id del evento). Un reenvío manual trae otro id: por eso también son únicas la orden,
-- la transacción (pago) y el reembolso, en sus tablas.
create table if not exists public.creem_test_events (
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
alter table public.creem_test_events enable row level security;

create table if not exists public.creem_test_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null,
  updated_at timestamptz not null default now()
);
alter table public.creem_test_customers enable row level security;

-- Órdenes de checkout (Premium = onetime; Pro = recurring). Una orden da Premium una sola vez.
create table if not exists public.creem_test_orders (
  id text primary key,                 -- ord_…
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('premium', 'pro')),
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
create index if not exists creem_test_orders_txn on public.creem_test_orders (transaction_id) where transaction_id is not null;
alter table public.creem_test_orders enable row level security;

-- Suscripciones Pro. paid_until solo lo mueven subscription.paid y subscription.trialing; active / update /
-- scheduled_cancel solo sincronizan. access_until = hasta cuándo da Pro (creem_test_access_until).
create table if not exists public.creem_test_subscriptions (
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
  last_event_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists creem_test_subscriptions_user on public.creem_test_subscriptions (user_id);
alter table public.creem_test_subscriptions enable row level security;
drop policy if exists creem_test_subs_read_own on public.creem_test_subscriptions;
create policy creem_test_subs_read_own on public.creem_test_subscriptions for select to authenticated using (user_id = auth.uid());

-- Cobros de Pro (subscription.paid), uno por transacción.
create table if not exists public.creem_test_payments (
  transaction_id text primary key,     -- tran_…
  subscription_id text,
  user_id uuid not null references auth.users(id) on delete cascade,
  period_end timestamptz,
  event_id text,
  created_at timestamptz not null default now()
);
alter table public.creem_test_payments enable row level security;

-- Reembolsos y reclamos, uno por id. Solo el total (lo reembolsado alcanza lo pagado) quita el acceso.
create table if not exists public.creem_test_refunds (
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
create index if not exists creem_test_refunds_txn on public.creem_test_refunds (transaction_id) where transaction_id is not null;
alter table public.creem_test_refunds enable row level security;

-- La prueba de 30 días de Pro: una vez por persona.
create table if not exists public.creem_test_trials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscription_id text,
  started_at timestamptz not null default now()
);
alter table public.creem_test_trials enable row level security;

-- ── 3. Acceso ──────────────────────────────────────────────────────────────────────────────────────────────────
-- Hasta cuándo da Pro una suscripción. paid_until = fin del período pago (o de la prueba).
--   trialing / active / scheduled_cancel / paused → paid_until
--   past_due / unpaid / expired (Creem puede reintentar) → paid_until + 7 días de gracia
--   canceled (único terminal) / refunded → ya
create or replace function public.creem_test_access_until(p_status text, p_paid_until timestamptz) returns timestamptz
language sql immutable as $$
  select case
    when p_status in ('canceled', 'refunded') then null
    when p_status in ('past_due', 'unpaid', 'expired') then p_paid_until + interval '7 days'
    else p_paid_until end;
$$;

-- Pone en pro_members el mejor acceso de Creem de la persona. Nunca toca una fila 'manual' ni un Paddle vigente.
create or replace function public._creem_test_sync_pro(p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare best timestamptz; m public.pro_members;
begin
  select max(coalesce(s.access_until, '-infinity'::timestamptz)) into best
  from public.creem_test_subscriptions s where s.user_id = p_uid;
  select * into m from public.pro_members where user_id = p_uid for update;
  if m.user_id is not null and m.source = 'manual' then return 'pro_manual'; end if;
  if m.user_id is not null and m.tier = 'founder' and m.source <> 'creem_test' then return 'pro_founder'; end if;
  if m.user_id is not null and m.source = 'paddle' and (m.until is null or m.until > now()) then return 'pro_paddle'; end if;
  if best is null or best = '-infinity'::timestamptz then best := now(); end if;
  if m.user_id is null and best <= now() then return 'pro_none'; end if;
  insert into public.pro_members as t (user_id, tier, until, source)
  values (p_uid, 'pro', least(best, now() + interval '400 days'), 'creem_test')
  on conflict (user_id) do update set tier = 'pro', until = excluded.until, source = 'creem_test';
  return case when best > now() then 'pro_on' else 'pro_off' end;
end $$;

-- Premium por una orden pagada. Si ya es Premium por otra vía, la orden queda registrada y la fila no cambia.
create or replace function public._creem_test_grant_premium(p_uid uuid, p_order text) returns text
language plpgsql security definer set search_path = public as $$
declare pm public.premium_members;
begin
  select * into pm from public.premium_members where user_id = p_uid for update;
  if pm.user_id is null then
    insert into public.premium_members (user_id, source, txn_id) values (p_uid, 'creem_test', p_order);
    return 'premium';
  elsif pm.revoked_at is not null then
    update public.premium_members set source = 'creem_test', txn_id = p_order, revoked_at = null, gifted_by = null, since = now()
    where user_id = p_uid;
    return 'premium';
  end if;
  return 'premium_already';
end $$;

-- Quita el Premium que dio esa orden (y recorta lo publicado, como premium_apply con un reembolso de Paddle).
create or replace function public._creem_test_revoke_premium(p_uid uuid, p_order text) returns text
language plpgsql security definer set search_path = public as $$
begin
  update public.premium_members set revoked_at = now()
  where user_id = p_uid and source = 'creem_test' and txn_id = p_order and revoked_at is null;
  if not found then return 'premium_not_from_order'; end if;
  update public.canvases cv set data = jsonb_set(cv.data, '{published}',
      public._trim_room_to(cv.data->'published', public._room_limits(cv.user_id)))
  where cv.user_id = p_uid and cv.type = 'space' and jsonb_typeof(cv.data->'published') = 'object'
    and public._room_limits(cv.user_id) is not null
    and exists (select 1 from auth.users u where u.id = cv.user_id and u.created_at >= public._premium_from());
  return 'premium_revoked';
end $$;

-- ── 4. El webhook ──────────────────────────────────────────────────────────────────────────────────────────────
-- p_n: el evento normalizado por supabase/functions/creem-webhook-test/core.ts. p_payload: el JSON crudo.
create or replace function public.creem_test_apply(p_n jsonb, p_payload jsonb) returns text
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
  uid uuid; meta uuid; s public.creem_test_subscriptions; ord public.creem_test_orders;
  v_status text; v_paid timestamptz; v_end timestamptz; v_sub text; v_txn text; v_total bigint; v_paid_amt bigint;
  v_full boolean; v_newer boolean; v_last timestamptz; res text;
begin
  if v_id is null or v_type is null or v_at is null then return 'bad_event'; end if;
  -- Segunda barrera del modo (la primera está en la edge function).
  if v_mode is null or v_mode not in ('test', 'sandbox', 'local') then return 'bad_mode'; end if;

  insert into public.creem_test_events (id, type, mode, created_at, object_id, normalized, payload)
  values (v_id, v_type, v_mode, v_at, p_n->>'object_id', p_n, p_payload)
  on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;

  -- ¿De quién es? Primero el dueño que la base ya conoce (suscripción, orden, cliente); la metadata solo para lo nuevo.
  begin meta := (p_n->>'user_id')::uuid; exception when others then meta := null; end;
  v_sub := coalesce(sj->>'id', rf->>'subscription_id');
  select user_id into uid from public.creem_test_subscriptions where id = v_sub;
  if uid is null then select user_id into uid from public.creem_test_orders where id = coalesce(o->>'id', rf->>'order_id'); end if;
  if uid is null and rf->>'transaction_id' is not null then
    select user_id into uid from public.creem_test_orders where transaction_id = rf->>'transaction_id' limit 1;
    if uid is null then select user_id into uid from public.creem_test_payments where transaction_id = rf->>'transaction_id'; end if;
  end if;
  if uid is null then select user_id into uid from public.creem_test_customers where customer_id = p_n->>'customer_id' limit 1; end if;
  uid := coalesce(uid, meta);

  if uid is null then res := 'no_user';
  elsif not exists (select 1 from public.creem_test_allowlist a where a.user_id = uid) then res := 'not_allowed';
  elsif not exists (select 1 from auth.users u where u.id = uid) then res := 'no_user';
  end if;
  if res is not null then
    update public.creem_test_events set result = res, user_id = uid where id = v_id;
    return res;
  end if;

  if p_n->>'customer_id' is not null then
    insert into public.creem_test_customers as c (user_id, customer_id) values (uid, p_n->>'customer_id')
    on conflict (user_id) do update set customer_id = excluded.customer_id, updated_at = now();
  end if;

  -- ── checkout.completed ──
  if v_type = 'checkout.completed' then
    if o is null or v_kind is null then res := 'ignored_product';
    elsif coalesce(o->>'status', '') <> 'paid' and v_kind = 'premium' then res := 'order_unpaid';
    else
      insert into public.creem_test_orders (id, user_id, kind, product_id, transaction_id, subscription_id, amount_paid, currency, status, event_id)
      values (o->>'id', uid, v_kind, o->>'product_id', o->>'transaction_id', sj->>'id', (o->>'amount_paid')::int, o->>'currency', o->>'status', v_id)
      on conflict (id) do nothing;
      if not found then res := 'duplicate_order';
      elsif v_kind = 'premium' and coalesce(o->>'type', 'onetime') = 'onetime' then
        res := public._creem_test_grant_premium(uid, o->>'id');
      else
        -- Pro: el acceso lo dan subscription.trialing / subscription.paid. Acá solo se anota de quién es la suscripción.
        if sj is not null and sj->>'id' is not null then
          insert into public.creem_test_subscriptions (id, user_id, product_id, customer_id, status, period_start, period_end, last_event_at)
          values (sj->>'id', uid, coalesce(sj->>'product_id', o->>'product_id'), p_n->>'customer_id', coalesce(sj->>'status', 'pending'),
            (sj->>'period_start')::timestamptz, (sj->>'period_end')::timestamptz, '-infinity')
          on conflict (id) do nothing;
        end if;
        res := 'pro_checkout';
      end if;
    end if;

  -- ── subscription.* ──
  -- Reglas: canceled es terminal (nada la reabre). paid y trialing nunca se descartan por viejos: se registran y
  -- extienden paid_until, sin hacer retroceder el estado. El resto, si es más viejo que el último evento, se ignora.
  elsif v_type like 'subscription.%' then
    if v_kind is distinct from 'pro' then res := 'ignored_product';
    else
      select * into s from public.creem_test_subscriptions where id = sj->>'id' for update;
      v_end := (sj->>'period_end')::timestamptz;
      v_newer := s.id is null or v_at >= s.last_event_at;
      v_last := greatest(coalesce(s.last_event_at, '-infinity'::timestamptz), v_at);
      v_paid := s.paid_until;
      v_status := coalesce(s.status, 'pending');
      v_txn := sj->>'last_transaction_id';

      if s.status = 'canceled' and v_type <> 'subscription.canceled' then
        -- Terminal: un cobro tardío solo queda anotado (para no repetirlo); no reabre nada.
        if v_type = 'subscription.paid' and v_txn is not null then
          insert into public.creem_test_payments (transaction_id, subscription_id, user_id, period_end, event_id)
          values (v_txn, sj->>'id', uid, v_end, v_id) on conflict (transaction_id) do nothing;
        end if;
        res := 'after_cancel';
      elsif v_type = 'subscription.paid' then
        if v_txn is not null then
          insert into public.creem_test_payments (transaction_id, subscription_id, user_id, period_end, event_id)
          values (v_txn, sj->>'id', uid, v_end, v_id) on conflict (transaction_id) do nothing;
          if not found then res := 'duplicate_payment'; end if;
        end if;
        if res is null then
          v_paid := greatest(v_paid, v_end);
          -- Un cobro nuevo reabre una suscripción reembolsada; el estado solo avanza con un evento más nuevo.
          if v_newer or s.status = 'refunded' or s.id is null then v_status := 'active'; end if;
          res := case when v_newer then 'paid' else 'paid_late' end;
        end if;
      elsif v_type = 'subscription.trialing' then
        v_paid := greatest(v_paid, v_end);
        insert into public.creem_test_trials (user_id, subscription_id) values (uid, sj->>'id') on conflict (user_id) do nothing;
        if v_newer and coalesce(s.status, '') <> 'refunded' then v_status := 'trialing'; end if;
        res := case when v_newer then 'trialing' else 'trialing_late' end;
      elsif not v_newer then res := 'stale';
      -- Un expired viejo: el período ya se renovó después (lo pagado va más allá de su fin de período).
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
          else coalesce(sj->>'status', s.status, 'active') end;   -- active / update: solo sincronizan
        -- Un reembolso total ya cortó esta suscripción: solo un cobro nuevo la vuelve a abrir.
        if s.status = 'refunded' and v_status <> 'canceled' then v_status := 'refunded'; end if;
        res := 'synced';
      end if;

      if res not in ('duplicate_payment', 'after_cancel', 'stale', 'stale_expired') then
        insert into public.creem_test_subscriptions as t (id, user_id, product_id, customer_id, status, period_start, period_end,
          paid_until, access_until, canceled_at, trial, last_event_at, updated_at)
        values (sj->>'id', uid, sj->>'product_id', p_n->>'customer_id', v_status, (sj->>'period_start')::timestamptz, v_end,
          v_paid, case when v_status in ('canceled', 'refunded') then now() else public.creem_test_access_until(v_status, v_paid) end,
          (sj->>'canceled_at')::timestamptz, v_type = 'subscription.trialing', v_last, now())
        on conflict (id) do update set
          product_id = coalesce(excluded.product_id, t.product_id), customer_id = coalesce(excluded.customer_id, t.customer_id),
          status = excluded.status,
          period_start = case when v_newer then coalesce(excluded.period_start, t.period_start) else t.period_start end,
          period_end = case when v_newer then coalesce(excluded.period_end, t.period_end) else t.period_end end,
          paid_until = excluded.paid_until, access_until = excluded.access_until,
          canceled_at = coalesce(excluded.canceled_at, t.canceled_at),
          trial = t.trial or excluded.trial, last_event_at = excluded.last_event_at, updated_at = now();
        res := res || ':' || public._creem_test_sync_pro(uid);
      end if;
    end if;

  -- ── refund.created / dispute.created ──
  elsif v_type in ('refund.created', 'dispute.created') then
    if rf is null then res := 'bad_refund';
    elsif v_type = 'refund.created' and coalesce(rf->>'status', '') <> 'succeeded' then res := 'refund_not_succeeded';
    else
      v_txn := rf->>'transaction_id';
      select * into ord from public.creem_test_orders
      where id = rf->>'order_id' or (v_txn is not null and transaction_id = v_txn) limit 1;
      -- Lo pagado en esa transacción: el dato de Creem, o lo que anotamos de la orden.
      v_paid_amt := coalesce((rf->>'transaction_amount')::bigint, ord.amount_paid);
      select coalesce(sum(amount), 0) into v_total from public.creem_test_refunds where transaction_id = v_txn and kind = 'refund';
      v_total := greatest(v_total + coalesce((rf->>'amount')::bigint, 0), coalesce((rf->>'transaction_refunded')::bigint, 0));
      v_full := v_type = 'dispute.created' or (v_paid_amt is not null and v_paid_amt > 0 and v_total >= v_paid_amt);

      insert into public.creem_test_refunds (id, kind, user_id, transaction_id, order_id, subscription_id, amount, full_refund, event_id)
      values (rf->>'id', case when v_type = 'dispute.created' then 'dispute' else 'refund' end, uid, v_txn,
        coalesce(rf->>'order_id', ord.id), rf->>'subscription_id', (rf->>'amount')::int, v_full, v_id)
      on conflict (id) do nothing;
      if not found then res := 'duplicate_refund';
      elsif not v_full then res := 'partial_refund';   -- un reembolso parcial no quita nada
      elsif ord.id is not null and ord.kind = 'premium' then
        update public.creem_test_orders set revoked_at = now() where id = ord.id and revoked_at is null;
        res := public._creem_test_revoke_premium(uid, ord.id);
      else
        -- Pro: la suscripción sale del reembolso, del cobro anotado, o de la orden del checkout (el 1.er cobro de
        -- Pro puede llegar sin subscription_id).
        v_sub := coalesce(nullif(rf->>'subscription_id', ''),
          (select p.subscription_id from public.creem_test_payments p where p.transaction_id = v_txn),
          case when ord.kind = 'pro' then ord.subscription_id end);
        if v_sub is not null then
          update public.creem_test_subscriptions set status = 'refunded', access_until = now(), updated_at = now()
          where id = v_sub and user_id = uid;
          if ord.id is not null then update public.creem_test_orders set revoked_at = now() where id = ord.id and revoked_at is null; end if;
          res := 'pro_refunded:' || public._creem_test_sync_pro(uid);
        else
          res := 'refund_unmatched';
        end if;
      end if;
    end if;

  else
    res := 'skipped';
  end if;

  update public.creem_test_events set result = res, user_id = uid where id = v_id;
  return res;
end $$;
revoke all on function public.creem_test_apply(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.creem_test_apply(jsonb, jsonb) to service_role;
revoke all on function public._creem_test_sync_pro(uuid) from public, anon, authenticated;
revoke all on function public._creem_test_grant_premium(uuid, text) from public, anon, authenticated;
revoke all on function public._creem_test_revoke_premium(uuid, text) from public, anon, authenticated;

-- ── 5. Lo que ve la persona (solo de sí misma): el checkout del servidor y /pro lo usan ───────────────────────────
create or replace function public.creem_test_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then jsonb_build_object('allowed', false) else jsonb_build_object(
    'allowed', exists (select 1 from public.creem_test_allowlist a where a.user_id = auth.uid()),
    'premium', public.premium_of(auth.uid()),
    'pro', public.pro_tier(auth.uid()) is not null,
    'customer', exists (select 1 from public.creem_test_customers c where c.user_id = auth.uid()),
    -- 30 días gratis, una vez: Premium, sin Pro, sin prueba ni suscripción antes (ni en Creem ni en Paddle).
    'trial_ok', public.premium_of(auth.uid()) and public.pro_tier(auth.uid()) is null
      and not exists (select 1 from public.creem_test_trials t where t.user_id = auth.uid())
      and not exists (select 1 from public.creem_test_subscriptions s where s.user_id = auth.uid())
      and not exists (select 1 from public.paddle_subscriptions p where p.user_id = auth.uid())
  ) end;
$$;
revoke all on function public.creem_test_status() from public, anon;
grant execute on function public.creem_test_status() to authenticated;

-- El portal de Creem lo abre el servidor con la clave secreta: necesita el customer_id de quien lo pide.
create or replace function public.creem_test_my_customer() returns text
language sql stable security definer set search_path = public as $$
  select c.customer_id from public.creem_test_customers c
  where c.user_id = auth.uid() and exists (select 1 from public.creem_test_allowlist a where a.user_id = auth.uid());
$$;
revoke all on function public.creem_test_my_customer() from public, anon;
grant execute on function public.creem_test_my_customer() to authenticated;

commit;
