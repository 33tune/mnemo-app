-- Revisar antes de borrar (2027-01-02, pedido del usuario). Aplicada el 2027-01-02 (`moderation_hold`).
-- Antes: el moderador borraba el archivo en el momento y el admin veía solo una fila con el motivo. Ahora nada se borra sin que el admin lo vea:
--   · lo que el moderador marca sale del público en el momento (pasa de `canvas-assets` a `moderation-hold`, un bucket privado que solo abre
--     un admin) y queda 'held' hasta que decide en Admin › Imágenes;
--   · «Está bien» lo devuelve a su lugar (y, si esa imagen causó un baneo automático, saca el baneo); «Borrar» lo deja 30 días más y recién ahí se borra;
--   · las fotos de posts rechazadas se copian también a ese bucket (`post/<id>.<ext>`).
-- Avisos y baneos automáticos siguen igual. Una imagen devuelta ya no cuenta para el baneo.
-- Orden: aplicar esto y enseguida publicar las edge functions moderate-images y post-image (la vieja moderate-images queda frenada mientras tanto,
-- porque moderation_to_delete ya no existe: no borra nada).
set local lock_timeout = '5s';

-- ── Dónde esperan los archivos ──
insert into storage.buckets (id, name, public) values ('moderation-hold', 'moderation-hold', false) on conflict (id) do update set public = false;
drop policy if exists ml_hold_admin_read on storage.objects;
create policy ml_hold_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'moderation-hold' and (select public.is_admin()));

alter table public.image_moderation drop constraint if exists image_moderation_status_check;
alter table public.image_moderation add constraint image_moderation_status_check
  check (status in ('pending', 'ok', 'blur', 'held', 'to_delete', 'to_restore', 'deleted', 'error')) not valid;
-- file: dónde se vio el archivo por última vez (public · hold · gone). was: lo que había hecho el moderador antes de que el admin decidiera.
alter table public.image_moderation add column if not exists file text not null default 'public', add column if not exists was text;
update public.image_moderation set file = 'gone' where status = 'deleted' and file = 'public';
create index if not exists image_moderation_files on public.image_moderation (checked_at desc)
  where status in ('held', 'to_delete', 'to_restore') and (file = 'public' or status = 'to_restore');

alter table public.post_images add column if not exists file text not null default 'public', add column if not exists reviewed_at timestamptz;
create index if not exists post_images_refused_idx on public.post_images (checked_at desc) where status = 'no';

-- ── Lo que hace el moderador ──
create or replace function public.moderation_record(p_secret text, p_name text, p_verdict text, p_scores jsonb)
returns text language plpgsql security definer set search_path to 'public' as $$
declare r public.image_moderation; prior int; act text := 'none';
begin
  perform public.moderation_check_secret(p_secret);
  select * into r from public.image_moderation where name = p_name;
  if not found then return 'none'; end if;
  if p_verdict = 'error' then
    update public.image_moderation set status = 'error', checked_at = now() where name = p_name;
    return 'none';
  end if;
  if p_verdict not in ('ok', 'doubt', 'nude', 'gore', 'extreme') then raise exception 'bad verdict'; end if;
  if r.owner_id is not null and exists (select 1 from public.admins a where a.user_id = r.owner_id) and p_verdict <> 'ok' then
    p_verdict := 'doubt';
  end if;

  if p_verdict in ('nude', 'gore') then
    select count(*) into prior from public.image_moderation m
      where m.owner_id = r.owner_id and m.verdict = p_verdict and m.status in ('held', 'to_delete', 'deleted') and not m.backfill and m.name <> p_name;
  end if;
  if p_verdict = 'ok' then act := 'none';
  elsif p_verdict = 'doubt' then act := 'blur';
  elsif r.backfill then act := 'delete';
  elsif p_verdict = 'extreme' then act := 'ban';
  elsif p_verdict = 'nude' then act := case when prior = 0 then 'delete' when prior = 1 then 'delete_warn' else 'ban' end;
  elsif p_verdict = 'gore' then act := case when prior = 0 then 'delete_warn' else 'ban' end;
  end if;

  update public.image_moderation
    set verdict = p_verdict, scores = p_scores, action = act, was = null, reviewed_by = null, reviewed_at = null, checked_at = now(), file = 'public',
        status = case when act = 'none' then 'ok' when act = 'blur' then 'blur' else 'held' end
    where name = p_name;

  if act <> 'none' and r.owner_id is not null then delete from public.explore_cards where user_id = r.owner_id; end if;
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

