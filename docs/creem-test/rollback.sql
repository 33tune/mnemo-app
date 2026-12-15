-- Volver atrás 20261215140000_creem_test.sql (Creem MODO TEST). NO se corre solo: pegarlo en el SQL Editor con OK.
-- Primero quita lo que dio Creem test (solo filas 'creem_test'), después borra lo nuevo y deja el check como estaba.
begin;

-- 1. Pro que dio Creem test: se apaga (la fila queda, como cualquier Pro vencido).
update public.pro_members set until = now() where source = 'creem_test' and (until is null or until > now());

-- 2. Premium que dio Creem test: se borra la fila (no existía antes). Si alguien era Premium por otra vía, su fila
--    nunca pasó a 'creem_test' (la migración no la toca), así que no se ve afectado.
delete from public.premium_members where source = 'creem_test';

-- 3. El check vuelve a los valores de antes (ya no queda ninguna fila 'creem_test').
alter table public.premium_members drop constraint if exists premium_members_source_check;
alter table public.premium_members add constraint premium_members_source_check
  check (source in ('paddle', 'gift', 'pro', 'manual'));

-- 4. Funciones y tablas nuevas.
drop function if exists public.creem_test_apply(jsonb, jsonb);
drop function if exists public.creem_test_status();
drop function if exists public.creem_test_my_customer();
drop function if exists public._creem_test_sync_pro(uuid);
drop function if exists public._creem_test_grant_premium(uuid, text);
drop function if exists public._creem_test_revoke_premium(uuid, text);
drop function if exists public.creem_test_access_until(text, timestamptz);
drop table if exists public.creem_test_refunds, public.creem_test_payments, public.creem_test_trials,
  public.creem_test_subscriptions, public.creem_test_orders, public.creem_test_customers, public.creem_test_events,
  public.creem_test_allowlist;

commit;
-- Además: borrar la edge function creem-webhook-test, sus 3 secretos, y las variables del Preview en Vercel.
