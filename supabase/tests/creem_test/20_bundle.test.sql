-- Pruebas del bundle (Premium + 30 días de Pro en un checkout). Después de 10_apply.test.sql, en la misma base.
\set ON_ERROR_STOP on
set client_min_messages = notice;

create or replace function pg_temp.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: % (se esperaba %)', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;
create or replace function pg_temp.ev(id text, type text, at timestamptz, extra jsonb, mode text default 'test') returns text language sql as $$
  select public.creem_test_apply(jsonb_build_object('id', id, 'type', type, 'mode', mode, 'created_at', at) || extra, '{}'::jsonb) $$;
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
-- checkout.completed del bundle (4,99 pagados, suscripción en prueba)
create or replace function pg_temp.co(n int, txn text, sub text default null, status text default 'paid') returns jsonb language sql as $$
  select jsonb_build_object('kind', 'bundle', 'user_id', pg_temp.u(n), 'customer_id', 'cust_' || n,
    'order', jsonb_build_object('id', 'ord_' || n, 'type', 'recurring', 'status', status, 'product_id', 'prod_bundle', 'transaction_id', txn, 'amount_paid', 499),
    'sub', case when sub is null then null else jsonb_build_object('id', sub, 'status', 'trialing', 'product_id', 'prod_bundle', 'period_end', now() + interval '30 days') end) $$;
create or replace function pg_temp.bs(n int, sub text, status text, pend timestamptz, txn text default null) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'bundle', 'customer_id', 'cust_' || n, 'user_id', pg_temp.u(n),
    'sub', jsonb_build_object('id', sub, 'status', status, 'product_id', 'prod_bundle', 'period_start', now(), 'period_end', pend,
      'last_transaction_id', txn)) $$;
create or replace function pg_temp.rf(id text, amount int, txn text, ord text default null, sub text default null, paid int default null) returns jsonb language sql as $$
  select jsonb_build_object('refund', jsonb_build_object('id', id, 'status', 'succeeded', 'amount', amount, 'transaction_id', txn,
    'order_id', ord, 'subscription_id', sub, 'transaction_amount', paid)) $$;
create or replace function pg_temp.near(a timestamptz, b timestamptz) returns boolean language sql as $$ select abs(extract(epoch from a - b)) < 120 $$;
create or replace function pg_temp.counts(n int) returns text language sql as $$
  select (select count(*) from public.premium_members where user_id = pg_temp.u(n) and revoked_at is null) || '/' ||
         (select count(*) from public.creem_test_trials where user_id = pg_temp.u(n)) || '/' ||
         (select count(*) from public.creem_test_orders where user_id = pg_temp.u(n)) || '/' ||
         (select count(*) from public.creem_test_subscriptions where user_id = pg_temp.u(n)) $$;

insert into auth.users (id) select pg_temp.u(n) from generate_series(11, 19) n;
insert into public.creem_test_allowlist (user_id) select pg_temp.u(n) from generate_series(11, 19) n;

-- ── Orden 1: checkout → trialing ──
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
select pg_temp.eq('status: bundle posible', (public.creem_test_status()->>'bundle_ok')::boolean, true);
select pg_temp.eq('11 checkout', pg_temp.ev('b11a', 'checkout.completed', now(), pg_temp.co(11, 'tran_11', 'sub_11')), 'bundle:premium:pro_on');
select pg_temp.eq('11 Premium permanente', (select source || ':' || txn_id from public.premium_members where user_id = pg_temp.u(11)), 'creem_test:sub_11');
select pg_temp.eq('11 Pro 30 días', pg_temp.near((select until from public.pro_members where user_id = pg_temp.u(11)), now() + interval '30 days'), true);
select pg_temp.eq('11 trialing después', pg_temp.ev('b11b', 'subscription.trialing', now() + interval '1 s', pg_temp.bs(11, 'sub_11', 'trialing', now() + interval '30 days', 'tran_11')), 'trialing:pro_on:premium_already');
select pg_temp.eq('11 checkout reenviado', pg_temp.ev('b11c', 'checkout.completed', now(), pg_temp.co(11, 'tran_11', 'sub_11')), 'duplicate_order');
select pg_temp.eq('11 trialing reenviado (id nuevo)', pg_temp.ev('b11d', 'subscription.trialing', now() + interval '2 s', pg_temp.bs(11, 'sub_11', 'trialing', now() + interval '30 days', 'tran_11')), 'trialing:pro_on:premium_already');
select pg_temp.eq('11 sin duplicados (premium/prueba/orden/suscripción)', pg_temp.counts(11), '1/1/1/1');
select pg_temp.eq('11 status: ya no hay bundle', (public.creem_test_status()->>'bundle_ok')::boolean, false);
select pg_temp.eq('11 status: ni prueba de Pro aparte', (public.creem_test_status()->>'trial_ok')::boolean, false);

