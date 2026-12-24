-- Cambiar el correo de la cuenta, una vez cada 14 días (2026-12-23). Aplicada el 2026-12-24.
-- Orden: 1) publicar la edge function `change-email`; 2) aplicar esta migración (la opción aparece sola en Vos › Cuenta).
-- Una fila por persona y solo al pedir un cambio: sin tareas programadas ni trabajo de fondo. Solo la edge function
-- (service_role) toca la tabla y las funciones `_email_change_*`.
create table if not exists public.email_changes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  new_email text,
  code_hash text,
  expires_at timestamptz,
  attempts int not null default 0,
  day date not null default current_date,
  tries int not null default 0,          -- pedidos de hoy (con clave buena o mala)
  sent_at timestamptz,
  changed_at timestamptz,
  previous_email text                    -- el anterior, para poder ayudar si alguien reclama
);
alter table public.email_changes enable row level security;
revoke all on public.email_changes from anon, authenticated;

-- Lo que muestra Vos › Cuenta.
create or replace function public.my_email_change() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('email', u.email, 'google', coalesce(u.encrypted_password, '') = '',
    'next', case when c.changed_at > now() - interval '14 days' then c.changed_at + interval '14 days' end)
  from auth.users u left join public.email_changes c on c.user_id = u.id
  where u.id = auth.uid();
$$;
revoke all on function public.my_email_change() from public, anon;
grant execute on function public.my_email_change() to authenticated;

-- Pide el cambio: 'ok' o el motivo. Máximo 5 pedidos por día, uno por minuto.
create or replace function public._email_change_start(p_user uuid, p_email text, p_password text, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.email_changes; u record; mail text := lower(trim(p_email));
begin
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or char_length(mail) > 254 then return 'invalid'; end if;
  select email, encrypted_password into u from auth.users where id = p_user;
  if not found then return 'invalid'; end if;
  if coalesce(u.encrypted_password, '') = '' then return 'google'; end if;
  insert into public.email_changes (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into c from public.email_changes where user_id = p_user for update;
  if c.changed_at > now() - interval '14 days' then return 'cooldown'; end if;
  if c.day = current_date and c.tries >= 5 then return 'rate'; end if;
  if c.sent_at > now() - interval '1 minute' then return 'wait'; end if;
  update public.email_changes set tries = case when day = current_date then tries + 1 else 1 end, day = current_date where user_id = p_user;
  if u.encrypted_password <> extensions.crypt(p_password, u.encrypted_password) then return 'password'; end if;
  if lower(u.email) = mail then return 'same'; end if;
  if exists (select 1 from auth.users where email = mail and id <> p_user) then return 'taken'; end if;
  update public.email_changes set new_email = mail, code_hash = p_hash, expires_at = now() + interval '15 minutes', attempts = 0, sent_at = now()
  where user_id = p_user;
  return 'ok';
end $$;

-- Revisa el código (5 intentos, se usa una sola vez) y devuelve el correo nuevo, o null.
create or replace function public._email_change_check(p_user uuid, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.email_changes;
begin
  select * into c from public.email_changes where user_id = p_user for update;
  if not found or c.code_hash is null or c.expires_at < now() or c.attempts >= 5 then return null; end if;
  if c.code_hash <> p_hash then
    update public.email_changes set attempts = attempts + 1 where user_id = p_user;
    return null;
  end if;
  update public.email_changes set code_hash = null where user_id = p_user;
  return c.new_email;
end $$;

create or replace function public._email_change_done(p_user uuid, p_previous text) returns void
language sql security definer set search_path = '' as $$
  update public.email_changes set changed_at = now(), previous_email = p_previous, new_email = null where user_id = p_user;
$$;

revoke all on function public._email_change_start(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public._email_change_check(uuid, text) from public, anon, authenticated;
revoke all on function public._email_change_done(uuid, text) from public, anon, authenticated;
grant execute on function public._email_change_start(uuid, text, text, text) to service_role;
grant execute on function public._email_change_check(uuid, text) to service_role;
grant execute on function public._email_change_done(uuid, text) to service_role;
