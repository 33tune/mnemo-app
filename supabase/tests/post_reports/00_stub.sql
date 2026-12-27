-- Lo que además toca 20261228120000_post_reports.sql. Solo local.
create table if not exists public.admins (user_id uuid primary key);
alter table public.comments enable row level security;
grant usage on schema public, auth to anon, authenticated;
grant select on public.comments to anon, authenticated;
alter function public.is_banned(uuid) security definer; -- como en la base real
alter table public.favorites add column if not exists hidden boolean;
create table if not exists public.feed_boost (user_id uuid primary key, created_at timestamptz not null default now());
create or replace function public.admin_reach_ok(p timestamptz) returns boolean language sql immutable as $$ select true $$;
create or replace function public.admin_guard() returns void language plpgsql stable security definer as $$ begin if not exists (select 1 from public.admins where user_id = auth.uid()) then raise exception 'not_admin'; end if; end $$;
