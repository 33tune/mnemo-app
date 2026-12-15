-- Usuarios: p1..p9 pagos (active), t1..t18 pruebas (trialing), f1..f2 Fundador, más ruido: manual, Paddle vencido.
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
insert into auth.users (id) select pg_temp.u(n) from generate_series(1, 40) n;
-- pagos 1..9: período termina en enero (como en producción)
insert into paddle_subscriptions (id, user_id, tier, status, period_end, last_event_at, updated_at)
  select 'sub_p' || n, pg_temp.u(n), 'pro', 'active', timestamptz '2027-01-01 00:00+00' + (n || ' days')::interval, now() - interval '1 day', now() from generate_series(1, 9) n;
-- pruebas 10..27
insert into paddle_subscriptions (id, user_id, tier, status, period_end, last_event_at, updated_at)
  select 'sub_t' || n, pg_temp.u(n), 'pro', 'trialing', timestamptz '2027-01-11 00:00+00' + ((n % 5) || ' days')::interval, now() - interval '1 day', now() from generate_series(10, 27) n;
-- Fundador 28, 29
insert into paddle_subscriptions (id, user_id, tier, status, period_end, last_event_at, updated_at) values
  ('sub_f28', pg_temp.u(28), 'founder', 'active', '2027-01-02 00:33+00', now() - interval '1 day', now()),
  ('sub_f29', pg_temp.u(29), 'founder', 'active', '2027-01-08 22:25+00', now() - interval '1 day', now());
-- vencido 30 (canceló antes): no entra
insert into paddle_subscriptions (id, user_id, tier, status, period_end, last_event_at, updated_at) values
  ('sub_x30', pg_temp.u(30), 'pro', 'canceled', '2026-12-01+00', now() - interval '14 days', now());
insert into pro_members (user_id, tier, serial, until, source)
  select s.user_id, s.tier, case s.user_id when pg_temp.u(28) then 4 when pg_temp.u(29) then 5 end,
    paddle_access_until(s.status, s.period_end), 'paddle' from paddle_subscriptions s;
-- manual 31 (Fundador #1) y 32 (Pro sin fecha): no entran
insert into pro_members (user_id, tier, serial, until, source) values (pg_temp.u(31), 'founder', 1, null, 'manual'), (pg_temp.u(32), 'pro', null, null, 'manual');
