-- Lo que además toca 20261227180000_post_images.sql (sobre los stubs de creem_test, mentions y post_titles). Solo local.
create schema if not exists cron; create schema if not exists net; create schema if not exists vault;
create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
create table net.calls (body jsonb);
create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.calls values (body); select 1::bigint $$;
create table vault.decrypted_secrets (name text, decrypted_secret text);
insert into vault.decrypted_secrets values ('moderation_secret', 'clave');
create function public.moderation_check_secret(p text) returns void language plpgsql as $$ begin if p is distinct from 'clave' then raise exception 'forbidden'; end if; end $$;
