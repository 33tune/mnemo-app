-- 2026-11-30 (Feed / muros directo a Supabase): the authors of posts with only what their little card needs
-- (the published card list + the room color / wallpaper), instead of each author's whole room (working copy +
-- published, ~4-50 KB each). Security invoker: the same RLS as reading `profiles` / `canvases` directly.
create or replace function public.author_rooms(p_ids uuid[])
returns table(user_id uuid, handle text, display_name text, room jsonb)
language sql stable
set search_path = public
as $$
  select p.user_id, p.handle, p.display_name,
    (select jsonb_build_object('profiles', coalesce(x.s->'profiles', '[]'::jsonb), 'bgColor', x.s->'bgColor', 'wallpaper', x.s->'wallpaper')
       from (select case when jsonb_typeof(c.data->'published') = 'object' then c.data->'published' else c.data end as s
               from canvases c
              where c.user_id = p.user_id and c.type = 'space'
              order by c.created_at asc limit 1) x)
  from profiles p
  where p.user_id = any(p_ids[1:300]);
$$;

grant execute on function public.author_rooms(uuid[]) to anon, authenticated;