create or replace function public.moderation_hidden() returns table(name text, status text)
language sql stable security definer set search_path to 'public' as $$
  select m.name, case when m.status = 'blur' then 'blur' else 'gone' end
  from public.image_moderation m where m.status in ('blur', 'held', 'to_delete', 'deleted')
  order by m.checked_at desc limit 5000;
$$;

-- El mail de un baneo automático lleva a la pantalla nueva (se cambia solo el texto: la dirección del admin no se copia acá).
do $$ declare d text := pg_get_functiondef('public.moderation_ban(uuid, text)'::regprocedure); begin
  execute replace(d, 'Podés revisarlo (y desbanear) en https://www.myland.lol/admin › Reportes.', 'Mira la imagen y decide en https://www.myland.lol/admin#imagenes');
end $$;

-- ── Lo que mueve la edge function (solo ella, con el secreto) ──
drop function if exists public.moderation_to_delete(text);
-- Una imagen y sus copias guardadas (src/lib/thumbVariants.ts).
create or replace function public._image_files(p_name text) returns text[] language sql immutable set search_path to '' as $$
  select array[p_name] || array(select p_name || '.v1' || v || '.webp' from unnest(array['a160','a240','a400','a640','a960','a1280','s160','s240']) v);
$$;
create or replace function public._image_objects(p_bucket text, p_name text) returns text[] language sql stable security definer set search_path to '' as $$
  select coalesce(array_agg(o.name), '{}') from unnest(public._image_files(p_name)) n join storage.objects o on o.bucket_id = p_bucket and o.name = n collate "C";
$$;
/** Lo que hay que esconder, devolver y (una vez por hora) borrar del todo. */
create or replace function public.moderation_files(p_secret text, p_purge boolean default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare moves jsonb; old jsonb := '[]';
begin
  perform public.moderation_check_secret(p_secret);
  select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'from', x.src, 'to', x.dst, 'files', public._image_objects(x.src, x.name))), '[]') into moves
  from (select m.name, case when m.status = 'to_restore' then 'moderation-hold' else 'canvas-assets' end src,
      case when m.status = 'to_restore' then 'canvas-assets' else 'moderation-hold' end dst
    from public.image_moderation m where m.status in ('held', 'to_delete', 'to_restore') and (m.file = 'public' or m.status = 'to_restore')
    order by m.checked_at desc limit 60) x;
  if coalesce(p_purge, extract(minute from now()) < 2) then
    select coalesce(jsonb_agg(z.name), '[]') into old from (
      select o.name from storage.objects o
      cross join lateral (select regexp_replace(o.name, '\.v1[as][0-9]+\.webp$', '') base) b
      where o.bucket_id = 'moderation-hold' and greatest(o.created_at, o.updated_at) < now() - interval '30 days'
        -- Sin decidir, se queda (salvo que la cuenta ya no exista); decidida, 30 días desde la decisión.
        and not exists (select 1 from public.image_moderation m where m.name = b.base
          and ((m.reviewed_at is null and m.status = 'held' and exists (select 1 from auth.users u where u.id = m.owner_id)) or m.status = 'to_restore' or m.reviewed_at > now() - interval '30 days'))
        and not exists (select 1 from public.post_images i where b.base = 'post/' || i.id || '.' || i.ext
          and ((i.reviewed_at is null and exists (select 1 from auth.users u where u.id = i.user_id)) or i.reviewed_at > now() - interval '30 days'))
      limit 300) z;
  end if;
  return jsonb_build_object('moves', moves, 'purge', old);