-- ── Orden 2: trialing → checkout ──
select pg_temp.eq('12 trialing primero', pg_temp.ev('b12a', 'subscription.trialing', now(), pg_temp.bs(12, 'sub_12', 'trialing', now() + interval '30 days', 'tran_12')), 'trialing:pro_on:premium');
select pg_temp.eq('12 checkout después', pg_temp.ev('b12b', 'checkout.completed', now() - interval '1 s', pg_temp.co(12, 'tran_12', 'sub_12')), 'bundle:premium_already:pro_on');
select pg_temp.eq('12 sin duplicados', pg_temp.counts(12), '1/1/1/1');
select pg_temp.eq('12 estado sigue trialing', (select status || ':' || initial_txn || ':' || bundle::text from public.creem_test_subscriptions where id = 'sub_12'), 'trialing:tran_12:true');

-- ── Solo checkout; después cancela: queda Premium ──
select pg_temp.eq('13 solo checkout', pg_temp.ev('b13a', 'checkout.completed', now(), pg_temp.co(13, 'tran_13', 'sub_13')), 'bundle:premium:pro_on');
select pg_temp.eq('13 cancela', pg_temp.ev('b13b', 'subscription.canceled', now() + interval '1 s', pg_temp.bs(13, 'sub_13', 'canceled', now() + interval '30 days')), 'synced:pro_off');
select pg_temp.eq('13 sin Pro', public.pro_tier(pg_temp.u(13)), null::text);
select pg_temp.eq('13 conserva Premium', public.premium_of(pg_temp.u(13)), true);
select pg_temp.eq('13 trialing tardío no reabre', pg_temp.ev('b13c', 'subscription.trialing', now() + interval '2 s', pg_temp.bs(13, 'sub_13', 'trialing', now() + interval '30 days', 'tran_13')), 'after_cancel:premium_already');
select pg_temp.eq('13 sigue sin Pro', public.pro_tier(pg_temp.u(13)), null::text);

-- ── Solo trialing; renueva; reembolso total de la RENOVACIÓN: se va Pro, queda Premium ──
select pg_temp.eq('14 solo trialing', pg_temp.ev('b14a', 'subscription.trialing', now(), pg_temp.bs(14, 'sub_14', 'trialing', now() + interval '30 days', 'tran_14')), 'trialing:pro_on:premium');
select pg_temp.eq('14 renovación', pg_temp.ev('b14b', 'subscription.paid', now() + interval '1 s', pg_temp.bs(14, 'sub_14', 'active', now() + interval '60 days', 'tran_14b')), 'paid:pro_on:premium_already');
select pg_temp.eq('14 Pro sigue por mes', pg_temp.near((select until from public.pro_members where user_id = pg_temp.u(14)), now() + interval '60 days'), true);
select pg_temp.eq('14 reembolso de la renovación', pg_temp.ev('b14c', 'refund.created', now() + interval '2 s', pg_temp.rf('ref_14', 349, 'tran_14b', null, 'sub_14', 349)), 'pro_refunded:pro_off');
select pg_temp.eq('14 conserva Premium', public.premium_of(pg_temp.u(14)), true);

