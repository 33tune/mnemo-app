create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
insert into auth.users (id, created_at) select pg_temp.u(n), (case when n = 9 then '2026-11-01' else '2026-12-20' end)::timestamptz from generate_series(1, 9) n;
insert into profiles (user_id, handle) select pg_temp.u(n), h from unnest(array['ana','beto','caro_x','dani-1','eva','fede','gabi','hugo','ivan']) with ordinality t(h, n0), lateral (select n0::int n) k;
create function pg_temp.say(owner int, who int, b text, par uuid default null) returns uuid language sql as $$ insert into comments (profile_user_id, author_user_id, body, parent_id) values (pg_temp.u(owner), pg_temp.u(who), b, par) returning id $$;
create function pg_temp.told(c uuid) returns text language sql as $$ select coalesce(string_agg(p.handle, ',' order by p.handle), '') from comment_mentions m join profiles p using (user_id) where m.comment_id = c $$;
do $$
declare p uuid; r uuid; n bigint;
begin
  p := pg_temp.say(1, 2, 'hola gente');                       -- muro de ana, post de beto
  perform pg_temp.ok(pg_temp.told(p) = '', 'sin arrobas, sin avisos');
  r := pg_temp.say(1, 3, '@dani-1 mira esto', p);
  perform pg_temp.ok(pg_temp.told(r) = 'dani-1', 'avisa a quien se nombra en un post ajeno');
  perform pg_temp.ok(pg_temp.told(pg_temp.say(1, 3, '@ana @beto hola', p)) = '', 'al dueño del muro y al autor del post ya les llega respuesta');
  perform pg_temp.ok(pg_temp.told(pg_temp.say(1, 3, '@caro_x yo misma')) = '', 'nombrarse a uno mismo no avisa');
  perform pg_temp.ok(pg_temp.told(pg_temp.say(1, 3, '¿(@EVA)? sí, @eva!', p)) = 'eva', 'mayúsculas, signos y repetido: un aviso');
  perform pg_temp.ok(pg_temp.told(pg_temp.say(1, 3, 'mail@eva.com https://x.com/@eva', p)) = '', 'un correo o un link no es una mención');
  perform pg_temp.ok(pg_temp.told(pg_temp.say(9, 1, '@beto @caro_x @dani-1 @eva @fede @gabi @hugo')) = 'beto,caro_x,dani-1,eva,fede', 'hasta 5 por post, en orden');
  perform pg_temp.ok(pg_temp.told(pg_temp.say(1, 3, '@nadie', p)) = '', 'un @ que no existe');
  insert into wall_blocks values (pg_temp.u(8), pg_temp.u(3));
  perform pg_temp.ok(pg_temp.told(pg_temp.say(1, 3, '@hugo', p)) = '', 'quien te bloqueó no recibe tu mención');

  perform set_config('request.jwt.claim.sub', pg_temp.u(4)::text, true);
  perform pg_temp.ok((select count(*) from my_activity() where kind = 'mention') = 2, 'aparece en Avisos');
  perform pg_temp.ok((select count(*) from my_activity() where kind = 'mention' and post_id = r and wall_owner = pg_temp.u(1) and actor = pg_temp.u(3)) = 1, 'con quién, dónde y qué');
  perform pg_temp.ok(my_unread_activity() = 2, 'cuenta en el número de la campana');
  insert into comment_reads values (pg_temp.u(4), now() + interval '1 second');
  perform pg_temp.ok(my_unread_activity() = 0, 'visto: el número vuelve a cero');
  insert into banned values (pg_temp.u(3));
  perform pg_temp.ok((select count(*) from my_activity() where kind = 'mention') = 1, 'una cuenta baneada no avisa');
  delete from comments where id = p;
  perform pg_temp.ok(not exists (select 1 from comment_mentions where comment_id = r), 'se borra con el post');

  perform pg_temp.ok(_post_style_for(pg_temp.u(1), '{"bg":"#E8CF86","color":"#111114","font":"Impact","fx":"glow","size":18}') = '{"bg":"#e8cf86","color":"#111114"}', 'gratis: solo colores de la paleta');
  perform pg_temp.ok(_post_style_for(pg_temp.u(1), '{"bg":"#123456","font":"Impact"}') is null, 'gratis: otro color no pasa');
  perform pg_temp.ok(_post_style_for(pg_temp.u(9), '{"bg":"#123456","font":"Impact"}') = '{"bg":"#123456","font":"Impact"}', 'cuenta de antes: igual que siempre');
  insert into premium_members (user_id, source) values (pg_temp.u(1), 'manual');
  perform pg_temp.ok(_post_style_for(pg_temp.u(1), '{"bg":"#123456","font":"Impact"}') = '{"bg":"#123456","font":"Impact"}', 'Premium: todo');
  perform pg_temp.ok(not has_function_privilege('authenticated', '_post_style_for(uuid, jsonb)', 'execute') and not has_function_privilege('anon', '_comment_mentions_fill()', 'execute')
    and not has_table_privilege('authenticated', 'comment_mentions', 'select'), 'lo interno no se puede llamar desde afuera');
end $$;
