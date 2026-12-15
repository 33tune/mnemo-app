-- Vuelta atrás del puente Pro (20261215150000_pro_bridge.sql). Pegar entero en el SQL Editor.
-- Quita los triggers y funciones del puente. A los 9 pagos les devuelve el `until` de antes SOLO si sigue en la fecha
-- del puente (si Paddle ya lo movió, se deja lo de Paddle). Recalcula con Paddle a quien Paddle bajó y el puente
-- sostenía. Deja pro_bridge y la copia como registro (borrarlas aparte, con OK).
begin;

drop trigger if exists pro_members_bridge_hold on public.pro_members;
drop trigger if exists paddle_events_bridge_refund on public.paddle_events;

-- Pagos todavía en la fecha del puente → su until de antes.
update public.pro_members m set until = k.until
from public._pro_members_backup_20261215 k, public.pro_bridge b
where k.user_id = m.user_id and b.user_id = m.user_id and b.kind = 'paid' and b.closed_at is null
  and m.source = 'paddle' and m.until = b.until;

-- Los que el puente sostenía (Paddle ya los había bajado): lo que diga Paddle hoy.
update public.pro_members m set until = coalesce((
  select public.paddle_access_until(x.status, x.period_end) from public.paddle_subscriptions x where x.user_id = m.user_id
  order by (public.paddle_access_until(x.status, x.period_end) > now()) desc, (x.tier = 'founder') desc,
    public.paddle_access_until(x.status, x.period_end) desc limit 1), now())
from public.pro_bridge b
where b.user_id = m.user_id and b.closed_at is null and m.source = 'paddle'
  and exists (select 1 from public.paddle_subscriptions x where x.user_id = m.user_id and x.status not in ('active', 'trialing', 'past_due'));

update public.pro_bridge set closed_at = now(), closed_reason = 'rollback' where closed_at is null;

drop function if exists public._pro_bridge_on_refund();
drop function if exists public._pro_bridge_hold();
drop function if exists public.pro_bridge_close(uuid, text);

commit;
