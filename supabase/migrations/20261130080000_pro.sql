-- myLand Pro (2026-11-30, pedido del usuario). Pro 3,20 USD/mes, Fundador 7,40 USD/mes (los pagos escriben esta tabla
-- después; por ahora solo a mano). Solo la base decide quién es Pro: nadie se lo puede poner desde la app.

create table if not exists public.pro_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null check (tier in ('pro', 'founder')),
  serial int unique,                 -- número de Fundador (#0001…), null para Pro
  since timestamptz not null default now(),
  until timestamptz,                 -- null = activo sin fecha de fin (lo maneja el cobro)
  prefs jsonb not null default '{}'::jsonb   -- caja del post, anillo, nombre, mascota (lo escribe el dueño con set_pro_prefs)
);
alter table public.pro_members enable row level security;
drop policy if exists pro_members_read on public.pro_members;
create policy pro_members_read on public.pro_members for select using (true);   -- insignias y cajas se ven para todos

create or replace function public.pro_tier(p_uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select tier from public.pro_members where user_id = p_uid and (until is null or until > now());
$$;
grant execute on function public.pro_tier(uuid) to anon, authenticated;

-- Largo de los posts: 280 gratis, 450 Pro, 650 Fundador.
create or replace function public.post_max(p_uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case public.pro_tier(p_uid) when 'founder' then 650 when 'pro' then 450 else 280 end;
$$;
grant execute on function public.post_max(uuid) to anon, authenticated;

-- El dueño guarda sus preferencias Pro (solo si es Pro; tamaño acotado; sin HTML).
create or replace function public.set_pro_prefs(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.pro_tier(me) is null then raise exception 'pro_required'; end if;
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 6000 or p::text ~ '[<>]' then raise exception 'bad_prefs'; end if;
  update public.pro_members set prefs = p where user_id = me;
end $$;
revoke all on function public.set_pro_prefs(jsonb) from public, anon;
grant execute on function public.set_pro_prefs(jsonb) to authenticated;

-- Lista pública chica (Explorar: marco de brillo; insignias).
create or replace function public.pro_list() returns table(user_id uuid, tier text, serial int)
language sql stable security definer set search_path = public as $$
  select user_id, tier, serial from public.pro_members where until is null or until > now();
$$;
grant execute on function public.pro_list() to anon, authenticated;

-- Posts: el tope de la tabla sube a 650; cada post se controla con el largo de quien lo escribe.
alter table public.comments drop constraint if exists comments_body_len;
alter table public.comments add constraint comments_body_len check (char_length(btrim(body)) <= 650 and (char_length(btrim(body)) >= 1 or attach is not null));

create or replace function public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid default null::uuid, p_style jsonb default null::jsonb, p_attach jsonb default null::jsonb)
 returns comments language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c public.comments; par public.comments;
  ao uuid; ak text; asrc text; att jsonb := null;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if me <> p_owner and not public.is_verified(me) then raise exception 'verify_required'; end if;
  if p_attach is not null then
    if p_parent is not null then raise exception 'bad_attach'; end if;
    begin ao := (p_attach->>'o')::uuid; exception when others then raise exception 'bad_attach'; end;
    ak := p_attach->>'k'; asrc := p_attach->>'s';
    if ak is null or ak !~ '^(st|im):[A-Za-z0-9_-]{1,64}$' or asrc is null or char_length(asrc) > 600 then raise exception 'bad_attach'; end if;
    if ao <> me and not exists (select 1 from public.reposts r where r.user_id = me and r.kind = 'resource' and r.owner_id = ao and r.rkey = ak) then raise exception 'bad_attach'; end if;
    if public.is_banned(ao) or public.resource_blocked(ao, ak) or not public.resource_src_ok(ao, asrc) then raise exception 'unavailable'; end if;
    att := jsonb_build_object('o', ao, 'k', ak, 's', asrc);
  end if;
  if char_length(b) > public.post_max(me) or (char_length(b) < 1 and att is null) then raise exception 'bad_length'; end if;
  if public.is_banned(me) or public.is_banned(p_owner) then raise exception 'unavailable'; end if;
  if not exists (select 1 from public.profiles where user_id = p_owner) then raise exception 'no_profile'; end if;
  if me <> p_owner then
    if exists (select 1 from public.profiles where user_id = p_owner and comments_off) then raise exception 'comments_off'; end if;
    if exists (select 1 from public.wall_blocks where owner_user_id = p_owner and blocked_user_id = me) then raise exception 'blocked'; end if;
  end if;
  if p_parent is not null then
    select * into par from public.comments where id = p_parent;
    if par.id is null or par.profile_user_id <> p_owner then raise exception 'bad_parent'; end if;
    if par.parent_id is not null then p_parent := par.parent_id; end if;
  end if;
  if (select count(*) from public.comments where author_user_id = me and created_at > now() - interval '30 seconds') >= 5
     or (select count(*) from public.comments where author_user_id = me and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too_fast';
  end if;
  insert into public.comments (profile_user_id, author_user_id, body, parent_id, style, attach)
  values (p_owner, me, b, p_parent, public.clean_post_style(p_style), att) returning * into c;
  return c;
end $function$;

-- Archivos por cuenta: 8 sin verificar, 100 verificada, 150 Pro, 250 Fundador.
drop policy if exists ml_assets_insert_own on storage.objects;
create policy ml_assets_insert_own on storage.objects for insert to authenticated with check (
  bucket_id = 'canvas-assets' and (storage.foldername(name))[1] = (auth.uid())::text
  and public.storage_user_file_count(auth.uid()) < case public.pro_tier(auth.uid())
    when 'founder' then 250 when 'pro' then 150
    else case when public.is_verified(auth.uid()) then 100 else 8 end end
);

-- Autores de los posts: suma su Pro (insignia, número, caja, anillo, nombre, mascota).
drop function if exists public.author_rooms(uuid[]);
create function public.author_rooms(p_ids uuid[])
returns table(user_id uuid, handle text, display_name text, room jsonb, pro jsonb)
language sql stable set search_path = public as $$
  select p.user_id, p.handle, p.display_name,
    (select jsonb_build_object('profiles', coalesce(x.s->'profiles', '[]'::jsonb), 'bgColor', x.s->'bgColor', 'wallpaper', x.s->'wallpaper')
       from (select case when jsonb_typeof(c.data->'published') = 'object' then c.data->'published' else c.data end as s
               from canvases c where c.user_id = p.user_id and c.type = 'space' order by c.created_at asc limit 1) x),
    (select jsonb_build_object('tier', m.tier, 'serial', m.serial, 'prefs', m.prefs) from public.pro_members m
      where m.user_id = p.user_id and (m.until is null or m.until > now()))
  from profiles p
  where p.user_id = any(p_ids[1:300]);
$$;
grant execute on function public.author_rooms(uuid[]) to anon, authenticated;

-- ── Cambiar el @ cada 14 días (para todos) ──────────────────────────────────────
alter table public.profiles add column if not exists handle_changed_at timestamptz;
create table if not exists public.handle_holds (
  handle text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  until timestamptz not null
);
alter table public.handle_holds enable row level security;   -- sin policies: solo las funciones

create or replace function public.profiles_handle_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.handle is distinct from old.handle then
    -- Elegir el nombre por primera vez (temp_ → real) y los cambios del admin no cuentan.
    if old.handle like 'temp\_%' or public.is_admin() or auth.uid() is null then return new; end if;
    if old.handle_changed_at is not null and old.handle_changed_at > now() - interval '14 days' then
      raise exception 'handle_cooldown';
    end if;
    if exists (select 1 from public.handle_holds h where h.handle = lower(new.handle) and h.until > now() and h.user_id <> old.user_id) then
      raise exception 'handle_taken';
    end if;
    new.handle_changed_at := now();
    -- El @ viejo queda guardado 14 días para la misma persona (y lleva a su nuevo perfil).
    insert into public.handle_holds (handle, user_id, until) values (old.handle, old.user_id, now() + interval '14 days')
      on conflict (handle) do update set user_id = excluded.user_id, until = excluded.until;
    delete from public.handle_holds where handle = lower(new.handle) and user_id = old.user_id;
  end if;
  return new;
end $$;
drop trigger if exists profiles_handle_guard on public.profiles;
create trigger profiles_handle_guard before update of handle on public.profiles
  for each row execute function public.profiles_handle_guard();

create or replace function public.handle_available(h text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where handle = lower(h))
     and not exists (select 1 from public.handle_holds where handle = lower(h) and until > now()
                     and user_id is distinct from auth.uid());
$$;
grant execute on function public.handle_available(text) to anon, authenticated;

-- Cuándo puedo volver a cambiarlo (null = ya).
create or replace function public.my_handle_next_change() returns timestamptz
language sql stable security definer set search_path = public as $$
  select case when handle_changed_at is null or handle_changed_at <= now() - interval '14 days' then null
              else handle_changed_at + interval '14 days' end
  from public.profiles where user_id = auth.uid();
$$;
grant execute on function public.my_handle_next_change() to authenticated;

-- A dónde lleva un @ viejo (perfil público: redirección durante los 14 días).
create or replace function public.handle_redirect(h text) returns text
language sql stable security definer set search_path = public as $$
  select p.handle from public.handle_holds x join public.profiles p on p.user_id = x.user_id
  where x.handle = lower(h) and x.until > now() and p.handle <> lower(h) limit 1;
$$;
grant execute on function public.handle_redirect(text) to anon, authenticated;
