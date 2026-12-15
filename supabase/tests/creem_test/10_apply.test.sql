-- Pruebas de creem_test_apply (Postgres local, después de 00_stub.sql y la migración). Falla con la primera diferencia.
\set ON_ERROR_STOP on
set client_min_messages = notice;

create function pg_temp.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: % (se esperaba %)', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;
-- Un evento normalizado (lo mismo que arma core.ts).
create function pg_temp.ev(id text, type text, at timestamptz, extra jsonb, mode text default 'test') returns text language sql as $$
  select public.creem_test_apply(jsonb_build_object('id', id, 'type', type, 'mode', mode, 'created_at', at) || extra, '{}'::jsonb) $$;
create function pg_temp.sub(id text, status text, pend timestamptz, txn text default null, uid text default null) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'pro', 'customer_id', 'cust_' || coalesce(uid, 'x'), 'user_id', uid,
    'sub', jsonb_build_object('id', id, 'status', status, 'product_id', 'prod_pro', 'period_start', now(), 'period_end', pend,
      'last_transaction_id', txn)) $$;
create function pg_temp.near(a timestamptz, b timestamptz) returns boolean language sql as $$ select abs(extract(epoch from a - b)) < 120 $$;

-- Cuentas: 1 permitida, 2 NO permitida, 3 permitida con Fundador manual, 4 permitida, 5 permitida con Paddle vigente, 6 permitida.
insert into auth.users (id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid from generate_series(1, 6) i;
insert into public.creem_test_allowlist (user_id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid from unnest(array[1, 3, 4, 5, 6]) i;
insert into public.pro_members (user_id, tier, serial, until, source) values ('00000000-0000-0000-0000-000000000003', 'founder', 1, null, 'manual');
insert into public.pro_members (user_id, tier, until, source) values ('00000000-0000-0000-0000-000000000005', 'pro', now() + interval '20 days', 'paddle');
insert into public.paddle_subscriptions values ('sub_paddle5', '00000000-0000-0000-0000-000000000005', 'active');

\set u1 '''00000000-0000-0000-0000-000000000001'''
\set u4 '''00000000-0000-0000-0000-000000000004'''

-- ── Premium: compra, duplicados, cuenta no permitida, modo ──
select pg_temp.eq('premium: compra', pg_temp.ev('e1', 'checkout.completed', now(), jsonb_build_object('kind', 'premium', 'user_id', :u1, 'customer_id', 'cust_1',
  'order', jsonb_build_object('id', 'ord_1', 'type', 'onetime', 'status', 'paid', 'product_id', 'prod_prem', 'transaction_id', 'tran_p1', 'amount_paid', 499))), 'premium');
select pg_temp.eq('premium: fila creem_test', (select source || ':' || txn_id from public.premium_members where user_id = :u1), 'creem_test:ord_1');
select pg_temp.eq('mismo evento', pg_temp.ev('e1', 'checkout.completed', now(), '{}'), 'duplicate');
select pg_temp.eq('reenvío manual (id nuevo, misma orden)', pg_temp.ev('e1b', 'checkout.completed', now(), jsonb_build_object('kind', 'premium', 'user_id', :u1,
  'order', jsonb_build_object('id', 'ord_1', 'type', 'onetime', 'status', 'paid', 'amount_paid', 499))), 'duplicate_order');
select pg_temp.eq('cuenta no permitida', pg_temp.ev('e2', 'checkout.completed', now(), jsonb_build_object('kind', 'premium', 'user_id', '00000000-0000-0000-0000-000000000002',
  'order', jsonb_build_object('id', 'ord_2', 'type', 'onetime', 'status', 'paid', 'amount_paid', 499))), 'not_allowed');
select pg_temp.eq('no permitida: sin Premium', (select count(*) from public.premium_members where user_id = '00000000-0000-0000-0000-000000000002')::int, 0);
select pg_temp.eq('modo prod: rechazado', pg_temp.ev('e3', 'checkout.completed', now(), jsonb_build_object('user_id', :u1), 'prod'), 'bad_mode');
select pg_temp.eq('modo prod: no queda registrado', (select count(*) from public.creem_test_events where id = 'e3')::int, 0);
select pg_temp.eq('modo sandbox: aceptado y registrado', pg_temp.ev('e3s', 'credits.granted', now(), jsonb_build_object('user_id', :u1), 'sandbox'), 'skipped');
select pg_temp.eq('modo local: aceptado', pg_temp.ev('e3l', 'credits.granted', now(), jsonb_build_object('user_id', :u1), 'local'), 'skipped');
select pg_temp.eq('modo guardado', (select mode from public.creem_test_events where id = 'e3s'), 'sandbox');

-- ── Pro: prueba, pago, sincronización, orden, expired viejo ──
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select pg_temp.eq('status: prueba posible', (public.creem_test_status()->>'trial_ok')::boolean, true);
select pg_temp.eq('checkout de Pro', pg_temp.ev('e10', 'checkout.completed', now(), jsonb_build_object('kind', 'pro', 'user_id', :u1, 'customer_id', 'cust_1',
  'order', jsonb_build_object('id', 'ord_10', 'type', 'recurring', 'status', 'paid', 'amount_paid', 0),
  'sub', jsonb_build_object('id', 'sub_1', 'status', 'trialing'))), 'pro_checkout');
select pg_temp.eq('trialing', pg_temp.ev('e11', 'subscription.trialing', now() + interval '1 s', pg_temp.sub('sub_1', 'trialing', now() + interval '30 days')), 'trialing:pro_on');
select pg_temp.eq('trialing: Pro 30 días', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '30 days'), true);
select pg_temp.eq('trialing: fuente creem_test', (select source from public.pro_members where user_id = :u1), 'creem_test');
select pg_temp.eq('status: prueba usada', (public.creem_test_status()->>'trial_ok')::boolean, false);
select pg_temp.eq('active solo sincroniza', pg_temp.ev('e12', 'subscription.active', now() + interval '2 s', pg_temp.sub('sub_1', 'active', now() + interval '60 days')), 'synced:pro_on');
select pg_temp.eq('active no extiende', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '30 days'), true);
select pg_temp.eq('update solo sincroniza', pg_temp.ev('e12u', 'subscription.update', now() + interval '3 s', pg_temp.sub('sub_1', 'active', now() + interval '90 days')), 'synced:pro_on');
select pg_temp.eq('update no extiende', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '30 days'), true);
select pg_temp.eq('paid extiende', pg_temp.ev('e13', 'subscription.paid', now() + interval '4 s', pg_temp.sub('sub_1', 'active', now() + interval '60 days', 'tran_1')), 'paid:pro_on');
select pg_temp.eq('paid: hasta el fin del período', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '60 days'), true);
select pg_temp.eq('reenvío del mismo cobro', pg_temp.ev('e13b', 'subscription.paid', now() + interval '5 s', pg_temp.sub('sub_1', 'active', now() + interval '60 days', 'tran_1')), 'duplicate_payment');
select pg_temp.eq('evento viejo', pg_temp.ev('e14', 'subscription.canceled', now() - interval '1 hour', pg_temp.sub('sub_1', 'canceled', now() + interval '30 days')), 'stale');
select pg_temp.eq('expired viejo (ya se renovó)', pg_temp.ev('e15', 'subscription.expired', now() + interval '6 s', pg_temp.sub('sub_1', 'expired', now() + interval '30 days')), 'stale_expired');
select pg_temp.eq('expired viejo: Pro intacto', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '60 days'), true);

