-- Prueba A/B «primero el Feed» (src/lib/feedFirst.ts). Solo lee. Cambiar `desde` por FEED_FIRST_FROM.
-- Cuenta a TODAS las cuentas de cada grupo, hayan visto o no el cambio (si no, la comparación queda sesgada).
-- feed_d1: abrió el Feed en sus primeras 24 h. volvio_d2_d7: tuvo una visita entre las 24 h y los 7 días; solo cuentas
-- con 7 días cumplidos (`maduras`). planes_d1 / checkout_d7: control de que no baja la venta.
set statement_timeout = '25s';
with par as (select timestamptz '2026-12-23 00:00+00' as desde),
p as materialized (
  select user_id, created_at, right(user_id::text, 1) in ('0','2','4','6','8','a','c','e') as feed
  from public.profiles, par where created_at >= par.desde
),
e as materialized (
  select p.user_id,
    bool_or(e.name = 'feed_open' and e.at < p.created_at + interval '24 hours') as feed_d1,
    bool_or(e.name = 'visit_end' and e.at >= p.created_at + interval '24 hours' and e.at < p.created_at + interval '7 days') as volvio,
    bool_or(e.name = 'paywall_open' and e.props->>'from' = 'plans' and e.at < p.created_at + interval '24 hours') as planes_d1,
    bool_or(e.name = 'checkout_open' and e.at < p.created_at + interval '7 days') as checkout_d7
  from p join public.events e on e.user_id = p.user_id
  where e.at >= (select desde from par) and e.name in ('feed_open', 'visit_end', 'paywall_open', 'checkout_open')
  group by 1
)
select case when p.feed then 'feed' else 'control' end as grupo, count(*) as cuentas,
  round(100.0 * count(*) filter (where e.feed_d1) / count(*), 1) as feed_d1_pct,
  count(*) filter (where p.created_at < now() - interval '7 days') as maduras,
  round(100.0 * count(*) filter (where e.volvio and p.created_at < now() - interval '7 days')
        / nullif(count(*) filter (where p.created_at < now() - interval '7 days'), 0), 1) as volvio_d2_d7_pct,
  round(100.0 * count(*) filter (where e.planes_d1) / count(*), 1) as planes_d1_pct,
  count(*) filter (where e.checkout_d7) as checkout_d7
from p left join e using (user_id) group by 1 order by 1;
