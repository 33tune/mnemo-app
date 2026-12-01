-- Paywall de cuentas nuevas (2026-12-01, decidido con el usuario: opción A).
-- Free accounts created from 2026-11-30 17:00 UTC (the 24 h before the paywall) keep 3 room images, 3 card stickers and
-- no room music. What they had beyond that is kept apart in pro_locked for 3 days: if they buy Pro the editor puts it
-- back; if not, the row is deleted and the daily storage cleanup frees the files. The editor never writes this table
-- (it saves whole rooms), so nothing here gets overwritten.

create table if not exists public.pro_locked (
  user_id uuid primary key references auth.users(id) on delete cascade,
  images jsonb not null default '[]',
  stickers jsonb not null default '[]',
  music jsonb,
  until timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.pro_locked enable row level security;
drop policy if exists pro_locked_read_own on public.pro_locked;
create policy pro_locked_read_own on public.pro_locked for select using (user_id = auth.uid());
drop policy if exists pro_locked_delete_own on public.pro_locked;
create policy pro_locked_delete_own on public.pro_locked for delete using (user_id = auth.uid());

-- The editor (a new free account over its limits) parks what it had to take out: appended, never duplicated,
-- the 3-day deadline set once.
create or replace function public.lock_extras(p_images jsonb, p_stickers jsonb, p_music jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.pro_tier(me) is not null then return; end if;
  if jsonb_typeof(coalesce(p_images, '[]')) <> 'array' or jsonb_typeof(coalesce(p_stickers, '[]')) <> 'array' then raise exception 'bad_input'; end if;
  if length(coalesce(p_images, '[]')::text) + length(coalesce(p_stickers, '[]')::text) > 400000 then raise exception 'too_big'; end if;
  insert into public.pro_locked (user_id, images, stickers, music, until)
  values (me, coalesce(p_images, '[]'), coalesce(p_stickers, '[]'), p_music, now() + interval '3 days')
  on conflict (user_id) do update set
    images = public.pro_locked.images || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(excluded.images) x
      where not exists (select 1 from jsonb_array_elements(public.pro_locked.images) y where y->>'id' = x->>'id')),
    stickers = public.pro_locked.stickers || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(excluded.stickers) x
      where not exists (select 1 from jsonb_array_elements(public.pro_locked.stickers) y where y->>'id' = x->>'id')),
    music = coalesce(excluded.music, public.pro_locked.music);
end $$;
revoke all on function public.lock_extras(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.lock_extras(jsonb, jsonb, jsonb) to authenticated;

-- One time: the accounts of the last 24 h, as they are now (working copy and published copy). Keeps the first 3.
create or replace function public._first_n(arr jsonb, n int) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(arr) = 'array'
    then coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(arr) with ordinality t(e, i) where i <= n), '[]'::jsonb)
    else arr end
$$;
create or replace function public._trim_room(d jsonb) returns jsonb language sql immutable as $$
  select case when d is null or jsonb_typeof(d) <> 'object' then d else (
    with a as (select case when d ? 'images' then jsonb_set(d, '{images}', public._first_n(d->'images', 3)) else d end as d),
    b as (select case when jsonb_typeof(a.d->'profiles'->0->'stickers') = 'array'
      then jsonb_set(a.d, '{profiles,0,stickers}', public._first_n(a.d->'profiles'->0->'stickers', 3)) else a.d end as d from a)
    select b.d - 'spaceMusic' from b
  ) end
$$;

with u as (
  select au.id from auth.users au
  where au.created_at >= '2026-11-30T17:00:00Z'
    and not exists (select 1 from public.pro_members m where m.user_id = au.id and (m.until is null or m.until > now()))
),
c as (
  select distinct on (cv.user_id) cv.id, cv.user_id, cv.data
  from public.canvases cv join u on u.id = cv.user_id where cv.type = 'space' order by cv.user_id, cv.created_at
),
x as (
  select c.*,
    coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(case when jsonb_typeof(c.data->'images') = 'array' then c.data->'images' else '[]' end) with ordinality t(e, i) where i > 3), '[]') extra_images,
    coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(case when jsonb_typeof(c.data->'profiles'->0->'stickers') = 'array' then c.data->'profiles'->0->'stickers' else '[]' end) with ordinality t(e, i) where i > 3), '[]') extra_stickers,
    case when c.data->'spaceMusic' ? 'url' then c.data->'spaceMusic' end music
  from c
),
ins as (
  insert into public.pro_locked (user_id, images, stickers, music, until)
  select user_id, extra_images, extra_stickers, music, now() + interval '3 days'
  from x where jsonb_array_length(extra_images) > 0 or jsonb_array_length(extra_stickers) > 0 or music is not null
  on conflict (user_id) do nothing
  returning user_id
)
update public.canvases cv
set data = case when jsonb_typeof(public._trim_room(cv.data)->'published') = 'object'
  then jsonb_set(public._trim_room(cv.data), '{published}', public._trim_room(cv.data->'published'))
  else public._trim_room(cv.data) end
from x where cv.id = x.id and x.user_id in (select user_id from ins);

-- After 3 days without Pro, the parked things go (the daily storage cleanup then frees the files).
select cron.schedule('pro-locked-gc', '17 * * * *', $$delete from public.pro_locked where until < now() and public.pro_tier(user_id) is null$$);

-- The daily storage cleanup must still see the parked files as used while they wait.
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
