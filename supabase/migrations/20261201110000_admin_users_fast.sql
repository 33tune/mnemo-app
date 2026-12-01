-- Admin › Usuarios (2026-12-01: "canceling statement due to statement timeout"): the counts (views, favorites, posts,
-- files) ran for EVERY user before the page was cut, and the files one scanned storage per user. Now the page (50) is
-- picked first and only those rows are counted; files use the (bucket_id, name) index with a prefix range.
create or replace function public.admin_users_v2(p_q text default ''::text, p_filter text default 'all'::text, p_limit integer default 50, p_offset integer default 0)
returns table(user_id uuid, handle text, display_name text, email text, provider text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, onboarding_completed boolean, banned boolean, ban_reason text, views bigint, favorites bigint, has_note boolean, verified boolean, verify_method text, verified_at timestamp with time zone, posts bigint, files bigint, total bigint)
language plpgsql stable security definer set search_path to 'public', 'auth'
as $function$
#variable_conflict use_column
declare q text := '%' || replace(replace(lower(coalesce(p_q, '')), '%', '\%'), '_', '\_') || '%';
begin
  perform public.admin_guard();
  return query
  with u as (
    select au.id, p.handle, p.display_name, au.email::text as email,
           coalesce(au.raw_app_meta_data->>'provider', 'email') as provider,
           au.created_at, au.last_sign_in_at, p.onboarding_completed, v.method as vmethod, v.verified_at as vat
    from auth.users au left join public.profiles p on p.user_id = au.id
    left join public.verified_users v on v.user_id = au.id
    where (coalesce(p_q, '') = ''
       or lower(coalesce(p.handle, '')) like q or lower(coalesce(p.display_name, '')) like q
       or lower(coalesce(au.email, '')) like q)
      and (coalesce(p_filter, 'all') = 'all'
       or (p_filter = 'verified' and v.user_id is not null)
       or (p_filter = 'unverified' and v.user_id is null))
  ),
  pg as (
    select u.*, count(*) over () as tot from u
    order by u.created_at desc
    limit greatest(1, least(p_limit, 200)) offset greatest(0, p_offset)
  )
  select pg.id, pg.handle, pg.display_name, pg.email, pg.provider, pg.created_at, pg.last_sign_in_at,
         pg.onboarding_completed,
         b.user_id is not null, b.reason,
         (select count(*) from public.profile_views pv where pv.profile_user_id = pg.id),
         (select count(*) from public.favorites f where f.target_user_id = pg.id),
         exists (select 1 from public.notes n where n.user_id = pg.id and n.expires_at > now()),
         pg.vmethod is not null, pg.vmethod, pg.vat,
         (select count(*) from public.comments c where c.author_user_id = pg.id),
         (select count(*) from storage.objects o where o.bucket_id = 'canvas-assets'
            and o.name collate "C" >= pg.id::text || '/' and o.name collate "C" < pg.id::text || '0' and not public.is_thumb_variant(o.name)),
         pg.tot
  from pg left join public.banned_users b on b.user_id = pg.id
  order by pg.created_at desc;
end $function$;
