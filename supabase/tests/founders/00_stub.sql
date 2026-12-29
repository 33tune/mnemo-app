-- Lo que falta para admin_payments y author_rooms.
create or replace function public.admin_guard() returns void language sql as $$ select $$;
alter table auth.users add column if not exists email text;
create table if not exists public.events (id bigserial, at timestamptz default now(), name text, path text, user_id uuid, actor text);
grant select on public.profiles, public.canvases, public.pro_members, public.premium_members, public.badge_stats to anon, authenticated;
