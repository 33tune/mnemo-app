-- Funciones internas cerradas (2026-12-25). Eran SECURITY DEFINER y cualquiera podía llamarlas por la API con la clave
-- pública (_creem_grant_premium daba Premium de por vida sin pagar). Solo las usan otras funciones SECURITY DEFINER de
-- postgres (creem_apply, post_wall_v2, set_post_designs, los guardias de Premium), que siguen pudiendo llamarlas.
revoke execute on function public._creem_grant_premium(uuid, text) from public, anon, authenticated;
revoke execute on function public._creem_sync_pro(uuid) from public, anon, authenticated;
revoke execute on function public._post_style_for(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public._room_limits(uuid) from public, anon, authenticated;