-- ── Pago fallido y vencimiento: gracia de 7 días; solo canceled es terminal ──
select pg_temp.eq('past_due', pg_temp.ev('e16', 'subscription.past_due', now() + interval '7 s', pg_temp.sub('sub_1', 'past_due', now() + interval '60 days')), 'synced:pro_on');
select pg_temp.eq('past_due: +7 días', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '67 days'), true);
select pg_temp.eq('expired actual = gracia', pg_temp.ev('e17', 'subscription.expired', now() + interval '8 s', pg_temp.sub('sub_1', 'expired', now() + interval '60 days')), 'synced:pro_on');
select pg_temp.eq('expired: +7 días', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '67 days'), true);
select pg_temp.eq('reintento cobrado', pg_temp.ev('e18', 'subscription.paid', now() + interval '9 s', pg_temp.sub('sub_1', 'active', now() + interval '90 days', 'tran_2')), 'paid:pro_on');
select pg_temp.eq('cancelación programada', pg_temp.ev('e19', 'subscription.scheduled_cancel', now() + interval '10 s', pg_temp.sub('sub_1', 'scheduled_cancel', now() + interval '90 days')), 'synced:pro_on');
select pg_temp.eq('programada: hasta lo pagado, sin gracia', pg_temp.near((select until from public.pro_members where user_id = :u1), now() + interval '90 days'), true);
select pg_temp.eq('canceled (terminal)', pg_temp.ev('e20', 'subscription.canceled', now() + interval '11 s', pg_temp.sub('sub_1', 'canceled', now() + interval '90 days')), 'synced:pro_off');
select pg_temp.eq('canceled: sin Pro', public.pro_tier(:u1), null::text);
select pg_temp.eq('canceled: conserva Premium', public.premium_of(:u1), true);

