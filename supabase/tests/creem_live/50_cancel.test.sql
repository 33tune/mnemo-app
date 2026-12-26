-- Cancelar y reembolsar (20261225130000). Después de 40_paid.test.sql, en la misma base.
\set ON_ERROR_STOP on
set client_min_messages = notice;
insert into auth.users (id) select pg_temp.u(n) from generate_series(61, 66) n;

-- ── Cancela dentro de los 30 días incluidos: Pro se corta, Premium queda ──
select pg_temp.eq('61 compra', pg_temp.ev('c61a', 'checkout.completed', now(), pg_temp.co(61, 'tran_61', 'sub_61')), 'bundle:premium:pro_on');
select pg_temp.eq('61 cobro inicial', split_part(pg_temp.ev('c61p', 'subscription.paid', now(), pg_temp.bs(61, 'sub_61', 'active', now() + interval '30 days', 'tran_61')), ':', 2), 'pro_on');
select pg_temp.eq('61 cancela', pg_temp.ev('c61b', 'subscription.canceled', now() + interval '1 s', pg_temp.bs(61, 'sub_61', 'canceled', now() + interval '30 days')), 'synced:pro_off');
select pg_temp.eq('61 sin Pro', public.pro_tier(pg_temp.u(61)), null::text);
select pg_temp.eq('61 conserva Premium', public.premium_of(pg_temp.u(61)), true);
-- Y si después se le reembolsa, pierde también Premium.
select pg_temp.eq('61 reembolso', pg_temp.ev('c61c', 'refund.created', now() + interval '2 s', pg_temp.rf('rf_61', 499, 'tran_61', 'ord_61', 'sub_61', 499)), 'bundle_refunded:premium_revoked:pro_off');
select pg_temp.eq('61 sin nada', public.premium_of(pg_temp.u(61)), false);
select pg_temp.eq('61 cancelación repetida', pg_temp.ev('c61d', 'subscription.canceled', now() + interval '3 s', pg_temp.bs(61, 'sub_61', 'canceled', now() + interval '30 days')), 'synced:pro_off');

-- ── Reembolso desde Creem sin cancelar: Premium y Pro se van en el momento ──
select pg_temp.eq('62 compra', pg_temp.ev('c62a', 'checkout.completed', now(), pg_temp.co(62, 'tran_62', 'sub_62')), 'bundle:premium:pro_on');
select pg_temp.eq('62 reembolso', pg_temp.ev('c62b', 'refund.created', now() + interval '1 s', pg_temp.rf('rf_62', 499, 'tran_62', 'ord_62', 'sub_62', 499)), 'bundle_refunded:premium_revoked:pro_off');
select pg_temp.eq('62 sin nada', public.premium_of(pg_temp.u(62)), false);
select pg_temp.eq('62 la cancelación no reabre', pg_temp.ev('c62c', 'subscription.canceled', now() + interval '2 s', pg_temp.bs(62, 'sub_62', 'canceled', now() + interval '30 days')), 'synced:pro_off');

-- ── Ya pagó un mes (3,49) y cancela: lo conserva; si se reembolsa ese mes, se corta y Premium queda ──
select pg_temp.eq('64 compra', pg_temp.ev('c64a', 'checkout.completed', now() - interval '31 days', pg_temp.co(64, 'tran_64', 'sub_64')), 'bundle:premium:pro_on');
select pg_temp.eq('64 paga el mes', split_part(pg_temp.ev('c64b', 'subscription.paid', now(), pg_temp.bs(64, 'sub_64', 'active', now() + interval '31 days', 'tran_64b')), ':', 2), 'pro_on');
select pg_temp.eq('64 cancela', pg_temp.ev('c64c', 'subscription.canceled', now() + interval '1 s', pg_temp.bs(64, 'sub_64', 'canceled', now() + interval '31 days')), 'synced:pro_on');
select pg_temp.eq('64 hasta lo pago', pg_temp.near((select until from public.pro_members where user_id = pg_temp.u(64)), now() + interval '31 days'), true);
select pg_temp.eq('64 cancelación repetida no cambia', pg_temp.ev('c64d', 'subscription.canceled', now() + interval '2 s', pg_temp.bs(64, 'sub_64', 'canceled', now() + interval '31 days')), 'synced:pro_on');
select pg_temp.eq('64 reembolso del mes', split_part(pg_temp.ev('c64e', 'refund.created', now() + interval '3 s', pg_temp.rf('rf_64', 349, 'tran_64b', null, 'sub_64', 349)), ':', 2), 'pro_off');
select pg_temp.eq('64 conserva Premium', public.premium_of(pg_temp.u(64)), true);

-- ── Pago vencido y cancelada: sin días de regalo ──
select pg_temp.eq('63 Pro pago hace un mes', pg_temp.ev('c63a', 'subscription.paid', now() - interval '31 days', pg_temp.sub(63, 'sub_63', 'active', now() - interval '1 day', 't63')), 'paid:pro_none');
select pg_temp.eq('63 cancelada por falta de pago', pg_temp.ev('c63b', 'subscription.canceled', now(), pg_temp.sub(63, 'sub_63', 'canceled', now() + interval '29 days')), 'synced:pro_none');
