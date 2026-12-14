drop schema if exists public cascade; create schema public;
drop role if exists anon; drop role if exists authenticated; create role anon; create role authenticated;
create table public.pro_members(user_id uuid primary key, tier text, until timestamptz);
create table public.premium_members(user_id uuid, revoked_at timestamptz);
create function public.pro_tier(p_uid uuid) returns text language sql stable as $$ select tier from public.pro_members where user_id=p_uid and (until is null or until>now()) $$;
create function public.premium_of(p_uid uuid) returns boolean language sql stable as $$ select exists(select 1 from public.premium_members where user_id=p_uid and revoked_at is null) or public.pro_tier(p_uid) is not null $$;
create table public.canvases(id serial primary key, user_id uuid, type text, data jsonb not null);
\i supabase/migrations/20261214150000_pocket_guard.sql
-- Premium + prueba de Pro (until en 30 días)
insert into public.premium_members values ('00000000-0000-0000-0000-00000000000d',null);
insert into public.pro_members values ('00000000-0000-0000-0000-00000000000d','pro', now()+interval '30 days');
\set card '{"id":"x","extra":{"keep":1},"pocket":{"t":"lumia","ic":"pixel","wp":"noche"},"proPlayer":{"on":true,"skin":"wmp","tracks":[{"src":"s","title":"t"}]},"commentsBox":{"font":"Inter"},"stickers":[1,2]}'
insert into public.canvases(user_id,type,data) values ('00000000-0000-0000-0000-00000000000d','space', jsonb_build_object('profiles', jsonb_build_array(:'card'::jsonb), 'images','[1]'::jsonb, 'published', jsonb_build_object('profiles', jsonb_build_array(:'card'::jsonb), 'images','[1]'::jsonb, 'spaceMusic','{"a":1}'::jsonb)));
\echo '== A: con prueba Pro: todo publicado'
select data->'published'->'profiles'->0->'pocket' p, data->'published'->'profiles'->0->'proPlayer'->'on' on_ from public.canvases;
-- vence la prueba
update public.pro_members set until = now()-interval '1 minute';
-- escritura de premium_lapse_tick: toca published (p. ej. saca spaceMusic)
update public.canvases set data = data #- '{published,spaceMusic}';
\echo '== B: vencido tras el lapse: player apagado en publicado, tema e íconos siguen, resto intacto'
select data->'published'->'profiles'->0->'pocket' p, data->'published'->'profiles'->0->'proPlayer' pp, data->'published'->'profiles'->0->'extra' extra, data->'published'->'profiles'->0->'stickers' st, data->'published'->'images' img from public.canvases;
\echo '== C: borrador intacto (recuperable)'
select data->'profiles'->0->'proPlayer' draft_pp, data->'profiles'->0->'pocket' draft_p from public.canvases;
-- también se va el Premium (reembolso) → republicar a mano desde la API
update public.premium_members set revoked_at = now();
update public.canvases set data = jsonb_set(data,'{published,profiles,0}', data->'profiles'->0);
\echo '== D: sin Premium ni Pro: publicado sin t/ic, wp queda; borrador intacto'
select data->'published'->'profiles'->0->'pocket' p, data->'published'->'profiles'->0->'proPlayer'->'on' on_, data->'profiles'->0->'pocket' draft from public.canvases;
-- vuelve todo (renueva Pro) y la dueña guarda: el editor publica desde el borrador
update public.premium_members set revoked_at = null; update public.pro_members set until = now()+interval '30 days';
update public.canvases set data = jsonb_set(data,'{published,profiles,0}', data->'profiles'->0);
\echo '== E: vuelve el acceso + guardado: todo publicado de nuevo'
select data->'published'->'profiles'->0->'pocket' p, data->'published'->'profiles'->0->'proPlayer' pp from public.canvases;
\echo '== F: anon/authenticated no pueden llamar las funciones de la guardia'
select has_function_privilege('authenticated','public._pocket_clean_card(jsonb,boolean,boolean)','execute') auth_exec, has_function_privilege('anon','public._canvas_pocket_guard()','execute') anon_exec;
\echo '== G: rollback'
drop trigger canvases_pocket_guard on public.canvases; drop function public._canvas_pocket_guard(), public._pocket_clean_published(jsonb,boolean,boolean), public._pocket_clean_card(jsonb,boolean,boolean);
select count(*) rows_after_rollback, bool_and(data ? 'profiles') draft_ok from public.canvases;