-- ── Reembolsos: parcial no quita, total sí; reenvío ──
select pg_temp.eq('reembolso parcial', pg_temp.ev('e21', 'refund.created', now(), jsonb_build_object('refund', jsonb_build_object('id', 'ref_1', 'status', 'succeeded',
  'amount', 100, 'transaction_id', 'tran_p1', 'transaction_amount', 499, 'order_id', 'ord_1'))), 'partial_refund');
select pg_temp.eq('parcial: sigue Premium', public.premium_of(:u1), true);
select pg_temp.eq('reembolso pendiente', pg_temp.ev('e21p', 'refund.created', now(), jsonb_build_object('refund', jsonb_build_object('id', 'ref_p', 'status', 'pending',
  'amount', 399, 'transaction_id', 'tran_p1', 'order_id', 'ord_1'))), 'refund_not_succeeded');
select pg_temp.eq('reembolso que completa el total', pg_temp.ev('e22', 'refund.created', now(), jsonb_build_object('refund', jsonb_build_object('id', 'ref_2', 'status', 'succeeded',
  'amount', 399, 'transaction_id', 'tran_p1', 'transaction_amount', 499, 'order_id', 'ord_1'))), 'premium_revoked');
select pg_temp.eq('total: sin Premium', public.premium_of(:u1), false);
select pg_temp.eq('reenvío del reembolso (id nuevo de evento)', pg_temp.ev('e22b', 'refund.created', now(), jsonb_build_object('refund', jsonb_build_object('id', 'ref_2', 'status', 'succeeded',
  'amount', 399, 'transaction_id', 'tran_p1', 'transaction_amount', 499, 'order_id', 'ord_1'))), 'duplicate_refund');

-- Reembolso total de un cobro de Pro.
select pg_temp.eq('cuenta 4: cobro', pg_temp.ev('e30', 'subscription.paid', now(), pg_temp.sub('sub_4', 'active', now() + interval '30 days', 'tran_4', '00000000-0000-0000-0000-000000000004')), 'paid:pro_on');
select pg_temp.eq('cuenta 4: reembolso total', pg_temp.ev('e31', 'refund.created', now(), jsonb_build_object('refund', jsonb_build_object('id', 'ref_4', 'status', 'succeeded',
  'amount', 349, 'transaction_id', 'tran_4', 'transaction_amount', 349, 'subscription_id', 'sub_4'))), 'pro_refunded:pro_off');