end $$;
/** Después de mover o borrar: la base mira dónde quedó cada archivo. Lo que no se movió se vuelve a intentar en la vuelta siguiente. */
create or replace function public.moderation_files_done(p_secret text, p_names text[]) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.moderation_check_secret(p_secret);
  update public.image_moderation m set
    file = case when p.held and m.status <> 'to_restore' then 'hold' when p.pub then 'public' when p.held then 'hold' else 'gone' end,
    status = case
      when m.status = 'to_restore' then case when p.pub then 'ok' when p.held then m.status else 'deleted' end
      when p.pub and not p.held then m.status
      when m.status = 'to_delete' or not p.held then 'deleted'
      else m.status end
  from (select n.name, exists (select 1 from storage.objects o where o.bucket_id = 'moderation-hold' and o.name = n.name collate "C") held,
      exists (select 1 from storage.objects o where o.bucket_id = 'canvas-assets' and o.name = n.name collate "C") pub
    from (select distinct regexp_replace(x, '\.v1[as][0-9]+\.webp$', '') as name from unnest(p_names) x) n) p
  where m.name = p.name and (m.status in ('held', 'to_delete', 'to_restore') or (m.status = 'deleted' and not p.held));
  update public.post_images i set file = 'gone' where i.file = 'hold' and ('post/' || i.id || '.' || i.ext) = any (p_names)
    and not exists (select 1 from storage.objects o where o.bucket_id = 'moderation-hold' and o.name = ('post/' || i.id || '.' || i.ext) collate "C");
end $$;
create or replace function public.post_image_kept(p_id uuid) returns void language sql security definer set search_path to 'public' as $$
  update public.post_images set file = 'hold' where id = p_id and status = 'no';
$$;
-- La de 20261227180000_post_images.sql: una rechazada que todavía se guarda no pierde su fila.
create or replace function public.post_images_tick() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  delete from public.post_images where gone and file <> 'hold' and created_at < now() - interval '30 days';
  if exists (select 1 from public._post_images_loose()) then
    perform net.http_post(
      url := 'https://xfefrruwyrhkiijrhxtp.supabase.co/functions/v1/post-image',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-mod-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'moderation_secret')),
      body := '{"action":"clean"}'::jsonb, timeout_milliseconds := 60000);
  end if;
