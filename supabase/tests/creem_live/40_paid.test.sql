-- Creem REAL: Premium solo con el pago inicial verificado (>= 4,99 USD antes de impuestos) y compras ignoradas.
\set ON_ERROR_STOP on
set client_min_messages = notice;

create or replace function pg_temp.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: % (se esperaba %)', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;
create or replace function pg_temp.pev(id text, type text, at timestamptz, extra jsonb) returns text language sql as $$
  select public.creem_apply(jsonb_build_object('id', id, 'type', type, 'mode', 'prod', 'created_at', at) || extra, '{}'::jsonb) $$;
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
-- checkout del bundle con lo que Creem dice que se pagó
create or replace function pg_temp.pco(n int, paid jsonb, tax jsonb default '0', cur text default 'USD') returns jsonb language sql as $$
  select jsonb_build_object('kind', 'bundle', 'user_id', pg_temp.u(n), 'customer_id', 'cust_' || n,
    'order', jsonb_strip_nulls(jsonb_build_object('id', 'ord_' || n, 'type', 'recurring', 'status', 'paid', 'product_id', 'prod_bundle',
      'transaction_id', 'tran_' || n, 'amount_paid', paid, 'tax_amount', tax, 'currency', cur)),
    'sub', jsonb_build_object('id', 'sub_' || n, 'status', 'active', 'product_id', 'prod_bundle', 'period_end', now() + interval '30 days')) $$;
create or replace function pg_temp.pbs(n int, txn text, last_tx jsonb) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'bundle', 'user_id', pg_temp.u(n), 'customer_id', 'cust_' || n,
    'sub', jsonb_build_object('id', 'sub_' || n, 'status', 'active', 'product_id', 'prod_bundle', 'period_start', now(),
      'period_end', now() + interval '30 days', 'last_transaction_id', txn, 'last_tx', last_tx)) $$;
create or replace function pg_temp.ptx(paid int, tax int default 0, cur text default 'USD') returns jsonb language sql as $$
  select jsonb_build_object('amount_paid', paid, 'tax_amount', tax, 'currency', cur) $$;
create or replace function pg_temp.prem(n int) returns boolean language sql as $$
  select exists (select 1 from public.premium_members where user_id = pg_temp.u(n) and revoked_at is null) $$;
create or replace function pg_temp.pro(n int) returns boolean language sql as $$
  select exists (select 1 from public.pro_members where user_id = pg_temp.u(n) and until > now()) $$;
create or replace function pg_temp.alerts(n int) returns text language sql as $$
  select coalesce(string_agg(kind, ',' order by id), '') from public.creem_alerts where user_id = pg_temp.u(n) $$;

insert into auth.users (id) select pg_temp.u(n) from generate_series(41, 60) n;

-- ── 41: lo que pasó en la primera compra real: 5,49 de lista, 2 de descuento, 0 cobrado (prueba en Free) ──
select pg_temp.eq('41 checkout con 0 cobrado', pg_temp.pev('p41a', 'checkout.completed', now(), pg_temp.pco(41, '0')), 'bundle:premium_underpaid:pro_on');
select pg_temp.eq('41 sin Premium', pg_temp.prem(41), false);
select pg_temp.eq('41 la suscripción (Pro) sigue', pg_temp.pro(41), true);
select pg_temp.eq('41 alerta', pg_temp.alerts(41), 'bundle_underpaid');
select pg_temp.eq('41 anotado en la suscripción', (select initial_paid || ':' || initial_ok from public.creem_subscriptions where id = 'sub_41'), '0:false');
select pg_temp.eq('41 el subscription.paid del mismo cobro no da Premium',
  pg_temp.pev('p41b', 'subscription.paid', now() + interval '1 s', pg_temp.pbs(41, 'tran_41', pg_temp.ptx(0))), 'paid:pro_on:premium_underpaid');
select pg_temp.eq('41 una renovación de 3,49 tampoco', split_part(
  pg_temp.pev('p41c', 'subscription.paid', now() + interval '2 s', pg_temp.pbs(41, 'tran_41r', pg_temp.ptx(349))), ':', 3), 'premium_underpaid');
select pg_temp.eq('41 sigue sin Premium', pg_temp.prem(41), false);
select pg_temp.eq('41 una sola alerta', pg_temp.alerts(41), 'bundle_underpaid');

-- ── 42: al revés: subscription.paid con 0 primero, el checkout después ──
select pg_temp.eq('42 paid con 0 primero', pg_temp.pev('p42a', 'subscription.paid', now(), pg_temp.pbs(42, 'tran_42', pg_temp.ptx(0))), 'paid:pro_on:premium_underpaid');
select pg_temp.eq('42 checkout con 0 después', pg_temp.pev('p42b', 'checkout.completed', now() + interval '1 s', pg_temp.pco(42, '0')), 'bundle:premium_underpaid:pro_on');
select pg_temp.eq('42 sin Premium, con alertas', pg_temp.prem(42)::text || ':' || pg_temp.alerts(42), 'false:bundle_underpaid,bundle_underpaid');

-- ── 43: pagado bien (4,99) ──
select pg_temp.eq('43 checkout 4,99', pg_temp.pev('p43a', 'checkout.completed', now(), pg_temp.pco(43, '499')), 'bundle:premium:pro_on');
select pg_temp.eq('43 Premium y sin alertas', pg_temp.prem(43)::text || ':' || pg_temp.alerts(43), 'true:');

