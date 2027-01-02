create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALLA: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.me(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true) $$;
-- Sube una imagen (con dos copias) y el moderador dice `v`.
create function pg_temp.up(n int, f text, v text) returns text language plpgsql as $$ declare nm text := pg_temp.u(n) || '/' || f; begin
  insert into storage.objects (bucket_id, name, version, metadata) select 'canvas-assets', x, '1', '{"mimetype":"image/webp"}' from unnest(array[nm, nm || '.v1a400.webp', nm || '.v1s240.webp']) x;
  if (select count(*) from public.moderation_take('clave', 20) t where t.name = nm) <> 1 then raise exception 'FALLA: no entró a la cola %', nm; end if;
  perform public.moderation_record('clave', nm, v, '{"sexual":0.9}'); return nm; end $$;
-- Lo que hace la edge function: mover lo que dice la base y avisar.
create function pg_temp.edge(fail boolean default false) returns int language plpgsql as $$ declare j jsonb := public.moderation_files('clave', false); m jsonb; n int := 0; begin
  for m in select jsonb_array_elements(j->'moves') loop
    if not fail then update storage.objects set bucket_id = m->>'to', version = gen_random_uuid()::text, updated_at = now() where bucket_id = m->>'from' and name in (select jsonb_array_elements_text(m->'files')); end if;
    n := n + 1;
  end loop;
  perform public.moderation_files_done('clave', array(select x->>'name' from jsonb_array_elements(j->'moves') x)); return n; end $$;
