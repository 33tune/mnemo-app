-- Esquema mínimo que imita producción, SOLO para probar 20261215140000_creem_test.sql en un Postgres local vacío.
-- Uso: supabase/tests/creem_test/run.sh (nunca contra la base real).
create extension if not exists pgcrypto;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
create schema if not exists auth;
create table auth.users (id uuid primary key, created_at timestamptz not null default now());
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create table public.pro_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null check (tier in ('pro', 'founder')),
  serial int, since timestamptz not null default now(), until timestamptz,
  prefs jsonb not null default '{}', source text not null default 'manual', lapse_done timestamptz
);
create table public.premium_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  source text not null check (source in ('paddle', 'gift', 'pro', 'manual')),
  txn_id text, gifted_by uuid, since timestamptz not null default now(), revoked_at timestamptz
);
create table public.paddle_subscriptions (id text primary key, user_id uuid not null, status text not null);
create table public.canvases (id uuid primary key default gen_random_uuid(), user_id uuid, type text, data jsonb);

create or replace function public.pro_tier(p_uid uuid) returns text language sql stable as $$
  select m.tier from public.pro_members m where m.user_id = p_uid and (m.until is null or m.until > now()) $$;
create or replace function public.premium_of(p_uid uuid) returns boolean language sql stable as $$
  select p_uid is not null and (exists (select 1 from public.premium_members m where m.user_id = p_uid and m.revoked_at is null)
    or public.pro_tier(p_uid) is not null) $$;
create or replace function public._premium_from() returns timestamptz language sql immutable as $$ select '2026-12-09 22:40Z'::timestamptz $$;
create or replace function public._room_limits(p_uid uuid) returns jsonb language sql stable as $$
  select case when public.premium_of(p_uid) then null else '{"images":0}'::jsonb end $$;
create or replace function public._trim_room_to(d jsonb, lim jsonb) returns jsonb language sql immutable as $$
  select d || jsonb_build_object('trimmed', true) $$;
