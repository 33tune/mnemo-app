-- Cancelar Pro (2026-12-26, decisión del usuario): cancelar dentro de los 30 días incluidos con Premium corta Pro en el
-- momento, como hasta ahora; quien ya pagó un mes aparte (3,49) lo conserva hasta la fecha que pagó. Un reembolso corta
-- siempre en el momento, también si el aviso de cancelación llega después.
-- Cambia UNA expresión de creem_apply; si el texto en la base no es el esperado, no toca nada y falla.
do $$
declare
  d text := pg_get_functiondef('public.creem_apply(jsonb,jsonb)'::regprocedure);
  viejo constant text := $q$case when v_status in ('canceled', 'refunded') then now() else public.creem_access_until(v_status, v_paid) end$q$;
  nuevo constant text := $q$case
            when v_status = 'canceled' and s.status = 'canceled' then coalesce(s.access_until, now())
            when v_status = 'canceled' and s.status is distinct from 'refunded' and exists (
              select 1 from public.creem_payments p where p.subscription_id = sj->>'id' and p.period_end >= v_paid
                and (not v_bundle or (v_initial is not null and p.transaction_id <> v_initial))) then v_paid
            when v_status in ('canceled', 'refunded') then now()
            else public.creem_access_until(v_status, v_paid) end$q$;
begin
  if position(nuevo in d) > 0 then return; end if; -- ya aplicada
  if (length(d) - length(replace(d, viejo, ''))) / length(viejo) <> 1 then
    raise exception 'creem_apply no es la esperada: no se cambia nada';
  end if;
  execute replace(d, viejo, nuevo);
end $$;
