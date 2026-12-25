-- Creem REAL: lo propio de la versión real (después de 20_bundle.test.sql, en la misma base).
\set ON_ERROR_STOP on
set client_min_messages = notice;
create or replace function pg_temp.sub(n int, id text, status text, pend timestamptz, txn text default null, kind text default 'pro') returns jsonb language sql as $$
  select jsonb_build_object('kind', kind, 'customer_id', 'cust_' || n, 'user_id', pg_temp.u(n),
    'sub', jsonb_build_object('id', id, 'status', status, 'product_id', 'prod_' || kind, 'period_start', now(), 'period_end', pend,
      'last_transaction_id', txn)) $$;
insert into auth.users (id) select pg_temp.u(n) from generate_series(21, 27) n;

-- ── Solo eventos reales ──
select pg_temp.eq('mode test: rechazado', pg_temp.ev('L1', 'checkout.completed', now(), pg_temp.co(21, 'tran_21', 'sub_21'), 'test'), 'bad_mode');
select pg_temp.eq('mode sandbox: rechazado', pg_temp.ev('L2', 'subscription.paid', now(), pg_temp.sub(21, 'sub_21', 'active', now() + interval '30 days', 't21'), 'sandbox'), 'bad_mode');
select pg_temp.eq('mode local: rechazado', pg_temp.ev('L3', 'subscription.trialing', now(), pg_temp.sub(21, 'sub_21', 'trialing', now() + interval '30 days', 't21', 'bundle'), 'local'), 'bad_mode');
select pg_temp.eq('sin mode: rechazado', public.creem_apply(jsonb_build_object('id', 'L4', 'type', 'subscription.paid', 'created_at', now()), '{}'), 'bad_mode');
select pg_temp.eq('nada registrado ni dado', (select count(*) from public.creem_events where id like 'L_')::text || ':' || public.premium_of(pg_temp.u(21))::text, '0:false');

-- ── Test y real no se cruzan ──
insert into public.creem_test_allowlist (user_id) values (pg_temp.u(21));
select pg_temp.eq('compra de test (en su webhook)', public.creem_test_apply(jsonb_build_object('id', 'T21', 'type', 'checkout.completed', 'mode', 'test', 'created_at', now())
  || pg_temp.co(21, 'tran_21', 'sub_21'), '{}'), 'bundle:premium:pro_on');
select pg_temp.eq('la de test queda como creem_test', (select source from public.premium_members where user_id = pg_temp.u(21)), 'creem_test');
select pg_temp.eq('las tablas reales no la ven', (select count(*) from public.creem_orders where user_id = pg_temp.u(21))::int, 0);
select pg_temp.eq('real: sin lista de permitidos', pg_temp.ev('L5', 'checkout.completed', now(), jsonb_build_object('kind', 'premium', 'user_id', pg_temp.u(27),
  'order', jsonb_build_object('id', 'ord_27', 'type', 'onetime', 'status', 'paid', 'amount_paid', 499, 'tax_amount', 0, 'currency', 'USD'))), 'premium');
select pg_temp.eq('real: fuente creem', (select source || ':' || txn_id from public.premium_members where user_id = pg_temp.u(27)), 'creem:ord_27');

-- ── Pro de Paddle vigente, puente y Fundador manual: Creem no los pisa ──
insert into public.pro_members (user_id, tier, until, source) values (pg_temp.u(22), 'pro', now() + interval '20 days', 'paddle');
insert into public.paddle_subscriptions values ('psub_22', pg_temp.u(22), 'active');
select pg_temp.eq('Paddle vigente', pg_temp.ev('L6', 'subscription.paid', now(), pg_temp.sub(22, 'sub_22', 'active', now() + interval '90 days', 't22')), 'paid:pro_paddle');
select pg_temp.eq('Paddle intacto', (select source from public.pro_members where user_id = pg_temp.u(22)), 'paddle');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000022';
select pg_temp.eq('status: Paddle vigente bloquea Pro', (public.creem_status()->>'paddle_pro')::boolean, true);
insert into public.pro_members (user_id, tier, until, source) values (pg_temp.u(23), 'pro', now() - interval '1 day', 'paddle');
insert into public.pro_bridge (user_id, kind, until) values (pg_temp.u(23), 'paid', now() + interval '40 days');
select pg_temp.eq('puente abierto', pg_temp.ev('L7', 'subscription.paid', now(), pg_temp.sub(23, 'sub_23', 'active', now() + interval '30 days', 't23')), 'paid:pro_bridge');
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000023';
select pg_temp.eq('status: el puente bloquea Pro', (public.creem_status()->>'paddle_pro')::boolean, true);
update public.pro_bridge set closed_at = now() where user_id = pg_temp.u(23);
select pg_temp.eq('status: puente cerrado y Paddle vencido = puede', (public.creem_status()->>'paddle_pro')::boolean, false);
insert into public.pro_members (user_id, tier, serial, until, source) values (pg_temp.u(24), 'founder', 1, null, 'manual');
select pg_temp.eq('Fundador manual', pg_temp.ev('L8', 'subscription.paid', now(), pg_temp.sub(24, 'sub_24', 'active', now() + interval '30 days', 't24')), 'paid:pro_manual');
select pg_temp.eq('Fundador intacto', (select tier || ':' || serial || ':' || source from public.pro_members where user_id = pg_temp.u(24)), 'founder:1:manual');

-- ── Al vencer un Pro de Creem, lo que sobra va a pro_locked (como Paddle) ──
insert into public.canvases (user_id, type, data) values (pg_temp.u(25), 'space', '{"images":[{"id":"a"},{"id":"b"}],"published":{"images":[{"id":"a"}]}}');
select pg_temp.eq('25 Pro solo', pg_temp.ev('L9', 'subscription.paid', now(), pg_temp.sub(25, 'sub_25', 'active', now() + interval '30 days', 't25')), 'paid:pro_on');
select pg_temp.eq('25 vigente: nada que bloquear', public.creem_lapse_tick(), 0);
select pg_temp.eq('25 cancela', pg_temp.ev('L10', 'subscription.canceled', now() + interval '1 s', pg_temp.sub(25, 'sub_25', 'canceled', now() + interval '30 days')), 'synced:pro_on');
select pg_temp.eq('25 cancelada con tiempo pago: nada que bloquear', public.creem_lapse_tick(), 0);
update public.pro_members set until = now() - interval '1 second' where user_id = pg_temp.u(25); -- llega la fecha
-- Paddle vencido y creem_test vencido: no son de este cron.
insert into public.pro_members (user_id, tier, until, source) values (pg_temp.u(26), 'pro', now() - interval '1 hour', 'paddle');
insert into public.canvases (user_id, type, data) values (pg_temp.u(26), 'space', '{"images":[{"id":"z"}]}');
select pg_temp.eq('vence: a pro_locked', public.creem_lapse_tick(), 1);
select pg_temp.eq('pro_locked con lo que sobraba', (select jsonb_array_length(images) || ':' || (until > now() + interval '71 hours')::text from public.pro_locked where user_id = pg_temp.u(25)), '2:true');
select pg_temp.eq('sala recortada', (select (data->>'trimmed') || ':' || (data->'published'->>'trimmed') from public.canvases where user_id = pg_temp.u(25)), 'true:true');
select pg_temp.eq('una sola vez', public.creem_lapse_tick(), 0);
select pg_temp.eq('Paddle no lo toca este cron', (select count(*) from public.pro_locked where user_id = pg_temp.u(26))::int, 0);
select pg_temp.eq('cron creem-lapse', (select schedule from cron.job where jobname = 'creem-lapse'), '*/10 * * * *');
\echo LIVE OK
