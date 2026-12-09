-- myLand Premium (2026-12-09, pedido del usuario): rige desde ya, no desde el 11/12 a las 03:00 UTC.
-- Mismo valor en src/lib/premiumCore.ts › PREMIUM_FROM.
create or replace function public._premium_from() returns timestamptz language sql immutable as $$
  select timestamptz '2026-12-09 22:40:00+00'
$$;
