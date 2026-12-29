-- Lo mínimo de producción que toca 20261229120000_badges_invites.sql (además de los otros stubs). Solo local.
create schema if not exists extensions;
create or replace function extensions.gen_random_bytes(n int) returns bytea language sql as $$ select public.gen_random_bytes(n) $$;
create or replace function extensions.digest(t text, a text) returns bytea language sql as $$ select public.digest(t, a) $$;
create table auth.sessions (user_id uuid, created_at timestamptz default now(), refreshed_at timestamp);
alter table public.profiles add column if not exists created_at timestamptz default now(), add column if not exists display_name text;
alter table public.canvases add column if not exists created_at timestamptz default now(), add column if not exists updated_at timestamptz default now();
create table public.handle_holds (handle text primary key, user_id uuid, until timestamptz);
create table public.explore_cards (user_id uuid primary key, thumb text, finished boolean not null default false, updated_at timestamptz default now());
create table public.profile_views (profile_user_id uuid, viewed_at timestamptz default now());
create table public.premium_gifts (id uuid primary key default gen_random_uuid(), buyer uuid, revoked_at timestamptz);
do $$ begin
  if to_regclass('public.admins') is null then create table public.admins (user_id uuid primary key); end if;
  if to_regprocedure('public.is_admin()') is null then execute 'create function public.is_admin() returns boolean language sql stable security definer as $f$ select exists (select 1 from public.admins where user_id = auth.uid()) $f$'; end if;
end $$;
