-- Pruebas de 20261225140000_abuse_guards.sql con el rol real de la app (authenticated / anon). Solo Postgres local.
\set ON_ERROR_STOP on
set client_min_messages = notice;
create function public.t_eq(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FALLA %: % (se esperaba %)', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;
-- Corre un SQL y devuelve 'ok:<filas>' o el error.
create function public.t_try(q text) returns text language plpgsql as $$
declare n int;
begin execute q; get diagnostics n = row_count; return 'ok:' || n;
exception when insufficient_privilege then return 'sin permiso'; when others then return sqlerrm; end $$;
grant execute on function public.t_eq(text, text, text), public.t_try(text) to public;

insert into auth.users (id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid from generate_series(1, 5) i;
\set a 00000000-0000-0000-0000-000000000001
\set b 00000000-0000-0000-0000-000000000002

-- ── Perfiles y @ ──
set request.jwt.claim.sub = :'a';
set role authenticated;
select t_eq('crear perfil', t_try($$insert into profiles (user_id, handle, display_name, onboarding_completed) values ('00000000-0000-0000-0000-000000000001', 'temp_a', null, false)$$), 'ok:1');
select t_eq('elegir @', t_try($$update profiles set handle = 'ana', display_name = 'ana', onboarding_completed = true where user_id = '00000000-0000-0000-0000-000000000001'$$), 'ok:1');
select t_eq('cambiar @ una vez', t_try($$update profiles set handle = 'ana2' where user_id = '00000000-0000-0000-0000-000000000001'$$), 'ok:1');
select t_eq('otra vez: espera', t_try($$update profiles set handle = 'ana3' where user_id = '00000000-0000-0000-0000-000000000001'$$), 'handle_cooldown');
select t_eq('borrar la espera', t_try($$update profiles set handle_changed_at = null where user_id = '00000000-0000-0000-0000-000000000001'$$), 'sin permiso');
select t_eq('post_style a mano', t_try($$update profiles set post_style = '{}' where user_id = '00000000-0000-0000-0000-000000000001'$$), 'sin permiso');
select t_eq('volver a temp_', t_try($$update profiles set handle = 'temp_x' where user_id = '00000000-0000-0000-0000-000000000001'$$), 'handle_invalid');
select t_eq('comentarios apagados', t_try($$update profiles set comments_off = true where user_id = '00000000-0000-0000-0000-000000000001'$$), 'ok:1');
set request.jwt.claim.sub = :'b';
select t_eq('@ reservado al crear', t_try($$insert into profiles (user_id, handle, display_name, onboarding_completed) values ('00000000-0000-0000-0000-000000000002', 'ana', 'ana', true)$$), 'handle_taken');
select t_eq('crear con fecha inventada', t_try($$insert into profiles (user_id, handle, created_at) values ('00000000-0000-0000-0000-000000000002', 'beto', '2020-01-01')$$), 'sin permiso');
select t_eq('crear normal', t_try($$insert into profiles (user_id, handle, display_name, onboarding_completed) values ('00000000-0000-0000-0000-000000000002', 'beto', 'beto', true)$$), 'ok:1');

-- ── Boards (b no es Pro; a sí) ──
reset role; insert into pro_members (user_id, tier, until, source) values (:'a', 'pro', now() + interval '1 day', 'manual'); set role authenticated;
select t_eq('sin Pro: suscribirse', t_try($$insert into canvases (user_id, type, data) values ('00000000-0000-0000-0000-000000000002', 'myboard', '{"v":1,"boards":[],"subs":[{"u":"x","b":"y"}]}')$$), 'ok:1');
select t_eq('sin Pro: crear board', t_try($$update canvases set data = '{"boards":[{"id":"1","imgs":[]}]}' where user_id = '00000000-0000-0000-0000-000000000002'$$), 'pro_required');
select t_eq('sin Pro: otra cosa (sala)', t_try($$insert into canvases (user_id, type, data) values ('00000000-0000-0000-0000-000000000002', 'space', '{"boards":[{"id":"1"}]}')$$), 'ok:1');
set request.jwt.claim.sub = :'a';
select t_eq('Pro: crear board', t_try($$insert into canvases (user_id, type, data) values ('00000000-0000-0000-0000-000000000001', 'myboard', '{"boards":[{"id":"1","imgs":[{"src":"a"},{"src":"b"}]},{"id":"2","imgs":[]}]}')$$), 'ok:1');
select t_eq('Pro: 4 boards', t_try($$update canvases set data = '{"boards":[{},{},{},{}]}' where user_id = '00000000-0000-0000-0000-000000000001'$$), 'board_limit');
reset role; update pro_members set until = now() - interval '1 day' where user_id = :'a'; set role authenticated;
select t_eq('Pro vencido: cambiar una imagen', t_try($$update canvases set data = '{"boards":[{"id":"1","imgs":[{"src":"a"},{"src":"z"}]}]}' where user_id = '00000000-0000-0000-0000-000000000001'$$), 'pro_required');
select t_eq('Pro vencido: borrar y seguir a otros', t_try($$update canvases set data = '{"boards":[{"id":"1","imgs":[{"src":"b"}]}],"subs":[{"u":"q"}]}' where user_id = '00000000-0000-0000-0000-000000000001'$$), 'ok:1');

select t_eq('Pro vencido: guardar como la app (upsert) sin tocar boards', t_try($$insert into canvases (user_id, type, data) values ('00000000-0000-0000-0000-000000000001', 'myboard', '{"boards":[{"id":"1","imgs":[{"src":"b"}]}],"subs":[{"u":"q"},{"u":"r"}]}') on conflict (user_id, type) do update set data = excluded.data$$), 'ok:1');
select t_eq('Pro vencido: upsert con imagen nueva', t_try($$insert into canvases (user_id, type, data) values ('00000000-0000-0000-0000-000000000001', 'myboard', '{"boards":[{"id":"1","imgs":[{"src":"n"}]}]}') on conflict (user_id, type) do update set data = excluded.data$$), 'pro_required');

-- ── Visitas ──
select t_eq('visita propia', t_try($$insert into profile_views (profile_user_id, viewer_user_id, device_type) values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'mobile')$$), 'ok:1');
select t_eq('la misma cuenta recarga: no suma', t_try($$insert into profile_views (profile_user_id, viewer_user_id, device_type) values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'mobile')$$), 'ok:0');
select t_eq('la misma cuenta a otro perfil: suma', t_try($$insert into profile_views (profile_user_id, viewer_user_id) values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001')$$), 'ok:1');
select t_eq('visita a nombre de otra persona', t_try($$insert into profile_views (profile_user_id, viewer_user_id) values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003')$$), 'sin permiso');
set request.jwt.claim.sub = ''; set role anon;
select t_eq('visita sin cuenta', t_try($$insert into profile_views (profile_user_id, viewed_at) values ('00000000-0000-0000-0000-000000000002', '2020-01-01')$$), 'ok:1');
insert into profile_views (profile_user_id) select '00000000-0000-0000-0000-000000000002' from generate_series(1, 300);
reset role;
select t_eq('sin cuenta: tope por minuto', (select count(*)::text from profile_views where viewer_user_id is null), '60');
update profile_views set viewed_at = now() - interval '2 hours' where profile_user_id = '00000000-0000-0000-0000-000000000002';
insert into profile_views (profile_user_id) values ('00000000-0000-0000-0000-000000000002');
select t_eq('pasa el tiempo: vuelve a contar', (select count(*)::text from profile_views where viewer_user_id is null), '61');
select t_eq('Explorar cuenta cuentas, no recargas', (select views14::text from explore_signals(array['00000000-0000-0000-0000-000000000002']::uuid[])), '1');
select t_eq('fecha de la base', (select count(*)::text from profile_views where viewed_at < now() - interval '1 day'), '0');
select t_eq('bucket sin image/*', (select (not 'image/*' = any(allowed_mime_types))::text from storage.buckets), 'true');
