-- 2026-12-22 · Note it pasa a ser gratis para todas las cuentas (pedido del usuario).
--
-- Antes: cuentas gratis = prueba de 3 días desde la primera vez que lo prendían (first_on); después _note_it_locked()
-- devolvía true y note_it_list / note_it_put / note_it_set_shown lo trababan.
-- Ahora _note_it_locked() siempre devuelve false. No se toca ninguna fila: las notitas guardadas siguen ahí, y quien
-- tenía el interruptor prendido cuando se le terminó la prueba vuelve a mostrar su pila (shown no se cambió nunca).
-- first_on queda como dato (sin uso).

create or replace function public._note_it_locked(p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select false
$$;

revoke all on function public._note_it_locked(uuid) from public, anon, authenticated;
