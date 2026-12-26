-- Lo mínimo de producción que tocan 20261226120000_mentions.sql y 20261226130000_free_post_colors.sql (además de creem_test/00_stub.sql). Solo local.
create table public.profiles (id uuid primary key default gen_random_uuid(), user_id uuid unique, handle text unique);
create table public.comments (id uuid primary key default gen_random_uuid(), profile_user_id uuid, author_user_id uuid, body text, parent_id uuid references public.comments(id) on delete cascade, created_at timestamptz default now());
create table public.comment_likes (comment_id uuid, user_id uuid, created_at timestamptz default now());
create table public.comment_reads (user_id uuid primary key, seen_at timestamptz);
create table public.favorites (user_id uuid, target_user_id uuid, created_at timestamptz default now());
create table public.reposts (user_id uuid, post_id uuid, owner_id uuid, rkey text, created_at timestamptz default now());
create table public.resource_comments (author_id uuid, owner_id uuid, rkey text, body text, created_at timestamptz default now());
create table public.resource_likes (user_id uuid, owner_id uuid, rkey text, created_at timestamptz default now());
create table public.wall_blocks (owner_user_id uuid, blocked_user_id uuid);
create table public.banned (u uuid);
create function public.is_banned(p uuid) returns boolean language sql stable as $$ select exists (select 1 from public.banned where u = p) $$;
create function public.clean_post_style(s jsonb) returns jsonb language sql immutable as $$ select nullif(jsonb_strip_nulls(s), '{}'::jsonb) $$;
