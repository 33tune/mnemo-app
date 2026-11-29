-- Moderador de imágenes (2026-11-29, pedido del usuario). Las imágenes se suben al instante como siempre; cada 30 s
-- pg_cron llama a la edge function `moderate-images`, que le pasa las imágenes nuevas del bucket a OpenAI
-- (omni-moderation-latest, gratis) y anota el resultado acá con moderation_record. Reglas del usuario:
--   · dudosa            → se ve borrosa en todos lados y va a Admin › Reportes (la decide el admin);
--   · desnudo           → se borra; la 2.ª vez se borra + aviso; la 3.ª, la cuenta se banea;
--   · muy gore          → se borra + aviso (una sola vez); la siguiente, se banea;
--   · extremo           → se borra y la cuenta se banea en seguida.
-- Las imágenes subidas antes de este cambio se revisan una vez (se borran / se ven borrosas), pero no suman avisos
-- ni baneos. Las cuentas de `admins` nunca se banean solas. El navegador aplica "borrosa" / "borrada" en todo lugar
-- donde aparezca el archivo (ModerationShield, lista pública de nombres en moderation_hidden).

create table if not exists public.image_moderation (
  name text primary key,                 -- storage.objects.name (bucket canvas-assets)
  owner_id uuid,
  status text not null default 'pending' check (status in ('pending', 'ok', 'blur', 'to_delete', 'deleted', 'error')),
  verdict text check (verdict in ('ok', 'doubt', 'nude', 'gore', 'extreme')),
  action text,                           -- none · blur · delete · delete_warn · ban · admin_ok · admin_delete
  scores jsonb,
  backfill boolean not null default false,
  tries int not null default 0,
  uploaded_at timestamptz,
  checked_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz
);
create index if not exists image_moderation_owner on public.image_moderation (owner_id, verdict);
create index if not exists image_moderation_status on public.image_moderation (status, checked_at desc);
alter table public.image_moderation enable row level security;
-- Sin policies: solo por las funciones de abajo.

create table if not exists public.moderation_notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('nude', 'gore')),
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists moderation_notices_user on public.moderation_notices (user_id) where seen_at is null;
alter table public.moderation_notices enable row level security;

-- When the moderator started: everything uploaded before is "backfill" (checked, never counts for bans).
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'moderation_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'moderation_secret');
  end if;
  if not exists (select 1 from vault.secrets where name = 'moderation_since') then
    perform vault.create_secret(now()::text, 'moderation_since');
  end if;
end $$;

create or replace function public.moderation_check_secret(p_secret text) returns void
language plpgsql stable security definer set search_path = '' as $$
declare v text;
begin
  select decrypted_secret into v from vault.decrypted_secrets where name = 'moderation_secret';
  if v is null or p_secret is distinct from v then raise exception 'forbidden'; end if;
end $$;
revoke all on function public.moderation_check_secret(text) from public, anon, authenticated;

