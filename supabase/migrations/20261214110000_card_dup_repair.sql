-- 2026-12-14 (pedido del usuario: «arregla esos errores»). Cards duplicadas.
-- Causa (arreglada en ea55d92): una lectura fallida de la sala se tomaba como sala vacía y el editor creaba una card
-- en blanco encima de la de verdad. Quedaron 37 salas con 2 cards (borrador y publicada).
-- Se saca UNA card por sala:
--   - 31 salas: la segunda, en blanco (sin foto, frase ni fondo).
--   - 6 salas con las dos editadas: queda la que la persona viene editando (último update_profile y más cambios):
--     @fexyd y @hokma4k la segunda; @o_punk_o, @pucaraa, @ulisin-go-beyond y @yumiii la primera.
-- También salen los add_profile / update_profile pendientes de esas cards (si no, al cargar la sala volvían).
-- Respaldo completo (filas enteras) en _card_dup_backup_20261214 y _card_dup_ops_backup_20261214.

create table if not exists public._card_dup_backup_20261214 as
  select c.*, now() as backed_up_at from public.canvases c where false;
create table if not exists public._card_dup_ops_backup_20261214 as
  select o.*, now() as backed_up_at from public.canvas_ops o where false;
alter table public._card_dup_backup_20261214 enable row level security;
alter table public._card_dup_ops_backup_20261214 enable row level security;
revoke all on public._card_dup_backup_20261214, public._card_dup_ops_backup_20261214 from anon, authenticated;

do $$
declare
  gone text[] := array[
    'dab421c7-a206-4763-8607-f0b30887c9f6','1f4dc008-3381-462f-ae12-1aab6826b814','34a84aee-1791-4da5-a657-f4407ed317a8',
    '0f6d4ed4-366a-4f1e-a6a8-98bcdac610d3','b6711ceb-9fac-4af2-b5f7-2e9317058e22','76d98b10-d50c-45c0-b6ac-9e07ff6daa4a',
    'c54b88ed-645b-412e-be0b-7e69c77c9ec9','1f9dc481-43ba-4110-8660-64d34ecb1095','33a7cf46-fdf4-4a1b-aeec-6bdfdadb05c1',
    'de374de0-901b-44e2-9045-dd7805260d0e','e6f1d309-c9d0-4e72-8e96-5cf1551d295c','5133953c-7c76-4173-b7a4-d997363f816c',
    'e9c7f715-bb7e-43ae-8de8-28f12095d329','a9f7b0ad-fbcf-4362-807b-87a2789b4f5d','f521ff65-1ad8-4272-90f2-ed60e2b5afb4',
    'ca08b2ee-a73a-4a66-aeb9-3959cf39071f','dee00a71-476b-4f9a-8d1a-21d02a2730ee','444b2277-0d9c-454c-9fb8-ea34e21a210c',
    'c3716fbb-5577-4306-8687-757158d20ccd','4468c805-f69f-473d-857b-8600a384b254','40a21971-5344-4390-aee2-ef895732bf76',
    '45fa429b-0441-4a3a-8572-78927f1bc9b5','e8ba37d2-25e3-45fc-b6d6-bb471837d29d','274e00b0-eadc-470f-871e-7881454d7b51',
    '06441db9-e67f-4e1a-b4ca-cb7f0d4bac31','72eb2e19-274d-4794-a111-0881f55bc1e2','25e68ac8-58ba-41b4-a004-ce3ac6db48df',
    '40698fe5-d985-4c90-8dd1-a3234e0f59b2','45f6595f-d035-4efe-8f53-07598c3eda88','0726e464-4dc4-42de-b9f9-32391bfebb66',
    '3f708454-129b-41b4-8254-103fcd16a800','4b6e7cef-7e0e-436d-ae13-b5889f45b528','5bd26cc3-5b3b-41fb-bcb7-0d5c5d513084',
    '25fb6851-2369-40c0-bb24-379f1735e0fb','ed3c7a5c-056b-4822-bdf8-f29cbbaef349','ba9ff2bf-1b2e-4513-8fa7-859a5996d469',
    '2e97ad9c-5b84-4371-a133-7ccd6876b472'];
  n int;
begin
  -- Only rooms that still hold 2 cards, one of them in the list (so this never touches anything else).
  create temp table t_rooms on commit drop as
    select c.id from public.canvases c
    where c.type = 'space' and jsonb_typeof(c.data->'profiles') = 'array' and jsonb_array_length(c.data->'profiles') = 2
      and exists (select 1 from jsonb_array_elements(c.data->'profiles') e where e->>'id' = any(gone));
  select count(*) into n from t_rooms;
  if n > 37 then raise exception 'unexpected rooms: %', n; end if;

  insert into public._card_dup_backup_20261214 select c.*, now() from public.canvases c where c.id in (select id from t_rooms);
  insert into public._card_dup_ops_backup_20261214
    select o.*, now() from public.canvas_ops o
    where o.canvas_type = 'space' and o.op->>'type' in ('add_profile', 'update_profile')
      and coalesce(o.op->'profile'->>'id', o.op->>'id', '') = any(gone);

  delete from public.canvas_ops o
    where o.canvas_type = 'space' and o.op->>'type' in ('add_profile', 'update_profile')
      and coalesce(o.op->'profile'->>'id', o.op->>'id', '') = any(gone);

  update public.canvases c set data = jsonb_set(
      case when jsonb_typeof(c.data->'published'->'profiles') = 'array'
        then jsonb_set(c.data, '{published,profiles}',
          coalesce((select jsonb_agg(e) from jsonb_array_elements(c.data->'published'->'profiles') e where not (e->>'id' = any(gone))), '[]'::jsonb))
        else c.data end,
      '{profiles}',
      coalesce((select jsonb_agg(e) from jsonb_array_elements(c.data->'profiles') e where not (e->>'id' = any(gone))), '[]'::jsonb))
    where c.id in (select id from t_rooms);
end $$;