-- ── Reembolso total del pago inicial (solo con la orden): se van Premium y Pro; nada lo vuelve a dar ──
select pg_temp.eq('15 checkout', pg_temp.ev('b15a', 'checkout.completed', now(), pg_temp.co(15, 'tran_15', 'sub_15')), 'bundle:premium:pro_on');
select pg_temp.eq('15 trialing', pg_temp.ev('b15b', 'subscription.trialing', now() + interval '1 s', pg_temp.bs(15, 'sub_15', 'trialing', now() + interval '30 days', 'tran_15')), 'trialing:pro_on:premium_already');
select pg_temp.eq('15 reembolso del inicial', pg_temp.ev('b15c', 'refund.created', now() + interval '2 s', pg_temp.rf('ref_15', 499, null, 'ord_15')), 'bundle_refunded:premium_revoked:pro_off');
select pg_temp.eq('15 sin Premium', public.premium_of(pg_temp.u(15)), false);
select pg_temp.eq('15 sin Pro', public.pro_tier(pg_temp.u(15)), null::text);
select pg_temp.eq('15 trialing tardío no devuelve nada', pg_temp.ev('b15d', 'subscription.trialing', now() + interval '3 s', pg_temp.bs(15, 'sub_15', 'trialing', now() + interval '30 days', 'tran_15')), 'trialing:pro_off');
select pg_temp.eq('15 sigue sin Premium', public.premium_of(pg_temp.u(15)), false);
select pg_temp.eq('15 reembolso reenviado', pg_temp.ev('b15e', 'refund.created', now() + interval '4 s', pg_temp.rf('ref_15', 499, null, 'ord_15')), 'duplicate_refund');

-- ── Reembolso del inicial solo con la transacción (nunca llegó el checkout) ──
select pg_temp.eq('16 solo trialing', pg_temp.ev('b16a', 'subscription.trialing', now(), pg_temp.bs(16, 'sub_16', 'trialing', now() + interval '30 days', 'tran_16')), 'trialing:pro_on:premium');
select pg_temp.eq('16 reembolso por transacción', pg_temp.ev('b16b', 'refund.created', now() + interval '1 s', pg_temp.rf('ref_16', 499, 'tran_16', null, null, 499)), 'bundle_refunded:premium_revoked:pro_off');
select pg_temp.eq('16 sin Premium ni Pro', public.premium_of(pg_temp.u(16))::text || ':' || coalesce(public.pro_tier(pg_temp.u(16)), 'none'), 'false:none');
select pg_temp.eq('16 checkout tardío no devuelve nada', pg_temp.ev('b16c', 'checkout.completed', now() + interval '2 s', pg_temp.co(16, 'tran_16', 'sub_16')), 'bundle_refunded_before');
select pg_temp.eq('16 sigue sin Premium', public.premium_of(pg_temp.u(16)), false);

-- ── Parcial no quita; reclamo sí; impago no da nada ──
select pg_temp.eq('17 checkout', pg_temp.ev('b17a', 'checkout.completed', now(), pg_temp.co(17, 'tran_17', 'sub_17')), 'bundle:premium:pro_on');
select pg_temp.eq('17 parcial', pg_temp.ev('b17b', 'refund.created', now() + interval '1 s', pg_temp.rf('ref_17', 200, 'tran_17', 'ord_17', null, 499)), 'partial_refund');
select pg_temp.eq('17 sigue todo', public.premium_of(pg_temp.u(17))::text || ':' || public.pro_tier(pg_temp.u(17)), 'true:pro');
select pg_temp.eq('18 checkout sin pagar', pg_temp.ev('b18a', 'checkout.completed', now(), pg_temp.co(18, 'tran_18', 'sub_18', 'pending')), 'order_unpaid');
select pg_temp.eq('18 nada', pg_temp.counts(18), '0/0/0/0');
select pg_temp.eq('19 checkout', pg_temp.ev('b19a', 'checkout.completed', now(), pg_temp.co(19, 'tran_19', 'sub_19')), 'bundle:premium:pro_on');
select pg_temp.eq('19 reclamo', pg_temp.ev('b19b', 'dispute.created', now() + interval '1 s', jsonb_build_object('refund',
  jsonb_build_object('id', 'dis_19', 'status', 'dispute', 'amount', 499, 'transaction_id', 'tran_19'))), 'bundle_refunded:premium_revoked:pro_off');

-- ── Cuenta no permitida; quien tuvo Paddle no ve el bundle ──
select pg_temp.eq('no permitida', pg_temp.ev('b20', 'checkout.completed', now(), jsonb_build_object('kind', 'bundle', 'user_id', '00000000-0000-0000-0000-000000000002',
  'order', jsonb_build_object('id', 'ord_x2', 'status', 'paid', 'amount_paid', 499), 'sub', jsonb_build_object('id', 'sub_x2'))), 'not_allowed');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
select pg_temp.eq('con Paddle: sin bundle', (public.creem_test_status()->>'bundle_ok')::boolean, false);
\echo TODO OK
