-- Posts fijados arriba del Feed de TODOS por unos días (2026-11-29, pedido del usuario: el post de Patreon de @nico).
-- APLICADA. Para fijar otro: insert into feed_pins (post_id, until) values ('<id>', now() + interval '3 days').
create table if not exists public.feed_pins (
  post_id uuid primary key references public.comments(id) on delete cascade,
  until timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.feed_pins enable row level security;
drop policy if exists feed_pins_read on public.feed_pins;
create policy feed_pins_read on public.feed_pins for select using (true);

insert into public.feed_pins (post_id, until) values ('c5562e49-d2a7-41d2-b9fd-db4438a20976', now() + interval '3 days')
  on conflict (post_id) do update set until = excluded.until;

update public.comments set pinned = (id = 'c5562e49-d2a7-41d2-b9fd-db4438a20976')
  where profile_user_id = (select user_id from public.profiles where handle = 'nico') and parent_id is null
    and (pinned or id = 'c5562e49-d2a7-41d2-b9fd-db4438a20976');
