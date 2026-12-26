-- Lo mínimo de producción que toca 20261225140000_abuse_guards.sql (además de creem_test/00_stub.sql). Solo local.
create schema storage;
create table storage.buckets (id text primary key, allowed_mime_types text[]);
insert into storage.buckets values ('canvas-assets', array['image/*']);
create function public.is_admin() returns boolean language sql stable as $$ select false $$;
create table public.handle_holds (handle text primary key, user_id uuid not null, until timestamptz not null);
create table public.profiles (id uuid primary key default gen_random_uuid(), user_id uuid unique, handle text unique, display_name text,
  created_at timestamptz default now(), avatar_url text, onboarding_completed boolean, comments_off boolean, post_style jsonb, handle_changed_at timestamptz);
create table public.profile_views (id uuid primary key default gen_random_uuid(), profile_user_id uuid, viewer_user_id uuid, viewed_at timestamptz default now(), device_type text);
create function public.explore_signals(targets uuid[]) returns table(user_id uuid, views14 bigint) language sql stable security definer as $f$
  select t.uid, (select count(*) from public.profile_views v where v.profile_user_id = t.uid and v.viewer_user_id is distinct from t.uid)
  from unnest(targets) t(uid) $f$;
grant usage on schema public, auth to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
alter table public.profiles enable row level security;
create policy s on public.profiles for select using (true);
create policy i on public.profiles for insert with check (auth.uid() = user_id);
create policy u on public.profiles for update using (auth.uid() = user_id);
create unique index on public.canvases (user_id, type);
alter table public.canvases enable row level security;
create policy c on public.canvases using (auth.uid() = user_id);
alter table public.profile_views enable row level security;
create policy "Anyone can insert views" on public.profile_views for insert with check (true);
