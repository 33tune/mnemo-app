-- Cancelar no corta lo pago (20261225130000). Después de 40_paid.test.sql, en la misma base.
\set ON_ERROR_STOP on
set client_min_messages = notice;
insert into auth.users (id) select pg_temp.u(n) from generate_series(61, 65) n;

-- ── Cancela y después pide reembolso: ahí sí se corta ──
select pg_temp.eq('61 compra', pg_temp.ev('c61a', 'checkout.completed', now(), pg_temp.co(61, 'tran_61', 'sub_61')), 'bundle:premium:pro_on');
select pg_temp.eq('61 cancela', pg_temp.ev('c61b', 'subscription.canceled', now() + interval '1 s', pg_temp.bs(61, 'sub_61', 'canceled', now() + interval '30 days')), 'synced:pro_on');
select pg_temp.eq('61 reembolso', split_part(pg_temp.ev('c61c', 'refund.created', now() + interval '2 s', pg_temp.rf('rf_61', 499, 'tran_61', 'ord_61', 'sub_61', 499)), ':', 3), 'pro_off');
select pg_temp.eq('61 sin Pro ni Premium', public.premium_of(pg_temp.u(61)), false);
select pg_temp.eq('61 cancelación repetida no lo devuelve', pg_temp.ev('c61d', 'subscription.canceled', now() + interval '3 s', pg_temp.bs(61, 'sub_61', 'canceled', now() + interval '30 days')), 'synced:pro_off');

-- ── Reembolso primero, cancelación después ──
select pg_temp.eq('62 compra', pg_temp.ev('c62a', 'checkout.completed', now(), pg_temp.co(62, 'tran_62', 'sub_62')), 'bundle:premium:pro_on');
select pg_temp.eq('62 reembolso', split_part(pg_temp.ev('c62b', 'refund.created', now() + interval '1 s', pg_temp.rf('rf_62', 499, 'tran_62', 'ord_62', 'sub_62', 499)), ':', 3), 'pro_off');
select pg_temp.eq('62 la cancelación no reabre', pg_temp.ev('c62c', 'subscription.canceled', now() + interval '2 s', pg_temp.bs(62, 'sub_62', 'canceled', now() + interval '30 days')), 'synced:pro_off');
select pg_temp.eq('62 repetida tampoco', pg_temp.ev('c62d', 'subscription.canceled', now() + interval '3 s', pg_temp.bs(62, 'sub_62', 'canceled', now() + interval '30 days')), 'synced:pro_off');

-- ── Pago vencido y cancelada: sin días de regalo ──
select pg_temp.eq('63 Pro pago hace un mes', pg_temp.ev('c63a', 'subscription.paid', now() - interval '31 days', pg_temp.sub(63, 'sub_63', 'active', now() - interval '1 day', 't63')), 'paid:pro_none');
select pg_temp.eq('63 cancelada por falta de pago', pg_temp.ev('c63b', 'subscription.canceled', now(), pg_temp.sub(63, 'sub_63', 'canceled', now() + interval '29 days')), 'synced:pro_none');

-- ── La migración repara lo cortado antes ──
select pg_temp.eq('64 compra', pg_temp.ev('c64a', 'checkout.completed', now(), pg_temp.co(64, 'tran_64', 'sub_64')), 'bundle:premium:pro_on');
update public.creem_subscriptions set status = 'canceled', access_until = now() where id = 'sub_64';
update public.pro_members set until = now() - interval '1 second' where user_id = pg_temp.u(64);
select pg_temp.eq('64 cortado (como estaba)', public.pro_tier(pg_temp.u(64)), null::text);
\i supabase/migrations/20261225130000_cancel_keeps_paid_time.sql
select pg_temp.eq('64 recupera el Pro', public.pro_tier(pg_temp.u(64)), 'pro');
select pg_temp.eq('62 reembolsada sigue cortada', public.pro_tier(pg_temp.u(62)), null::text);
