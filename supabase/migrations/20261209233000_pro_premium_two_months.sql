-- myLand Premium (2026-12-09, pedido del usuario): pagar Pro ya NO da Premium para siempre en el primer pago.
--  - Mientras Pro está pagado, la cuenta es Premium (premium_of ya lo cuenta: pro_tier no nulo).
--  - Premium para siempre recién con 2 pagos seguidos: cuando Paddle renueva la suscripción (el período actual empieza
--    al menos 20 días después del primer cobro) y la suscripción está activa.
--  - Quienes ya tienen su fila 'pro' (pagaron antes de este cambio) la conservan: no se borra nada.

drop trigger if exists pro_members_gives_premium on public.pro_members;
drop function if exists public._pro_gives_premium();

create or replace function public._pro_renewal_gives_premium() returns trigger
language plpgsql security definer set search_path = public as $$
declare first_billed timestamptz; period_start timestamptz;
begin
  if new.user_id is null or new.type not like 'subscription.%' then return new; end if;
  if coalesce(new.payload->'data'->>'status', '') <> 'active' then return new; end if;
  begin
    first_billed := (new.payload->'data'->>'first_billed_at')::timestamptz;
    period_start := (new.payload->'data'->'current_billing_period'->>'starts_at')::timestamptz;
  exception when others then return new;
  end;
  if first_billed is null or period_start is null or period_start < first_billed + interval '20 days' then return new; end if;
  if not exists (select 1 from auth.users u where u.id = new.user_id) then return new; end if;
  insert into public.premium_members as m (user_id, source) values (new.user_id, 'pro')
  on conflict (user_id) do update set source = 'pro', revoked_at = null, txn_id = null, gifted_by = null
    where m.revoked_at is not null;
  return new;
end $$;
revoke all on function public._pro_renewal_gives_premium() from public, anon, authenticated;

drop trigger if exists paddle_events_pro_premium on public.paddle_events;
create trigger paddle_events_pro_premium after insert on public.paddle_events
  for each row execute function public._pro_renewal_gives_premium();
