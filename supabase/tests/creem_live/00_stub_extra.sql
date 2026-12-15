-- Lo que la migración real usa además del stub de creem_test: puente, pro_locked, _room_extras y pg_cron.
create table public.pro_bridge (user_id uuid primary key, kind text not null, until timestamptz not null, closed_at timestamptz,
  closed_reason text, created_at timestamptz not null default now());
create table public.pro_locked (user_id uuid primary key, images jsonb not null default '[]', stickers jsonb not null default '[]',
  music jsonb, until timestamptz not null);
create or replace function public._room_extras(d jsonb, lim jsonb, out images jsonb, out stickers jsonb, out music jsonb)
language sql immutable as $$ select coalesce(d->'images', '[]'::jsonb), '[]'::jsonb, null::jsonb $$;
create schema if not exists cron;
create table cron.job (jobid serial primary key, jobname text unique, schedule text, command text);
create or replace function cron.schedule(n text, s text, c text) returns bigint language sql as $$
  insert into cron.job (jobname, schedule, command) values (n, s, c) on conflict (jobname) do update set schedule = excluded.schedule
  returning jobid::bigint $$;
create or replace function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname = n returning true $$;
alter table public.canvases add column if not exists created_at timestamptz not null default now();
