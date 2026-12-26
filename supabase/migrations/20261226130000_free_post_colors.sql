-- Colores para las cuentas gratis (2026-12-26, pedido del usuario): quien no es Premium elige el color de su caja y el de su texto
-- de una paleta cerrada (la misma de FREE_BGS / FREE_COLORS en src/lib/wall.ts). Letra, tamaño, animación y cualquier otro color
-- siguen siendo Premium. Premium, Pro y las cuentas de antes del corte: igual que hoy. Los posts ya publicados no se tocan.
create or replace function public._post_style_for(p_uid uuid, p_style jsonb) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when exists (select 1 from auth.users u where u.id = p_uid and u.created_at >= public._premium_from())
              and not public.premium_of(p_uid)
    then nullif(jsonb_strip_nulls(jsonb_build_object(
      'bg', case when lower(p_style->>'bg') in ('#1c1c1e', '#000000', '#f4f1ea', '#ffd60a', '#ff9f0a', '#ff3b30', '#ffb3d1', '#af52de', '#3d5afe', '#0a2a3a', '#13300f', '#c6ff3a') then lower(p_style->>'bg') end,
      'color', case when lower(p_style->>'color') in ('#ffffff', '#111114', '#ffd60a', '#ff9f0a', '#ff4f94', '#a81f63', '#5ac8fa', '#c6ff3a') then lower(p_style->>'color') end
    )), '{}'::jsonb)
    else public.clean_post_style(p_style) end
$$;
revoke execute on function public._post_style_for(uuid, jsonb) from public, anon, authenticated;