select pg_temp.eq('cuenta 4: sin Pro', public.pro_tier(:u4), null::text);
select pg_temp.eq('cuenta 4: un active tardío no lo reabre', pg_temp.ev('e32', 'subscription.active', now() + interval '1 s', pg_temp.sub('sub_4', 'active', now() + interval '30 days')), 'synced:pro_off');

-- ── Lo que nunca se toca ──
select pg_temp.eq('Fundador manual', pg_temp.ev('e40', 'subscription.paid', now(), pg_temp.sub('sub_3', 'active', now() + interval '30 days', 'tran_3', '00000000-0000-0000-0000-000000000003')), 'paid:pro_manual');
select pg_temp.eq('Fundador manual intacto', (select tier || ':' || serial || ':' || source || ':' || coalesce(until::text, 'sin fin') from public.pro_members where user_id = '00000000-0000-0000-0000-000000000003'), 'founder:1:manual:sin fin');
select pg_temp.eq('Paddle vigente', pg_temp.ev('e41', 'subscription.paid', now(), pg_temp.sub('sub_5', 'active', now() + interval '90 days', 'tran_5', '00000000-0000-0000-0000-000000000005')), 'paid:pro_paddle');
select pg_temp.eq('Paddle vigente intacto', (select source from public.pro_members where user_id = '00000000-0000-0000-0000-000000000005'), 'paddle');
select pg_temp.eq('producto desconocido', public.creem_test_apply(jsonb_build_object('id', 'e42', 'type', 'subscription.paid', 'mode', 'test', 'created_at', now(),
  'kind', null, 'user_id', '00000000-0000-0000-0000-000000000006', 'sub', jsonb_build_object('id', 'sub_6', 'period_end', now() + interval '30 days')), '{}'), 'ignored_product');

-- Reclamo (dispute) = total.
select pg_temp.eq('cuenta 6: Premium', pg_temp.ev('e50', 'checkout.completed', now(), jsonb_build_object('kind', 'premium', 'user_id', '00000000-0000-0000-0000-000000000006',
  'order', jsonb_build_object('id', 'ord_6', 'type', 'onetime', 'status', 'paid', 'transaction_id', 'tran_6', 'amount_paid', 499))), 'premium');
select pg_temp.eq('cuenta 6: reclamo', pg_temp.ev('e51', 'dispute.created', now(), jsonb_build_object('refund', jsonb_build_object('id', 'dis_6', 'status', 'dispute',
  'amount', 499, 'transaction_id', 'tran_6'))), 'premium_revoked');

-- ── (a) Un paid que llega después de un active más nuevo no se descarta ──
insert into auth.users (id) values ('00000000-0000-0000-0000-000000000007'), ('00000000-0000-0000-0000-000000000008');
insert into public.creem_test_allowlist (user_id) values ('00000000-0000-0000-0000-000000000007'), ('00000000-0000-0000-0000-000000000008');
select pg_temp.eq('a: active más nuevo llega primero', pg_temp.ev('e60', 'subscription.active', now() + interval '10 s',
  pg_temp.sub('sub_7', 'active', now() + interval '30 days', null, '00000000-0000-0000-0000-000000000007')), 'synced:pro_none');
select pg_temp.eq('a: el paid con fecha anterior igual cuenta', pg_temp.ev('e61', 'subscription.paid', now() + interval '5 s',
  pg_temp.sub('sub_7', 'active', now() + interval '30 days', 'tran_7', '00000000-0000-0000-0000-000000000007')), 'paid_late:pro_on');
