-- Mis salas (2026-12-01, acordado con el usuario): saved copies of the whole room (card + room) to switch between.
-- Pro: 3, Founder: 5. Without Pro they stay saved but locked (cannot be put or saved; can be deleted).
-- The daily storage cleanup keeps their files.

create table if not exists public.room_presets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  applied_at timestamptz
);
create index if not exists room_presets_user on public.room_presets (user_id, created_at);
alter table public.room_presets enable row level security;
create policy room_presets_read_own on public.room_presets for select using (user_id = auth.uid());

create or replace function public._preset_limit(p_user uuid) returns int language sql stable security definer set search_path = public as $$
  select case public.pro_tier(p_user) when 'founder' then 5 when 'pro' then 3 else 0 end
$$;

-- The list with a small picture's worth of data (not the whole room).
create or replace function public.room_preset_list() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'limit', public._preset_limit(auth.uid()),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'created_at', p.created_at, 'updated_at', p.updated_at, 'applied_at', p.applied_at,
        'thumb', jsonb_build_object('wallpaper', p.data->>'wallpaper', 'bg', p.data->>'bgColor', 'photo', p.data->'profiles'->0->>'photo',
          'name', p.data->'profiles'->0->>'name', 'cardBg', p.data->'profiles'->0->>'bgColor')) order by p.created_at)
      from public.room_presets p where p.user_id = auth.uid()), '[]'::jsonb))
$$;

create or replace function public.room_preset_save(p_id uuid, p_name text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); lim int; nm text := left(btrim(coalesce(p_name, '')), 40); rid uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  lim := public._preset_limit(me);
  if lim = 0 then raise exception 'pro_required'; end if;
  if jsonb_typeof(p_data) <> 'object' then raise exception 'bad_input'; end if;
  if length(p_data::text) > 3000000 then raise exception 'too_big'; end if;
  if nm = '' then nm := 'Mi sala'; end if;
  if p_id is not null then
    update public.room_presets set name = nm, data = p_data - 'published', updated_at = now() where id = p_id and user_id = me returning id into rid;
    if rid is null then raise exception 'not_found'; end if;
    return rid;
  end if;
  if (select count(*) from public.room_presets where user_id = me) >= lim then raise exception 'preset_limit'; end if;
  insert into public.room_presets (user_id, name, data) values (me, nm, p_data - 'published') returning id into rid;
  return rid;
end $$;

create or replace function public.room_preset_rename(p_id uuid, p_name text) returns void language sql security definer set search_path = public as $$
  update public.room_presets set name = coalesce(nullif(left(btrim(coalesce(p_name, '')), 40), ''), name) where id = p_id and user_id = auth.uid()
$$;

create or replace function public.room_preset_delete(p_id uuid) returns void language sql security definer set search_path = public as $$
  delete from public.room_presets where id = p_id and user_id = auth.uid()
$$;

-- Putting one: returns the room (the editor writes it as the draft and the published copy) and marks it as in use.
create or replace function public.room_preset_take(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); d jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public._preset_limit(me) = 0 then raise exception 'pro_required'; end if;
  update public.room_presets set applied_at = now() where id = p_id and user_id = me returning data into d;
  if d is null then raise exception 'not_found'; end if;
  return d;
end $$;

revoke all on function public._preset_limit(uuid) from public, anon, authenticated;
revoke all on function public.room_preset_list(), public.room_preset_save(uuid, text, jsonb), public.room_preset_rename(uuid, text),
  public.room_preset_delete(uuid), public.room_preset_take(uuid) from public, anon;
grant execute on function public.room_preset_list(), public.room_preset_save(uuid, text, jsonb), public.room_preset_rename(uuid, text),
  public.room_preset_delete(uuid), public.room_preset_take(uuid) to authenticated;

-- The daily storage cleanup must see the files of saved rooms as used.
create or replace function public.storage_gc_candidates(p_secret text, p_limit integer default 500)
returns setof text language plpgsql stable security definer set search_path to '' as $function$
declare
  v_secret text;
  v_blob   text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'storage_gc_secret';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'forbidden';
  end if;
  select coalesce(string_agg(t, ' '), '') into v_blob from (
    select data::text as t from public.canvases
    union all select row_to_json(o)::text from public.canvas_ops o
    union all select row_to_json(p)::text from public.profiles p
    union all select coalesce(e.thumb, '') from public.explore_cards e
    union all select row_to_json(l)::text from public.pro_locked l
    union all select r.data::text from public.room_presets r
  ) s;
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'canvas-assets'
      and o.created_at < now() - interval '24 hours'
      and (
        (not public.is_thumb_variant(o.name) and strpos(v_blob, o.name) = 0)
        or (public.is_thumb_variant(o.name) and not exists (
              select 1 from storage.objects x where x.bucket_id = 'canvas-assets' and x.name = public.thumb_variant_original(o.name)))
      )
    order by o.created_at
    limit greatest(1, least(p_limit, 1000));
end;
$function$;