-- The next pictures to check (newest first, so a fresh upload never waits behind the old ones).
create or replace function public.moderation_take(p_secret text, p_limit int default 20)
returns table (name text, owner_id uuid, mimetype text, backfill boolean)
language plpgsql volatile security definer set search_path = public as $$
declare since timestamptz;
begin
  perform public.moderation_check_secret(p_secret);
  select decrypted_secret::timestamptz into since from vault.decrypted_secrets where vault.decrypted_secrets.name = 'moderation_since';
  return query
  with c as (
    select o.name, o.created_at, o.metadata->>'mimetype' mt,
      case when split_part(o.name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           then split_part(o.name, '/', 1)::uuid
           when o.owner_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then o.owner_id::uuid end ow
    from storage.objects o
    left join public.image_moderation m on m.name = o.name
    where o.bucket_id = 'canvas-assets'
      and coalesce(o.metadata->>'mimetype', '') ~ '^image/(jpeg|png|webp|gif|avif)$'
      and o.name not like '%/explore-thumb.jpg'
      and (m.name is null
           or (m.status = 'pending' and m.checked_at < now() - interval '5 minutes' and m.tries < 4)
           or (m.status = 'error' and m.tries < 4 and m.checked_at < now() - interval '10 minutes'))
    order by o.created_at desc
    limit least(greatest(coalesce(p_limit, 20), 1), 60)
  ),
  ins as (
    insert into public.image_moderation as im (name, owner_id, status, tries, uploaded_at, backfill, checked_at)
    select c.name, c.ow, 'pending', 1, c.created_at, c.created_at < since, now() from c
    on conflict on constraint image_moderation_pkey do update set status = 'pending', tries = im.tries + 1, checked_at = now()
    returning im.name, im.owner_id, im.backfill
  )
  select ins.name, ins.owner_id, c.mt, ins.backfill from ins join c on c.name = ins.name;
end $$;
revoke all on function public.moderation_take(text, int) from public, anon, authenticated;
grant execute on function public.moderation_take(text, int) to service_role;

-- Ban by the moderator (same effect as admin_ban), logged and mailed to the owner of myLand.
create or replace function public.moderation_ban(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_key text; v_handle text;
begin
  if p_user is null or exists (select 1 from public.admins a where a.user_id = p_user) then return; end if;
  insert into public.banned_users (user_id, reason) values (p_user, p_reason)
    on conflict (user_id) do update set reason = excluded.reason, banned_at = now();
  update auth.users set banned_until = 'infinity' where id = p_user;
  delete from auth.sessions where user_id = p_user;
  delete from public.explore_cards where user_id = p_user;
  select handle into v_handle from public.profiles where user_id = p_user;
  insert into public.admin_actions (admin_id, action, target_user, target_handle, detail)
    values (null, 'auto_ban', p_user, v_handle, jsonb_build_object('reason', p_reason));
  begin
    select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
    if v_key is not null then
      perform net.http_post(
        url := 'https://api.resend.com/emails',
        headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
        body := jsonb_build_object('from', 'myLand <hola@myland.lol>', 'to', jsonb_build_array('bautistagutierrezdead@gmail.com'),
          'subject', 'Moderador: baneada @' || coalesce(v_handle, '?'),
          'text', 'El moderador de imágenes baneó a @' || coalesce(v_handle, '?') || E'.\nMotivo: ' || p_reason ||
                  E'\n\nPodés revisarlo (y desbanear) en https://www.myland.lol/admin › Reportes.'));
    end if;
  exception when others then null;
  end;
end $$;
revoke all on function public.moderation_ban(uuid, text) from public, anon, authenticated;

-- One checked picture: applies the user's rules and says what the function has to do with the file.
create or replace function public.moderation_record(p_secret text, p_name text, p_verdict text, p_scores jsonb)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  r public.image_moderation;
  prior int;
  act text := 'none';
begin
  perform public.moderation_check_secret(p_secret);
  select * into r from public.image_moderation where name = p_name;
  if not found then return 'none'; end if;
  if p_verdict = 'error' then
    update public.image_moderation set status = 'error', checked_at = now() where name = p_name;
    return 'none';
  end if;
  if p_verdict not in ('ok', 'doubt', 'nude', 'gore', 'extreme') then raise exception 'bad verdict'; end if;
  -- Never automatic on an admin's own pictures: only blur for review.
  if r.owner_id is not null and exists (select 1 from public.admins a where a.user_id = r.owner_id) and p_verdict <> 'ok' then
    p_verdict := 'doubt';
  end if;

  if p_verdict = 'ok' then act := 'none';
  elsif p_verdict = 'doubt' then act := 'blur';
  elsif r.backfill then act := 'delete';
  elsif p_verdict = 'extreme' then act := 'ban';
  elsif p_verdict = 'nude' then
    select count(*) into prior from public.image_moderation m
      where m.owner_id = r.owner_id and m.verdict = 'nude' and m.status = 'deleted' and not m.backfill and m.name <> p_name;
    act := case when prior = 0 then 'delete' when prior = 1 then 'delete_warn' else 'ban' end;
  elsif p_verdict = 'gore' then
    select count(*) into prior from public.image_moderation m
      where m.owner_id = r.owner_id and m.verdict = 'gore' and m.status = 'deleted' and not m.backfill and m.name <> p_name;
    act := case when prior = 0 then 'delete_warn' else 'ban' end;
  end if;

  update public.image_moderation
    set verdict = p_verdict, scores = p_scores, action = act, checked_at = now(),
        status = case when act = 'none' then 'ok' when act = 'blur' then 'blur' else 'deleted' end
    where name = p_name;

  if act <> 'none' and r.owner_id is not null then
    -- Its Explorar picture may show the image: out until the owner's editor takes a new one.
    delete from public.explore_cards where user_id = r.owner_id;
  end if;
  if act = 'delete_warn' then
    insert into public.moderation_notices (user_id, kind) values (r.owner_id, p_verdict);
  elsif act = 'ban' then
    perform public.moderation_ban(r.owner_id,
      case p_verdict when 'extreme' then 'Moderación automática: contenido extremo'
                     when 'nude' then 'Moderación automática: desnudos después del aviso'
                     else 'Moderación automática: violencia explícita después del aviso' end);
  end if;
  return act;
end $$;
revoke all on function public.moderation_record(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.moderation_record(text, text, text, jsonb) to service_role;

-- Files the admin decided to delete (Reportes › Borrar): the function removes them.
create or replace function public.moderation_to_delete(p_secret text) returns setof text
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.moderation_check_secret(p_secret);
  return query update public.image_moderation set status = 'deleted' where status = 'to_delete' returning name;
end $$;
revoke all on function public.moderation_to_delete(text) from public, anon, authenticated;
grant execute on function public.moderation_to_delete(text) to service_role;

-- Public: which files every page shows blurred or not at all (names are random UUIDs: nothing private).
create or replace function public.moderation_hidden() returns table (name text, status text)
language sql stable security definer set search_path = public as $$
  select m.name, case when m.status = 'blur' then 'blur' else 'gone' end
  from public.image_moderation m where m.status in ('blur', 'to_delete', 'deleted')
  order by m.checked_at desc limit 5000;
$$;
grant execute on function public.moderation_hidden() to anon, authenticated;

-- The warning the user sees once.
create or replace function public.my_moderation_notices() returns table (id bigint, kind text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.id, n.kind, n.created_at from public.moderation_notices n
  where n.user_id = auth.uid() and n.seen_at is null order by n.created_at;
$$;
grant execute on function public.my_moderation_notices() to authenticated;

create or replace function public.ack_moderation_notice(p_id bigint) returns void
language sql volatile security definer set search_path = public as $$
  update public.moderation_notices set seen_at = now() where id = p_id and user_id = auth.uid();
$$;
grant execute on function public.ack_moderation_notice(bigint) to authenticated;

-- Admin › Reportes: what the moderator did.
create or replace function public.admin_moderation(p_filter text default 'blur', p_limit int default 100)
returns table (name text, owner_id uuid, handle text, status text, verdict text, action text, scores jsonb,
  backfill boolean, uploaded_at timestamptz, checked_at timestamptz, banned boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select m.name, m.owner_id, public.admin_handle(m.owner_id), m.status, m.verdict, m.action, m.scores,
    m.backfill, m.uploaded_at, m.checked_at, exists (select 1 from public.banned_users b where b.user_id = m.owner_id)
  from public.image_moderation m
  where case coalesce(p_filter, 'blur')
          when 'blur' then m.status = 'blur'
          when 'deleted' then m.status in ('deleted', 'to_delete')
          when 'ban' then m.action = 'ban'
          else m.status <> 'pending' end
  order by m.checked_at desc limit least(coalesce(p_limit, 100), 300);
end $$;
grant execute on function public.admin_moderation(text, int) to authenticated;

create or replace function public.admin_moderation_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.admin_guard();
  return jsonb_build_object(
    'checked', (select count(*) from public.image_moderation where status not in ('pending', 'error')),
    'pending', (select count(*) from storage.objects o where o.bucket_id = 'canvas-assets'
                  and coalesce(o.metadata->>'mimetype', '') ~ '^image/(jpeg|png|webp|gif|avif)$'
                  and o.name not like '%/explore-thumb.jpg'
                  and not exists (select 1 from public.image_moderation m where m.name = o.name and m.status not in ('pending', 'error'))),
    'blur', (select count(*) from public.image_moderation where status = 'blur'),
    'deleted', (select count(*) from public.image_moderation where status in ('deleted', 'to_delete')),
    'bans', (select count(*) from public.image_moderation where action = 'ban'),
    'errors', (select count(*) from public.image_moderation where status = 'error'));
end $$;
grant execute on function public.admin_moderation_stats() to authenticated;

-- ok = the picture is fine (no blur); delete = the moderation function removes it.
create or replace function public.admin_moderation_decide(p_name text, p_decision text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.admin_guard();
  if p_decision = 'ok' then
    update public.image_moderation set status = 'ok', action = 'admin_ok', reviewed_by = auth.uid(), reviewed_at = now()
      where name = p_name and status = 'blur';
  elsif p_decision = 'delete' then
    update public.image_moderation set status = 'to_delete', action = 'admin_delete', reviewed_by = auth.uid(), reviewed_at = now()
      where name = p_name and status in ('blur', 'ok');
  else raise exception 'bad decision';
  end if;
  perform public.admin_log('moderation_' || p_decision, (select owner_id from public.image_moderation where name = p_name),
    jsonb_build_object('file', p_name));
end $$;
grant execute on function public.admin_moderation_decide(text, text) to authenticated;

-- Every 30 s.
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'moderate-images';
  perform cron.schedule('moderate-images', '30 seconds', $c$
    select net.http_post(
      url := 'https://xfefrruwyrhkiijrhxtp.supabase.co/functions/v1/moderate-images',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-mod-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'moderation_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000);
  $c$);
end $$;
