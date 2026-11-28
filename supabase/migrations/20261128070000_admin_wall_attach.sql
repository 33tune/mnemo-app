-- Admin › Muros con imágenes (2026-11-28, pedido del usuario: "no veo cuando postean imágenes").
-- admin_wall_v2 = admin_wall + the attached fragment (attach, its owner's handle, whether it still shows)
-- and a new filter 'images' (posts with an attached picture).
create or replace function public.admin_wall_v2(p_q text default '', p_filter text default 'all', p_limit integer default 60, p_before timestamptz default null)
 returns table(id uuid, created_at timestamptz, body text, parent_id uuid, pinned boolean,
   author_id uuid, author_handle text, author_verified boolean, owner_id uuid, owner_handle text,
   likes bigint, reports bigint, replies bigint, attach jsonb, attach_owner text, attach_ok boolean)
 language plpgsql stable security definer set search_path to 'public' as $function$
declare q text := '%' || replace(replace(lower(coalesce(p_q, '')), '%', '\%'), '_', '\_') || '%';
begin
  perform public.admin_guard();
  return query
  select c.id, c.created_at, c.body, c.parent_id, coalesce(c.pinned, false),
    c.author_user_id, pa.handle, exists (select 1 from public.verified_users v where v.user_id = c.author_user_id),
    c.profile_user_id, po.handle,
    (select count(*) from public.comment_likes l where l.comment_id = c.id),
    (select count(*) from public.comment_reports r where r.comment_id = c.id),
    (select count(*) from public.comments x where x.parent_id = c.id),
    c.attach,
    case when c.attach is not null then public.admin_handle((c.attach->>'o')::uuid) end,
    case when c.attach is not null then
      (not coalesce((select m.removed from public.resource_meta m where m.owner_id = (c.attach->>'o')::uuid and m.rkey = c.attach->>'k'), false)
       and public.resource_src_ok((c.attach->>'o')::uuid, c.attach->>'s')) end
  from public.comments c
  left join public.profiles pa on pa.user_id = c.author_user_id
  left join public.profiles po on po.user_id = c.profile_user_id
  where (p_before is null or c.created_at < p_before)
    and (coalesce(p_q, '') = '' or lower(c.body) like q or lower(coalesce(pa.handle, '')) like q or lower(coalesce(po.handle, '')) like q)
    and (coalesce(p_filter, 'all') = 'all'
      or (p_filter = 'others' and c.author_user_id <> c.profile_user_id)
      or (p_filter = 'images' and c.attach is not null)
      or (p_filter = 'reported' and exists (select 1 from public.comment_reports r where r.comment_id = c.id))
      or (p_filter = 'unverified' and not exists (select 1 from public.verified_users v where v.user_id = c.author_user_id)))
  order by c.created_at desc
  limit greatest(1, least(p_limit, 200));
end $function$;
revoke execute on function public.admin_wall_v2(text, text, integer, timestamptz) from anon;
grant execute on function public.admin_wall_v2(text, text, integer, timestamptz) to authenticated;
