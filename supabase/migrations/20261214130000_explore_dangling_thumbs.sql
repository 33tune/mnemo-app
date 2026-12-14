-- 2026-12-14 (pedido del usuario: «arregla esos errores»). 1.833 filas de explore_cards apuntaban a un
-- explore-thumb.jpg que ya no existía (lo borraba la limpieza de cada persona, arreglado en cleanupPlan.ts): ~17 mil
-- pedidos fallidos por día y huecos en Explorar. Quedan sin foto (explore_list ya saltea thumb null, igual que la
-- grilla escondía la celda rota); la foto vuelve sola la próxima vez que la persona guarda su sala (explore_index).
update public.explore_cards e set thumb = null
 where e.thumb is not null
   and not exists (select 1 from storage.objects o
                   where o.bucket_id = 'canvas-assets' and o.name = e.user_id::text || '/explore-thumb.jpg');
delete from public.explore_list_cache;
