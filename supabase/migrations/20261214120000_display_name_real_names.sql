-- 2026-12-14 (pedido del usuario: «arregla esos errores»). Nombres reales a la vista.
-- Al registrarse con Google, profiles.display_name guardaba el nombre real de la cuenta de Google; la tabla se lee
-- públicamente y ese nombre salía en el link compartido (@maikygenerico). La interfaz ya no lo muestra (ea55d92) y
-- las cuentas nuevas guardan el @ (SetupScreen, ensureProfile). Acá: las filas cuyo display_name ES el nombre de
-- Google pasan a su @ (o a null si todavía no eligieron @). Nadie más se toca.
-- Respaldo privado (sin acceso desde la app) en _display_name_backup_20261214: se puede borrar cuando se confirme.

create table if not exists public._display_name_backup_20261214 (user_id uuid primary key, display_name text, backed_up_at timestamptz default now());
alter table public._display_name_backup_20261214 enable row level security;
revoke all on public._display_name_backup_20261214 from anon, authenticated;

insert into public._display_name_backup_20261214 (user_id, display_name)
  select p.user_id, p.display_name from public.profiles p join auth.users u on u.id = p.user_id
  where p.display_name is not null and p.display_name <> p.handle
    and p.display_name in (u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name')
on conflict (user_id) do nothing;

update public.profiles p
   set display_name = case when p.onboarding_completed is false then null else p.handle end
  from public._display_name_backup_20261214 b
 where b.user_id = p.user_id and p.display_name = b.display_name;

-- Segunda pasada (aplicada aparte como display_name_rest_to_handle): 94 filas más con un nombre que no coincidía
-- con los datos actuales de Google (entre ellas @maikygenerico). Ninguna pantalla deja elegir display_name y ya no se
-- muestra: todas pasan a su @, con el mismo respaldo.
insert into public._display_name_backup_20261214 (user_id, display_name)
  select p.user_id, p.display_name from public.profiles p
  where p.display_name is not null and p.display_name <> p.handle
on conflict (user_id) do nothing;

update public.profiles p set display_name = p.handle
  from public._display_name_backup_20261214 b
 where b.user_id = p.user_id and p.display_name = b.display_name and p.display_name <> p.handle
   and p.onboarding_completed is not false;
