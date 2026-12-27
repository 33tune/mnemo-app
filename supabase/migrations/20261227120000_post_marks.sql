-- Palabras marcadas en un post (2026-12-27): partes del texto más grandes, pintadas o resaltadas. Aplicada el 2026-12-27.
-- Viajan dentro del estilo del post (comments.style.m = [{ s, e, b, c, h }]): sin tablas, columnas ni consultas nuevas,
-- y unos 40 bytes por parte (hasta 12). Los posts de antes no cambian.
-- Para volver atrás: aplicar de nuevo _post_style_for de 20261226130000_free_post_colors.sql.

-- Solo lo que se puede dibujar. `p_free`: cuentas sin Premium, con los colores que son de todos.
create or replace function public._clean_post_marks(p jsonb, p_free boolean) returns jsonb
language plpgsql immutable set search_path to 'public' as $$
declare out jsonb := '[]'::jsonb; e jsonb; a int; z int; c text; h text; big boolean;
begin
  if p is null or jsonb_typeof(p) <> 'array' then return null; end if;
  for e in select value from jsonb_array_elements(p) limit 12 loop
    if jsonb_typeof(e) <> 'object' or coalesce(e->>'s', '') !~ '^\d{1,4}$' or coalesce(e->>'e', '') !~ '^\d{1,4}$' then continue; end if;
    a := (e->>'s')::int; z := (e->>'e')::int;
    if z <= a then continue; end if;
    c := lower(e->>'c'); h := lower(e->>'h'); big := coalesce(e->>'b', '') = '1';
    if c !~ '^#[0-9a-f]{6}$' or (p_free and c not in ('#ffffff', '#111114', '#f0d791', '#e8a06c', '#e59ab0', '#7a2340', '#a9cbe2', '#c5d3a0')) then c := null; end if;
    if h !~ '^#[0-9a-f]{6}$' or (p_free and h not in ('#1c1c1e', '#000000', '#f4f1ea', '#e8cf86', '#d68b52', '#9c2f2a', '#e8bfc8', '#b7a4d4', '#2c4478', '#b9cfdd', '#2b3f31', '#a8b68a')) then h := null; end if;
    if not big and c is null and h is null then continue; end if;
    out := out || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('s', a, 'e', z, 'b', case when big then 1 end, 'c', c, 'h', h)));
  end loop;
  return nullif(out, '[]'::jsonb);
end $$;
revoke execute on function public._clean_post_marks(jsonb, boolean) from public, anon, authenticated;

-- La misma de antes, más las palabras marcadas. set_post_style y set_post_designs siguen con clean_post_style: un
-- estilo guardado nunca lleva marcas (son de ese texto).
create or replace function public._post_style_for(p_uid uuid, p_style jsonb) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with f as (select exists (select 1 from auth.users u where u.id = p_uid and u.created_at >= public._premium_from()) and not public.premium_of(p_uid) as free)
  select nullif(coalesce(case when f.free
    then jsonb_strip_nulls(jsonb_build_object(
      'bg', case when lower(p_style->>'bg') in ('#1c1c1e', '#000000', '#f4f1ea', '#e8cf86', '#d68b52', '#9c2f2a', '#e8bfc8', '#b7a4d4', '#2c4478', '#b9cfdd', '#2b3f31', '#a8b68a') then lower(p_style->>'bg') end,
      'color', case when lower(p_style->>'color') in ('#ffffff', '#111114', '#f0d791', '#e8a06c', '#e59ab0', '#7a2340', '#a9cbe2', '#c5d3a0') then lower(p_style->>'color') end
    ))
    else public.clean_post_style(p_style) end, '{}'::jsonb)
    || jsonb_strip_nulls(jsonb_build_object('m', public._clean_post_marks(p_style->'m', f.free))), '{}'::jsonb)
  from f;
$$;
revoke execute on function public._post_style_for(uuid, jsonb) from public, anon, authenticated;
