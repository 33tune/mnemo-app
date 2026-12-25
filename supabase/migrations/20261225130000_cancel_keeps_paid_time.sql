-- Cancelar Pro no corta lo que ya se pagó (2026-12-25). /pro promete «Pro sigue hasta el final del período pago», pero
-- creem_apply ponía access_until = now() al llegar subscription.canceled: 3 personas perdieron sus 30 días a los minutos.
-- Ahora: cancelar = Pro hasta paid_until. Un reembolso sigue cortando en el momento, también si después llega el aviso
-- de cancelación; un aviso de cancelación repetido no cambia nada.
-- Cambia UNA expresión de creem_apply; si el texto en la base no es el esperado, no toca nada y falla.
do $$
declare
  d text := pg_get_functiondef('public.creem_apply(jsonb,jsonb)'::regprocedure);
  viejo constant text := $q$case when v_status in ('canceled', 'refunded') then now() else public.creem_access_until(v_status, v_paid) end$q$;
  nuevo constant text := $q$case
            when v_status = 'refunded' or (v_status = 'canceled' and s.status = 'refunded') then now()
            when v_status = 'canceled' and s.status = 'canceled' then coalesce(s.access_until, now())
            when v_status = 'canceled' then coalesce(v_paid, now())
            else public.creem_access_until(v_status, v_paid) end$q$;
begin
  if position(nuevo in d) > 0 then return; end if; -- ya aplicada
  if (length(d) - length(replace(d, viejo, ''))) / length(viejo) <> 1 then
    raise exception 'creem_apply no es la esperada: no se cambia nada';
  end if;
  execute replace(d, viejo, nuevo);
end $$;

-- Lo que perdieron: canceladas sin reembolso con tiempo pago por delante.
do $$
declare r record;
begin
  for r in
    update public.creem_subscriptions s set access_until = s.paid_until, updated_at = now()
    where s.status = 'canceled' and s.paid_until > now() and s.access_until < s.paid_until
      and not exists (select 1 from public.creem_refunds f where f.full_refund and f.subscription_id = s.id)
    returning s.user_id
  loop
    perform public._creem_sync_pro(r.user_id);
  end loop;
end $$;