select pg_temp.eq('a: Pro hasta lo pagado', pg_temp.near((select until from public.pro_members where user_id = '00000000-0000-0000-0000-000000000007'), now() + interval '30 days'), true);
select pg_temp.eq('a: el estado no retrocede', (select status || ':' || (last_event_at > now() + interval '8 s')::text from public.creem_test_subscriptions where id = 'sub_7'), 'active:true');
select pg_temp.eq('a: un trialing tardío tampoco se descarta', pg_temp.ev('e62', 'subscription.trialing', now() + interval '1 s',
  pg_temp.sub('sub_7', 'trialing', now() + interval '40 days', null, '00000000-0000-0000-0000-000000000007')), 'trialing_late:pro_on');
select pg_temp.eq('a: trialing tardío extiende sin volver a trialing', (select status from public.creem_test_subscriptions where id = 'sub_7'), 'active');
select pg_temp.eq('a: extendido', pg_temp.near((select until from public.pro_members where user_id = '00000000-0000-0000-0000-000000000007'), now() + interval '40 days'), true);

-- ── (b) canceled es terminal: nada con id y fecha nuevos la reabre (cuenta 1, sub_1 cancelada) ──
select pg_temp.eq('b: trialing después de cancelar', pg_temp.ev('e70', 'subscription.trialing', now() + interval '1 hour', pg_temp.sub('sub_1', 'trialing', now() + interval '30 days')), 'after_cancel');
select pg_temp.eq('b: active después de cancelar', pg_temp.ev('e71', 'subscription.active', now() + interval '2 hour', pg_temp.sub('sub_1', 'active', now() + interval '30 days')), 'after_cancel');
select pg_temp.eq('b: past_due después de cancelar', pg_temp.ev('e72', 'subscription.past_due', now() + interval '3 hour', pg_temp.sub('sub_1', 'past_due', now() + interval '30 days')), 'after_cancel');
select pg_temp.eq('b: paid después de cancelar', pg_temp.ev('e73', 'subscription.paid', now() + interval '4 hour', pg_temp.sub('sub_1', 'active', now() + interval '120 days', 'tran_late')), 'after_cancel');
select pg_temp.eq('b: sigue cancelada', (select status from public.creem_test_subscriptions where id = 'sub_1'), 'canceled');
select pg_temp.eq('b: sigue sin Pro', public.pro_tier(:u1), null::text);

-- ── (c) Reembolso total del 1.er cobro de Pro sin subscription_id ──
select pg_temp.eq('c: checkout de Pro pagado', pg_temp.ev('e80', 'checkout.completed', now(), jsonb_build_object('kind', 'pro', 'user_id', '00000000-0000-0000-0000-000000000008',
  'customer_id', 'cust_8', 'order', jsonb_build_object('id', 'ord_8', 'type', 'recurring', 'status', 'paid', 'transaction_id', 'tran_8', 'amount_paid', 349),
  'sub', jsonb_build_object('id', 'sub_8', 'status', 'active'))), 'pro_checkout');
select pg_temp.eq('c: paid (sin transacción en el evento)', pg_temp.ev('e81', 'subscription.paid', now() + interval '1 s',
  pg_temp.sub('sub_8', 'active', now() + interval '30 days', null, '00000000-0000-0000-0000-000000000008')), 'paid:pro_on');
select pg_temp.eq('c: reembolso total sin subscription_id', pg_temp.ev('e82', 'refund.created', now() + interval '2 s', jsonb_build_object('refund',
  jsonb_build_object('id', 'ref_8', 'status', 'succeeded', 'amount', 349, 'transaction_id', 'tran_8', 'transaction_amount', 349))), 'pro_refunded:pro_off');
select pg_temp.eq('c: sin Pro', public.pro_tier('00000000-0000-0000-0000-000000000008'), null::text);
select pg_temp.eq('c: orden marcada', (select revoked_at is not null from public.creem_test_orders where id = 'ord_8'), true);

-- Nada fuera de la lista tocó pro_members.
select pg_temp.eq('filas creem_test solo de permitidas', (select count(*) from public.pro_members m where m.source = 'creem_test'
  and not exists (select 1 from public.creem_test_allowlist a where a.user_id = m.user_id))::int, 0);
\echo TODO OK
