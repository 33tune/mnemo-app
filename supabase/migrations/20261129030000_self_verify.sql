-- TEMPORAL (2026-11-29, pedido del usuario: se agotaron las cuotas de mail de Resend y Brevo y el código no llega).
-- Tocar "Verificar" marca la cuenta verificada sin código (method 'manual'). APLICADA.
-- Volver al código: en src/lib/verify.ts › VERIFY_WITHOUT_CODE = false (la función puede quedar).
create or replace function public.self_verify() returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_banned(auth.uid()) then return false; end if;
  insert into public.verified_users (user_id, method) values (auth.uid(), 'manual') on conflict (user_id) do nothing;
  return true;
end $$;
revoke all on function public.self_verify() from public, anon;
grant execute on function public.self_verify() to authenticated;