end $$;
revoke execute on function public._image_files(text), public._image_objects(text, text), public.moderation_files(text, boolean), public.moderation_files_done(text, text[]),
  public.post_image_kept(uuid), public.post_images_tick(), public.moderation_record(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.moderation_files(text, boolean), public.moderation_files_done(text, text[]), public.post_image_kept(uuid),
  public.moderation_record(text, text, text, jsonb) to service_role;

-- ── Admin › Imágenes ──
create or replace function public.admin_images_counts() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform public.admin_guard();
  return jsonb_build_object(
    'todo', (select count(*) from public.image_moderation where status in ('blur', 'held'))
      + (select count(*) from public.post_images where status = 'no' and file = 'hold' and reviewed_at is null),
    'bans', (select count(*) from public.banned_users),
    'waiting', (select count(*) from public.image_moderation where status in ('pending', 'error') and tries < 4));
end $$;

-- p_view: todo (por decidir) · deleted · passed (lo que pasó el filtro) · bans (lo marcado de cuentas baneadas) · user (todo lo de una persona).
-- bucket + path = el archivo; light = su copia más liviana. Sin bucket, el archivo ya no existe. Las fotos de posts que se ven llevan su dirección en src.
create or replace function public.admin_images(p_view text default 'todo', p_user uuid default null, p_before timestamptz default null, p_limit int default 60)
returns table(id text, kind text, owner_id uuid, handle text, banned boolean, ban_reason text, verdict text, action text, scores jsonb, state text,
  bucket text, path text, light text, src text, at timestamptz, reviewed_at timestamptz, strikes int)
language plpgsql stable security definer set search_path to 'public' as $$
declare room text; post text;
begin
  perform public.admin_guard();
  if p_view = 'todo' then room := 'm.status in (''blur'', ''held'')'; post := 'i.status = ''no'' and i.file = ''hold'' and i.reviewed_at is null';
  elsif p_view = 'deleted' then room := 'm.status in (''deleted'', ''to_delete'')'; post := 'i.status = ''no'' and i.verdict <> ''bad_image'' and (i.reviewed_at is not null or i.file <> ''hold'')';
  elsif p_view = 'passed' then room := 'm.status = ''ok'''; post := 'false';
  elsif p_view = 'bans' then room := 'm.owner_id in (select user_id from public.banned_users) and m.status in (''blur'', ''held'', ''to_delete'', ''deleted'')';
    post := 'i.status = ''no'' and i.verdict <> ''bad_image'' and i.user_id in (select user_id from public.banned_users)';
  elsif p_view = 'user' then room := 'm.owner_id = $1 and (m.status <> ''error'')'; post := 'i.user_id = $1 and (i.post_id is not null or (i.status = ''no'' and i.verdict <> ''bad_image''))';
  else raise exception 'bad_view'; end if;
  return query execute format($q$
    with l as (
      (select m.name id, 'room' kind, m.owner_id, m.verdict, coalesce(m.was, m.action) action, m.scores, m.status state, m.name path, null::text src, m.checked_at at, m.reviewed_at
       from public.image_moderation m where %1$s and ($2 is null or m.checked_at < $2) order by m.checked_at desc limit $3)
      union all
      (select 'pi:' || i.id, 'post', i.user_id, i.verdict, 'refused', i.scores,
          case when i.status <> 'no' then i.status when i.reviewed_at is null and i.file = 'hold' then 'held' else 'deleted' end,
          'post/' || i.id || '.' || i.ext, case when i.status = 'ok' and not i.gone then i.src end, coalesce(i.checked_at, i.created_at), i.reviewed_at
       from public.post_images i where %2$s and ($2 is null or coalesce(i.checked_at, i.created_at) < $2) order by coalesce(i.checked_at, i.created_at) desc limit $3)),
    p as (select * from l order by l.at desc limit $3)
    select p.id, p.kind, p.owner_id, public.admin_handle(p.owner_id), b.user_id is not null, b.reason, p.verdict, p.action, p.scores, p.state,
      f.bucket_id, p.path, coalesce(c.name, p.path), p.src, p.at, p.reviewed_at,
      (select count(*)::int from public.image_moderation s where s.owner_id = p.owner_id and s.verdict in ('nude', 'gore', 'extreme') and s.status in ('held', 'to_delete', 'deleted'))
    from p
    left join public.banned_users b on b.user_id = p.owner_id
    left join lateral (select o.bucket_id from storage.objects o where o.bucket_id in ('moderation-hold', 'canvas-assets') and o.name = p.path collate "C"
      order by o.bucket_id desc limit 1) f on true
    left join lateral (select o.name from unnest(array[p.path || '.v1a400.webp', p.path || '.v1a640.webp', p.path || '.v1s240.webp']) n
      join storage.objects o on o.bucket_id = f.bucket_id and o.name = n collate "C" order by o.name limit 1) c on true
    order by p.at desc$q$, room, post) using p_user, p_before, least(greatest(coalesce(p_limit, 60), 1), 200);
end $$;

create or replace function public.admin_banned() returns table(user_id uuid, handle text, reason text, banned_at timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform public.admin_guard();
  return query select b.user_id, public.admin_handle(b.user_id), b.reason, b.banned_at from public.banned_users b order by b.banned_at desc limit 300;
end $$;

-- ok = está bien (vuelve a verse) · delete = se borra (30 días más para arrepentirse) · review = deshacer, vuelve a la lista. Varias a la vez.
create or replace function public.admin_images_decide(p_ids text[], p_decision text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r public.image_moderation; x text; n int := 0; unbanned uuid[] := '{}'; act text; files boolean := false;
begin
  perform public.admin_guard();
  if p_decision not in ('ok', 'delete', 'review') then raise exception 'bad decision'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 200 then raise exception 'too_many'; end if;
  foreach x in array p_ids loop
    if x like 'pi:%' then
      -- Una foto de un post ya está afuera: acá solo se marca como vista.
      update public.post_images set reviewed_at = case when p_decision = 'review' then null else now() end where id = substr(x, 4)::uuid and status = 'no';
      if found then n := n + 1; end if;
      continue;
    end if;
    select * into r from public.image_moderation where name = x for update;
    if not found then continue; end if;
    act := coalesce(r.was, r.action);
    if p_decision = 'ok' and r.status in ('blur', 'held', 'to_delete', 'deleted') then
      if r.file = 'gone' then continue; end if;
      update public.image_moderation set status = case when r.status = 'blur' then 'ok' else 'to_restore' end, was = act, action = 'admin_ok',
        reviewed_by = auth.uid(), reviewed_at = now() where name = x;
      files := files or r.status <> 'blur';
      -- El aviso de esta imagen que todavía no vio, no sale.
      if act = 'delete_warn' then
        delete from public.moderation_notices where id = (select i.id from public.moderation_notices i where i.user_id = r.owner_id and i.kind = r.verdict and i.seen_at is null order by i.created_at desc limit 1);
      end if;
      if act = 'ban' and exists (select 1 from public.banned_users b where b.user_id = r.owner_id and b.reason like 'Moderación automática:%')
         and not exists (select 1 from public.image_moderation o where o.owner_id = r.owner_id and o.name <> x and coalesce(o.was, o.action) = 'ban' and o.status in ('held', 'to_delete', 'deleted')) then
        perform public.admin_unban(r.owner_id);
        unbanned := unbanned || r.owner_id;
      end if;
    elsif p_decision = 'delete' and r.status in ('blur', 'held', 'ok', 'to_restore') then
      update public.image_moderation set status = 'to_delete', was = act, action = 'admin_delete', file = case when r.status = 'held' then r.file else 'public' end,
        reviewed_by = auth.uid(), reviewed_at = now() where name = x;
      if r.status = 'held' and r.file <> 'public' then update public.image_moderation set status = 'deleted' where name = x; else files := true; end if;
    elsif p_decision = 'review' and r.reviewed_at is not null and r.status in ('ok', 'to_restore', 'to_delete', 'deleted') and r.file <> 'gone' then
      -- Deshacer: borrosa si era una duda y sigue en su lugar; la que nunca se marcó vuelve a estar bien; lo demás, escondida. file = 'public' hace que se vuelva a mirar dónde quedó.
      update public.image_moderation set status = case when act = 'none' then 'to_restore' when act = 'blur' and r.file = 'public' and r.status <> 'deleted' then 'blur' else 'held' end,
        action = act, was = null, file = 'public', reviewed_by = null, reviewed_at = null where name = x;
      files := true;
    else continue; end if;
    n := n + 1;
    if p_decision <> 'review' then perform public.admin_log('moderation_' || p_decision, r.owner_id, jsonb_build_object('file', x)); end if;
  end loop;
  -- Que los archivos se muevan ahora y no en la próxima vuelta (2 min).
  if files then
    perform net.http_post(
      url := 'https://xfefrruwyrhkiijrhxtp.supabase.co/functions/v1/moderate-images',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-mod-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'moderation_secret')),
      body := '{"action":"files"}'::jsonb, timeout_milliseconds := 60000);
  end if;
  return jsonb_build_object('done', n, 'unbanned', to_jsonb(unbanned));
end $$;
revoke execute on function public.admin_images_counts(), public.admin_images(text, uuid, timestamptz, int), public.admin_banned(), public.admin_images_decide(text[], text) from public, anon;
grant execute on function public.admin_images_counts(), public.admin_images(text, uuid, timestamptz, int), public.admin_banned(), public.admin_images_decide(text[], text) to authenticated;
notify pgrst, 'reload schema';