-- ── 44: evento de la suscripción sin el cobro expandido: espera al checkout ──
select pg_temp.eq('44 paid sin montos', pg_temp.pev('p44a', 'subscription.paid', now(), pg_temp.pbs(44, 'tran_44', null)), 'paid:pro_on:premium_pending');
select pg_temp.eq('44 todavía sin Premium', pg_temp.prem(44), false);
select pg_temp.eq('44 checkout 4,99 después', pg_temp.pev('p44b', 'checkout.completed', now() + interval '1 s', pg_temp.pco(44, '499')), 'bundle:premium:pro_on');
select pg_temp.eq('44 Premium', pg_temp.prem(44), true);

-- ── 45: subscription.paid con 4,99 llega antes que el checkout ──
select pg_temp.eq('45 paid 4,99 primero', pg_temp.pev('p45a', 'subscription.paid', now(), pg_temp.pbs(45, 'tran_45', pg_temp.ptx(499))), 'paid:pro_on:premium');
select pg_temp.eq('45 checkout después', pg_temp.pev('p45b', 'checkout.completed', now() + interval '1 s', pg_temp.pco(45, '499')), 'bundle:premium_already:pro_on');

-- ── 46-49: impuestos, moneda y datos que faltan ──
select pg_temp.eq('46 5,49 con 0,50 de impuestos = 4,99 sin impuestos', pg_temp.pev('p46', 'checkout.completed', now(), pg_temp.pco(46, '549', '50')), 'bundle:premium:pro_on');
select pg_temp.eq('47 5,20 con 0,50 de impuestos = 4,70', pg_temp.pev('p47', 'checkout.completed', now(), pg_temp.pco(47, '520', '50')), 'bundle:premium_underpaid:pro_on');
select pg_temp.eq('48 en otra moneda no se puede verificar', pg_temp.pev('p48', 'checkout.completed', now(), pg_temp.pco(48, '600', '0', 'EUR')), 'bundle:premium_underpaid:pro_on');
select pg_temp.eq('49 sin amount_paid', pg_temp.pev('p49', 'checkout.completed', now(), pg_temp.pco(49, null)), 'bundle:premium_underpaid:pro_on');
select pg_temp.eq('46-49 Premium solo el 46', (select string_agg(pg_temp.prem(n)::text, ',' order by n) from generate_series(46, 49) n), 'true,false,false,false');

-- ── 50-51: Premium solo (pago único) ──
select pg_temp.eq('50 Premium solo con 0', pg_temp.pev('p50', 'checkout.completed', now(), jsonb_build_object('kind', 'premium', 'user_id', pg_temp.u(50),
  'order', jsonb_build_object('id', 'ord_50', 'type', 'onetime', 'status', 'paid', 'amount_paid', 0, 'tax_amount', 0, 'currency', 'USD'))), 'premium_underpaid');
select pg_temp.eq('50 sin Premium, con alerta', pg_temp.prem(50)::text || ':' || pg_temp.alerts(50), 'false:premium_underpaid');
select pg_temp.eq('51 Premium solo con 4,99', pg_temp.pev('p51', 'checkout.completed', now(), jsonb_build_object('kind', 'premium', 'user_id', pg_temp.u(51),
  'order', jsonb_build_object('id', 'ord_51', 'type', 'onetime', 'status', 'paid', 'amount_paid', 499, 'tax_amount', 0, 'currency', 'USD'))), 'premium');

-- ── 52: compra borrada a mano: los avisos tardíos de esa suscripción no hacen nada y no tapan la compra nueva ──
insert into public.creem_ignored (key, user_id, reason) values ('sub_52old', pg_temp.u(52), 'reset'), ('ord_52old', pg_temp.u(52), 'reset');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000052';
select pg_temp.eq('52 cancelación tardía', pg_temp.pev('p52a', 'subscription.canceled', now(), jsonb_build_object('kind', 'bundle', 'user_id', pg_temp.u(52), 'customer_id', 'cust_52',
  'sub', jsonb_build_object('id', 'sub_52old', 'status', 'canceled', 'product_id', 'prod_bundle'))), 'ignored_reset');
select pg_temp.eq('52 reintento del checkout viejo', pg_temp.pev('p52b', 'checkout.completed', now(), jsonb_build_object('kind', 'bundle', 'user_id', pg_temp.u(52),
  'order', jsonb_build_object('id', 'ord_52old', 'status', 'paid', 'amount_paid', 499, 'currency', 'USD'), 'sub', jsonb_build_object('id', 'sub_52old'))), 'ignored_reset');
select pg_temp.eq('52 nada guardado', (select count(*) from public.creem_subscriptions where user_id = pg_temp.u(52))
  + (select count(*) from public.creem_customers where user_id = pg_temp.u(52)), 0::bigint);
select pg_temp.eq('52 puede comprar el bundle de nuevo', (public.creem_status()->>'bundle_ok')::boolean, true);
select pg_temp.eq('52 compra nueva', pg_temp.pev('p52c', 'checkout.completed', now() + interval '1 s', pg_temp.pco(52, '499')), 'bundle:premium:pro_on');
select pg_temp.eq('52 otro aviso tardío después', pg_temp.pev('p52d', 'subscription.expired', now() + interval '2 s', jsonb_build_object('kind', 'bundle', 'user_id', pg_temp.u(52),
  'sub', jsonb_build_object('id', 'sub_52old', 'status', 'expired', 'product_id', 'prod_bundle'))), 'ignored_reset');
select pg_temp.eq('52 Premium y Pro de la compra nueva', pg_temp.prem(52)::text || ':' || pg_temp.pro(52)::text, 'true:true');

\echo PAID OK
