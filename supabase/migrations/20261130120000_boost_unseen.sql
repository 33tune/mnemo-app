-- @nico's posts work as announcements: every viewer gets each one at the top of their Feed until they have seen it once. (APLICADA)
create or replace function public.boost_unseen() returns table(post_id uuid)
language sql stable security definer set search_path = public as $$
  select c.id from comments c
  join feed_boost b on b.user_id = c.author_user_id
  where auth.uid() is not null
    and c.author_user_id <> auth.uid()
    and c.parent_id is null
    and c.profile_user_id = c.author_user_id
    and c.created_at > now() - interval '3 days'
    and c.created_at >= b.created_at
    and not exists (select 1 from feed_seen s where s.user_id = auth.uid() and s.post_id = c.id)
    and not exists (select 1 from feed_views v where v.user_id = auth.uid() and v.k = 'p:' || c.id::text)
  order by c.created_at desc
  limit 5;
$$;
revoke all on function public.boost_unseen() from public, anon;
grant execute on function public.boost_unseen() to authenticated;
