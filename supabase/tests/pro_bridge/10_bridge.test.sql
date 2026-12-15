\set ON_ERROR_STOP 1
set client_min_messages = notice;
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create or replace function pg_temp.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: got % want %', label, got, want; end if;
  raise notice 'ok %', label;
end $$;
create temp table before as select * from pro_members;

-- Puente armado
select pg_temp.eq('puente: 29 filas', (select count(*) from pro_bridge), 29::bigint);
select pg_temp.eq('copia: 29 filas', (select count(*) from _pro_members_backup_20261215), 29::bigint);
select pg_temp.eq('pagos al 31/1', (select count(*) from pro_members where user_id in (select pg_temp.u(n) from generate_series(1,9) n) and until = '2027-01-31 23:59+00'), 9::bigint);
select pg_temp.eq('pruebas sin cambio', (select count(*) from pro_members m join before b using (user_id) where m.user_id in (select pg_temp.u(n) from generate_series(10,29) n) and m.until = b.until and m.tier = b.tier and m.serial is not distinct from b.serial), 20::bigint);
select pg_temp.eq('manual y vencido sin cambio', (select count(*) from pro_members m join before b using (user_id) where m.user_id in (pg_temp.u(30), pg_temp.u(31), pg_temp.u(32)) and m.until is not distinct from b.until), 3::bigint);

-- Cancelación masiva: subscription.canceled para las 30 suscripciones de Paddle
select count(*) from paddle_subscriptions s,
  lateral (select paddle_apply('evt_cancel_' || s.id, 'subscription.canceled', now(), '{}'::jsonb, s.id, s.user_id, null, null, s.tier, 'canceled', s.period_end, null, null, null)) r;
select pg_temp.eq('cancelación: 30 aplicadas', (select count(*) from paddle_events where id like 'evt_cancel_%' and result = 'applied'), 30::bigint);
select pg_temp.eq('pagos siguen al 31/1', (select count(*) from pro_members where user_id in (select pg_temp.u(n) from generate_series(1,9) n) and until = '2027-01-31 23:59+00'), 9::bigint);
select pg_temp.eq('pruebas y Fundador siguen en su fecha', (select count(*) from pro_members m join before b using (user_id) where m.user_id in (select pg_temp.u(n) from generate_series(10,29) n) and m.until = b.until), 20::bigint);
select pg_temp.eq('Fundador: tier y número', (select string_agg(tier || '#' || serial, ',' order by serial) from pro_members where user_id in (pg_temp.u(28), pg_temp.u(29))), 'founder#4,founder#5');
select pg_temp.eq('vencido sigue vencido', (select until <= now() from pro_members where user_id = pg_temp.u(30)), true);
select pg_temp.eq('manual sin tocar', (select count(*) from pro_members m join before b using (user_id) where m.user_id in (pg_temp.u(31), pg_temp.u(32)) and m.until is not distinct from b.until and m.source = 'manual'), 2::bigint);

-- Renovación posterior: gana la fecha de Paddle si es mayor
select paddle_apply('evt_renew_p2', 'subscription.updated', now() + interval '1 second', '{}'::jsonb, 'sub_p2', pg_temp.u(2), null, null, 'pro', 'active', '2027-03-01+00', null, null, null);
select pg_temp.eq('renovación: Paddle gana', (select until from pro_members where user_id = pg_temp.u(2)), timestamptz '2027-03-04+00');

-- Reembolso parcial: no cierra
select premium_apply('evt_adj_part', 'adjustment.updated', now(), '{"data":{"status":"approved","action":"refund","type":"partial","subscription_id":"sub_p1","transaction_id":"txn_1"}}', null);
select pg_temp.eq('parcial no cierra', (select closed_at is null from pro_bridge where user_id = pg_temp.u(1)), true);
-- Reembolso pendiente: no cierra
select premium_apply('evt_adj_pend', 'adjustment.created', now(), '{"data":{"status":"pending_approval","action":"refund","type":"full","subscription_id":"sub_p1"}}', null);
select pg_temp.eq('pendiente no cierra', (select closed_at is null from pro_bridge where user_id = pg_temp.u(1)), true);
-- Reembolso total aprobado: cierra y deja lo de Paddle (cancelada → ya)
select premium_apply('evt_adj_full', 'adjustment.updated', now(), '{"data":{"status":"approved","action":"refund","type":"full","subscription_id":"sub_p1","transaction_id":"txn_1"}}', null);
select pg_temp.eq('total cierra el puente', (select closed_reason from pro_bridge where user_id = pg_temp.u(1)), 'refund evt_adj_full');
select pg_temp.eq('total corta el Pro', (select until <= now() from pro_members where user_id = pg_temp.u(1)), true);
-- Un evento posterior de Paddle ya no lo sostiene
select paddle_apply('evt_late_p1', 'subscription.updated', now() + interval '2 seconds', '{}'::jsonb, 'sub_p1', pg_temp.u(1), null, null, 'pro', 'canceled', null, null, null, null);
select pg_temp.eq('cerrado no vuelve', (select until <= now() + interval '1 second' from pro_members where user_id = pg_temp.u(1)), true);
-- Contracargo de una prueba, solo con transaction_id (de un transaction.completed guardado con user_id)
insert into paddle_events (id, type, occurred_at, user_id, payload) values ('evt_txn_t10', 'transaction.completed', now(), pg_temp.u(10), '{"data":{"id":"txn_t10"}}');
select premium_apply('evt_cb_t10', 'adjustment.updated', now(), '{"data":{"status":"approved","action":"chargeback","transaction_id":"txn_t10"}}', null);
select pg_temp.eq('contracargo por transacción cierra', (select closed_at is not null from pro_bridge where user_id = pg_temp.u(10)), true);
-- Reembolso total del Fundador: cierra, tier y número quedan
select premium_apply('evt_adj_f28', 'adjustment.updated', now(), '{"data":{"status":"approved","action":"refund","type":"full","subscription_id":"sub_f28"}}', null);
select pg_temp.eq('Fundador cerrado: tier y número', (select tier || '#' || serial || ':' || (until <= now())::text from pro_members where user_id = pg_temp.u(28)), 'founder#4:true');
-- Un ajuste raro no rompe el webhook
select pg_temp.eq('ajuste sin datos no falla', premium_apply('evt_adj_bad', 'adjustment.updated', now(), '{"data":{"status":"approved","action":"refund","type":"full","subscription_id":null}}', null), 'revoked');
-- Duplicado no hace nada
select pg_temp.eq('duplicado', premium_apply('evt_adj_full', 'adjustment.updated', now(), '{}', null), 'duplicate');
