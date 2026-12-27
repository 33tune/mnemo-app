-- Un post que reportan 3 personas se esconde solo hasta que un admin lo mire (2026-12-28, pedido del usuario). Aplicada el 2026-12-27.
-- Va DESPUÉS de 20261227180000_post_images.sql (admin_wall_v2 sale de ahí).
-- comments.review: null = normal · 'test' = de prueba (20261228130000_post_test_mode.sql) · 'held' = escondido, espera al admin · 'kept' = el admin lo miró y está bien: no se vuelve a esconder.
-- Escondido = lo siguen viendo quien lo escribió (sin aviso) y el dueño del muro; para los demás no existe, en ningún lado (regla de lectura).
-- Costo: se cuenta SOLO al reportar, por el índice (comment_id, reporter_user_id); leer un post compara una columna más de la misma fila.
set local lock_timeout = '5s';
alter table public.comments add column if not exists review text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'comments_review_ok') then
    alter table public.comments add constraint comments_review_ok check (review is null or review in ('held', 'kept', 'test')) not valid;
  end if;
end $$;
create index if not exists comments_held_idx on public.comments (created_at desc) where review in ('held', 'test');
create index if not exists comment_reports_reporter_idx on public.comment_reports (reporter_user_id, created_at);

drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments for select to anon, authenticated using (
  ((review is null or review = 'kept') and not public.is_banned(author_user_id) and not public.is_banned(profile_user_id))
  or author_user_id = auth.uid() or profile_user_id = auth.uid());

-- Reportar: como antes, y al tercero que cuenta se esconde. Cuentan las cuentas verificadas, sin baneo y con más de 2 días (para que nadie
-- arme tres cuentas y calle a alguien). Más de 20 reportes por día de una persona no se anotan. Los posts de un admin no se esconden solos.
create or replace function public.report_post(p_id uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare c public.comments; me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into c from public.comments where id = p_id; if c.id is null or c.author_user_id = me then return; end if;
  if (select count(*) from public.comment_reports where reporter_user_id = me and created_at > now() - interval '24 hours') >= 20 then return; end if;
  insert into public.comment_reports (comment_id, reporter_user_id, body, author_user_id, profile_user_id)
  values (c.id, me, concat_ws(E'\n', nullif(c.title, ''), c.body), c.author_user_id, c.profile_user_id) on conflict do nothing;
  if not found or c.review is not null then return; end if;
  if (select count(*) from public.comment_reports r join auth.users u on u.id = r.reporter_user_id
      where r.comment_id = c.id and u.created_at < now() - interval '2 days' and public.is_verified(r.reporter_user_id) and not public.is_banned(r.reporter_user_id)) >= 3
     and not exists (select 1 from public.admins a where a.user_id = c.author_user_id) then
    update public.comments set review = 'held' where id = c.id and review is null;
  end if;
end $$;
revoke execute on function public.report_post(uuid) from public, anon;
grant execute on function public.report_post(uuid) to authenticated;

-- El admin lo miró: vuelve a verse y ya no se esconde solo. (Borrarlo = admin_delete_comment, como siempre.)
create or replace function public.admin_keep_post(p_id uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.admin_guard();
  update public.comments set review = 'kept' where id = p_id;
end $$;
revoke execute on function public.admin_keep_post(uuid) from public, anon;
grant execute on function public.admin_keep_post(uuid) to authenticated;

-- Admin › Muros: filtro 'held' = lo que espera revisión.
create or replace function public.admin_wall_v2(p_q text default '', p_filter text default 'all', p_limit integer default 60, p_before timestamptz default null)
returns table(id uuid, created_at timestamptz, body text, parent_id uuid, pinned boolean, author_id uuid, author_handle text, author_verified boolean, owner_id uuid, owner_handle text, likes bigint, reports bigint, replies bigint, attach jsonb, attach_owner text, attach_ok boolean)
language plpgsql stable security definer set search_path to 'public' as $function$
declare q text := '%' || replace(replace(lower(coalesce(p_q, '')), '%', '\%'), '_', '\_') || '%';
begin
  perform public.admin_guard();
  return query
  select c.id, c.created_at, concat_ws(E'\n', nullif(c.title, ''), c.body), c.parent_id, coalesce(c.pinned, false),
    c.author_user_id, pa.handle, exists (select 1 from public.verified_users v where v.user_id = c.author_user_id),
    c.profile_user_id, po.handle,
    (select count(*) from public.comment_likes l where l.comment_id = c.id),
    (select count(*) from public.comment_reports r where r.comment_id = c.id),
    (select count(*) from public.comments x where x.parent_id = c.id),
    c.attach,
    case when c.attach is not null then public.admin_handle((c.attach->>'o')::uuid) end,
    case when c.attach is not null then (select k.ok from public.attach_ok(array[(c.attach->>'o')::uuid], array[c.attach->>'k'], array[c.attach->>'s']) k) end
  from public.comments c
  left join public.profiles pa on pa.user_id = c.author_user_id
  left join public.profiles po on po.user_id = c.profile_user_id
  where (p_before is null or c.created_at < p_before)
    and (coalesce(p_q, '') = '' or lower(concat_ws(' ', c.title, c.body)) like q or lower(coalesce(pa.handle, '')) like q or lower(coalesce(po.handle, '')) like q)
    and (coalesce(p_filter, 'all') = 'all'
      or (p_filter = 'others' and c.author_user_id <> c.profile_user_id)
      or (p_filter = 'held' and c.review = 'held')
      or (p_filter = 'images' and c.attach is not null)
      or (p_filter = 'reported' and exists (select 1 from public.comment_reports r where r.comment_id = c.id))
      or (p_filter = 'unverified' and not exists (select 1 from public.verified_users v where v.user_id = c.author_user_id)))
  order by c.created_at desc
  limit greatest(1, least(p_limit, 200));
end $function$;

notify pgrst, 'reload schema';
