-- 2026-12-13 · Alivio de la base (incidente de Disk IO). Solo frecuencias y una caché; no borra nada.
-- 1) moderate-images: cada 30 s → cada 2 min. Cada corrida recorre storage.objects (sin índice por fecha),
--    que creció mucho con las copias s160…s1280. Revertir:
--    select cron.alter_job(jobid, schedule := '30 seconds') from cron.job where jobname = 'moderate-images';
-- 2) author-reach: cada 10 → cada 30 min (recorre feed_seen de 24 h; solo afina un divisor lento del ranking).
--    Revertir: select cron.alter_job(jobid, schedule := '*/10 * * * *') from cron.job where jobname = 'author-reach';
-- 3) explore_list(): mismo resultado, pero guardado 10 min en explore_list_cache. Lo recalcula una sola
--    conexión a la vez (advisory lock); las demás devuelven la copia guardada. Antes, cuando la consulta
--    se pasaba de tiempo, /api/explore la reintentaba sin caché y se amontonaban (7 subconsultas × 300 cards).

select cron.alter_job(jobid, schedule := '*/2 * * * *') from cron.job where jobname = 'moderate-images';
select cron.alter_job(jobid, schedule := '*/30 * * * *') from cron.job where jobname = 'author-reach';

create table if not exists public.explore_list_cache (
  id int primary key default 1 check (id = 1),
  rows jsonb not null,
  at timestamptz not null default now()
);
alter table public.explore_list_cache enable row level security;
revoke all on public.explore_list_cache from anon, authenticated;

-- La consulta original, intacta, con otro nombre.
create or replace function public._explore_list_compute()
returns table (user_id uuid, handle text, created_at timestamptz, updated_at timestamptz, thumb text, content real,
  finished boolean, collection boolean, name text, views14 bigint, favs bigint, favs14 bigint, posts14 bigint, edit_minutes numeric, edits bigint)
language sql stable security definer set search_path = public as $$
  with c as (
    select e.*, p.handle, p.created_at as pcreated from public.explore_cards e
    join public.profiles p on p.user_id = e.user_id
    where e.thumb is not null and e.finished
      and p.handle not like 'temp\_%' and coalesce(p.onboarding_completed, true)
      and not exists (select 1 from public.banned_users b where b.user_id = e.user_id)
      and exists (select 1 from public.verified_users v where v.user_id = e.user_id)
  )
  select c.user_id, c.handle, c.pcreated, c.updated_at, c.thumb, c.content, c.finished, c.collection, c.name,
    coalesce(s.views14, 0)::bigint, coalesce(s.favs, 0)::bigint, coalesce(s.favs14, 0)::bigint, coalesce(s.posts14, 0)::bigint,
    coalesce(s.edit_minutes, 0)::numeric, coalesce(s.edits, 0)::bigint
  from c left join public.explore_signals(array(select user_id from c)) s on s.user_id = c.user_id
$$;
revoke all on function public._explore_list_compute() from public, anon, authenticated;

create or replace function public.explore_list()
returns table (user_id uuid, handle text, created_at timestamptz, updated_at timestamptz, thumb text, content real,
  finished boolean, collection boolean, name text, views14 bigint, favs bigint, favs14 bigint, posts14 bigint, edit_minutes numeric, edits bigint)
language plpgsql volatile security definer set search_path = public as $$
declare c jsonb; c_at timestamptz;
begin
  select x.rows, x.at into c, c_at from public.explore_list_cache x where x.id = 1;
  if c is null or c_at < now() - interval '10 minutes' then
    if pg_try_advisory_xact_lock(hashtext('explore_list_cache')) then
      select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into c from public._explore_list_compute() r;
      insert into public.explore_list_cache as t (id, rows, at) values (1, c, now())
        on conflict (id) do update set rows = excluded.rows, at = excluded.at;
    elsif c is null then
      return query select * from public._explore_list_compute();
      return;
    end if;
  end if;
  return query select * from jsonb_to_recordset(c) as r(user_id uuid, handle text, created_at timestamptz, updated_at timestamptz,
    thumb text, content real, finished boolean, collection boolean, name text, views14 bigint, favs bigint, favs14 bigint,
    posts14 bigint, edit_minutes numeric, edits bigint);
end $$;
grant execute on function public.explore_list() to anon, authenticated;
