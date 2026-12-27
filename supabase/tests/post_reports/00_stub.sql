-- Lo que además toca 20261228120000_post_reports.sql. Solo local.
create table if not exists public.admins (user_id uuid primary key);
alter table public.comments enable row level security;
grant usage on schema public, auth to anon, authenticated;
grant select on public.comments to anon, authenticated;
alter function public.is_banned(uuid) security definer; -- como en la base real
