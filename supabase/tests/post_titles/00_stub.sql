-- Lo que además toca 20261226140000_post_titles.sql (sobre los stubs de creem_test y mentions). Solo local.
alter table public.comments add column style jsonb, add column attach jsonb, add column pinned boolean default false, add column owner_liked boolean;
alter table public.comments add constraint comments_body_len check (char_length(btrim(body)) <= 650 and (char_length(btrim(body)) >= 1 or attach is not null));
alter table public.profiles add column comments_off boolean default false;
alter table public.reposts add column id uuid default gen_random_uuid(), add column kind text default 'post', add column src text;
create table public.verified_users (user_id uuid);
create table public.comment_reports (id uuid primary key default gen_random_uuid(), comment_id uuid, reporter_user_id uuid, body text, author_user_id uuid, profile_user_id uuid, created_at timestamptz default now(), unique (comment_id, reporter_user_id));
create table public.resource_meta (owner_id uuid, rkey text, removed boolean);
create function public.is_verified(p uuid) returns boolean language sql stable as $$ select exists (select 1 from public.verified_users where user_id = p) $$;
create function public.post_max(p uuid) returns int language sql stable as $$ select case public.pro_tier(p) when 'founder' then 650 when 'pro' then 450 else 280 end $$;
create function public.board_src_ok(a uuid, b text, c text) returns boolean language sql as $$ select true $$;
create function public.resource_blocked(a uuid, b text) returns boolean language sql as $$ select false $$;
create function public.resource_src_ok(a uuid, b text) returns boolean language sql as $$ select true $$;
create function public.admin_guard() returns void language sql as $$ select $$;
create function public.admin_handle(a uuid) returns text language sql as $$ select ''::text $$;
create function public.post_wall_v2(p_owner uuid, p_body text, p_parent uuid default null, p_style jsonb default null, p_attach jsonb default null) returns public.comments language sql as $$ select null::public.comments $$;
create function public.post_reposts_of(p_user uuid, p_before timestamptz default null, p_limit int default 21) returns table(repost_id uuid) language sql as $$ select null::uuid $$;
