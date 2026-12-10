-- 2026-12-10: Premium trae 30 días de Pro gratis (prueba de Paddle en el mismo checkout) y Pro solo se compra con
-- Premium. Ya no hace falta «2 meses de Pro = Premium para siempre»: quien paga Pro ya es Premium.
-- Se quita solo el trigger; las filas premium_members 'pro' que ya existen quedan como están.
drop trigger if exists paddle_events_pro_premium on public.paddle_events;
drop function if exists public._pro_renewal_gives_premium();