create function pg_temp.at(nm text) returns text language sql as $$ select string_agg(distinct bucket_id, '+') || ':' || count(*) from storage.objects where name like nm || '%' $$;
create function pg_temp.st(nm text) returns text language sql as $$ select status || '/' || file from image_moderation where name = nm $$;
insert into auth.users (id) select pg_temp.u(n) from generate_series(1, 9) n;
insert into profiles select pg_temp.u(n), 'per' || n from generate_series(1, 9) n;
insert into admins values (pg_temp.u(9));
do $$ declare a text; b text; c text; d text; x jsonb; i uuid; begin
  a := pg_temp.up(1, 'a.webp', 'nude');
  perform pg_temp.ok(pg_temp.st(a) = 'held/public' and exists (select 1 from moderation_hidden() h where h.name = a and h.status = 'gone'), 'un desnudo queda escondido en el momento');
  perform pg_temp.edge(true);
  perform pg_temp.ok(pg_temp.st(a) = 'held/public', 'si no se pudo mover, se vuelve a intentar');
  perform pg_temp.edge();
  perform pg_temp.ok(pg_temp.at(a) = 'moderation-hold:3' and pg_temp.st(a) = 'held/hold', 'pasa al lugar privado con sus copias, no se borra');
  perform pg_temp.ok(pg_temp.edge() = 0, 'y no se vuelve a tocar');

  perform pg_temp.me(1);
  begin perform admin_images(); perform pg_temp.ok(false, 'x'); exception when others then perform pg_temp.ok(sqlerrm = 'not_admin', 'solo un admin las ve'); end;
  begin perform admin_images_decide(array[a], 'ok'); perform pg_temp.ok(false, 'x'); exception when others then perform pg_temp.ok(sqlerrm = 'not_admin', 'solo un admin decide'); end;
  set local role authenticated; perform pg_temp.ok((select count(*) from storage.objects where bucket_id = 'moderation-hold') = 0, 'quien la subió no llega al archivo'); reset role;
  perform pg_temp.me(9);
  set local role authenticated; perform pg_temp.ok((select count(*) from storage.objects where bucket_id = 'moderation-hold') = 3, 'un admin sí');
  perform pg_temp.ok((select (t.bucket, t.path, t.light, t.handle, t.state, t.strikes) = ('moderation-hold', a, a || '.v1a400.webp', 'per1', 'held', 1) from admin_images('todo') t), 'la lista trae el archivo y su copia liviana'); reset role;

  -- Está bien: vuelve a su lugar, sin volver a la cola del moderador.
  perform admin_images_decide(array[a], 'ok');
  perform pg_temp.ok((select count(*) from net.calls where body->>'action' = 'files') = 1, 'pide que se mueva ya');
  perform pg_temp.edge();
  perform pg_temp.ok(pg_temp.at(a) = 'canvas-assets:3' and pg_temp.st(a) = 'ok/public' and not exists (select 1 from moderation_hidden()), 'devuelta: se ve otra vez');
  perform pg_temp.ok((select count(*) from moderation_take('clave', 20)) = 0, 'y no se revisa de nuevo');

  -- La devuelta no cuenta: el segundo desnudo es el primero.
  b := pg_temp.up(1, 'b.webp', 'nude');
  perform pg_temp.ok((select action from image_moderation where name = b) = 'delete' and not exists (select 1 from moderation_notices), 'una devuelta no cuenta para el aviso');
  perform pg_temp.edge();
  c := pg_temp.up(1, 'c.webp', 'nude'); perform pg_temp.edge();
  perform pg_temp.ok((select count(*) from moderation_notices) = 1, 'la siguiente lleva aviso');
  d := pg_temp.up(1, 'd.webp', 'nude'); perform pg_temp.edge();
  perform pg_temp.ok(exists (select 1 from banned_users where user_id = pg_temp.u(1)) and (select banned and state = 'held' from admin_images('bans') where id = d), 'la que banea se puede ver');
  perform pg_temp.ok((select (body->>'text') like '%/admin#imagenes%' from net.calls where body ? 'subject'), 'el mail lleva a la pantalla nueva');
  x := admin_images_decide(array[d], 'ok'); perform pg_temp.edge();
  perform pg_temp.ok(not exists (select 1 from banned_users) and jsonb_array_length(x->'unbanned') = 1 and pg_temp.at(d) = 'canvas-assets:3', 'devolverla saca el baneo');
  perform admin_images_decide(array[c], 'ok'); perform pg_temp.edge();
  perform pg_temp.ok(not exists (select 1 from moderation_notices), 'el aviso que no vio, no sale');

  -- Un baneo a mano no se saca solo.
  a := pg_temp.up(2, 'e.webp', 'extreme'); update banned_users set reason = 'spam' where user_id = pg_temp.u(2); perform pg_temp.edge();
  perform admin_images_decide(array[a], 'ok'); perform pg_temp.edge();
  perform pg_temp.ok(exists (select 1 from banned_users where user_id = pg_temp.u(2)), 'un baneo a mano queda');

  -- Dudosa: borrosa, borrar, deshacer.
  a := pg_temp.up(3, 'f.webp', 'doubt');
  perform pg_temp.ok(pg_temp.st(a) = 'blur/public' and pg_temp.edge() = 0, 'una duda queda en su lugar, borrosa');
  perform admin_images_decide(array[a], 'delete');
  perform admin_images_decide(array[a], 'review');
  perform pg_temp.ok(pg_temp.st(a) = 'blur/public' and (select action from image_moderation where name = a) = 'blur', 'deshacer enseguida la deja como estaba');
  perform admin_images_decide(array[a], 'delete'); perform pg_temp.edge();
  perform pg_temp.ok(pg_temp.at(a) = 'moderation-hold:3' and pg_temp.st(a) = 'deleted/hold', 'borrada: espera 30 días');
  perform admin_images_decide(array[a], 'review'); perform pg_temp.edge();
  perform pg_temp.ok(pg_temp.st(a) = 'held/hold', 'deshacer más tarde la vuelve a la lista');
  perform admin_images_decide(array[a], 'delete');
  perform pg_temp.ok(pg_temp.st(a) = 'deleted/hold', 'la que ya estaba escondida se borra sin mover nada');
  perform admin_images_decide(array[a], 'ok'); perform pg_temp.edge();
  perform pg_temp.ok(pg_temp.st(a) = 'ok/public', 'desde Borradas también se devuelve');
  perform admin_images_decide(array[a], 'ok');
  -- Una que pasó el filtro.
  b := pg_temp.up(3, 'g.webp', 'ok'); perform admin_images_decide(array[b], 'delete'); perform pg_temp.edge();
  perform pg_temp.ok(pg_temp.st(b) = 'deleted/hold', 'se puede borrar una que pasó el filtro');
  perform admin_images_decide(array[b], 'review'); perform pg_temp.edge();
  perform pg_temp.ok(pg_temp.st(b) = 'ok/public', 'y deshacerlo la devuelve');

  -- Limpieza.
  c := pg_temp.up(4, 'h.webp', 'nude'); d := pg_temp.up(5, 'i.webp', 'nude'); perform pg_temp.edge(); perform admin_images_decide(array[d], 'delete');
  update storage.objects set created_at = now() - interval '60 days', updated_at = now() - interval '60 days' where bucket_id = 'moderation-hold';
  perform pg_temp.ok(moderation_files('clave', true)->'purge' = '[]', 'sin decidir no se borra nunca; decidida hace poco, tampoco');
  update image_moderation set reviewed_at = now() - interval '31 days' where name = d;
  x := moderation_files('clave', true)->'purge';
  perform pg_temp.ok(jsonb_array_length(x) = 3 and x->>0 like d || '%', 'a los 30 días de decidida, se va con sus copias');
  delete from storage.objects where name in (select jsonb_array_elements_text(x));
  perform moderation_files_done('clave', array(select jsonb_array_elements_text(x)));
  perform pg_temp.ok(pg_temp.st(d) = 'deleted/gone' and (select bucket is null from admin_images('deleted') where id = d), 'queda la fila, sin archivo');
  perform pg_temp.ok((admin_images_decide(array[d], 'ok')->>'done')::int = 0, 'y ya no se puede devolver');
  delete from auth.users where id = pg_temp.u(4);
  x := moderation_files('clave', true)->'purge';
  perform pg_temp.ok(jsonb_array_length(x) = 3, 'si la cuenta ya no existe, no se guarda para siempre');
  delete from storage.objects where name in (select jsonb_array_elements_text(x)); perform moderation_files_done('clave', array(select jsonb_array_elements_text(x)));
  perform pg_temp.ok(pg_temp.st(c) = 'deleted/gone', 'y sale de la lista');

  -- Fotos de posts.
  insert into post_images (user_id, ext, status, verdict, checked_at) values (pg_temp.u(6), 'webp', 'no', 'doubt', now()) returning id into i;
  insert into storage.objects (bucket_id, name) values ('moderation-hold', 'post/' || i || '.webp'); perform post_image_kept(i);
  perform pg_temp.ok((admin_images_counts()->>'todo')::int = 2 and (select kind = 'post' and bucket = 'moderation-hold' from admin_images('todo') where id = 'pi:' || i), 'la foto rechazada de un post también se ve');
  perform admin_images_decide(array['pi:' || i], 'ok');
  perform pg_temp.ok((admin_images_counts()->>'todo')::int = 1 and (select count(*) from admin_images('deleted') where id = 'pi:' || i) = 1, 'vista: pasa a Borradas');
  perform pg_temp.ok((select count(*) from admin_images('user', pg_temp.u(3))) = 2, 'todo lo que subió una persona');
  perform pg_temp.ok((select count(*) from admin_images('passed')) > 3 and (select count(*) from admin_banned()) = 1, 'lo que pasó el filtro y las cuentas baneadas');
  update post_images set reviewed_at = now() - interval '31 days' where id = i; update storage.objects set created_at = now() - interval '60 days', updated_at = now() - interval '60 days' where name like 'post/%';
  x := moderation_files('clave', true)->'purge'; delete from storage.objects where name in (select jsonb_array_elements_text(x)); perform moderation_files_done('clave', array(select jsonb_array_elements_text(x)));
  perform pg_temp.ok((select file from post_images where id = i) = 'gone', 'y también se borra a los 30 días');
end $$;
do $$ begin
  perform pg_temp.ok(not has_function_privilege('authenticated', 'public.moderation_files(text, boolean)', 'execute') and not has_function_privilege('authenticated', 'public._image_objects(text, text)', 'execute')
    and not has_function_privilege('anon', 'public.admin_images(text, uuid, timestamptz, int)', 'execute'), 'las internas no se pueden llamar desde afuera');
end $$;
