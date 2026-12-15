-- Puente Pro de Paddle (2026-12-15, con OK del usuario). Que nadie pierda el Pro si Paddle cancela durante el paso a Creem.
--   · Los 9 Pro pagos (suscripción active): Pro hasta el 2027-01-31 23:59 UTC (o más, si ya pagaron más).
--   · Las 18 pruebas (trialing) y los 2 Fundador: hasta su propia fecha "Pro hasta" de hoy. Tier y número de Fundador
--     no se tocan.
--   · Si paddle_apply después baja el `until` (cancelación, vencimiento), el trigger lo deja en la fecha del puente.
--     Si Paddle da más (renovación), gana la fecha de Paddle.
--   · Un reembolso total o contracargo aprobado de una suscripción de esa persona cierra su puente y recalcula el Pro
--     con lo que diga Paddle (pro_bridge_close).
-- Solo agrega: tabla pro_bridge, copia _pro_members_backup_20261215, dos triggers y dos funciones; cambia solo
-- pro_members.until de los 9 pagos. Si las cantidades no son 9 / 18 / 2, no aplica nada. Vuelta atrás:
-- docs/pro-bridge/rollback.sql.
begin;

create table if not exists public.pro_bridge (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null check (kind in ('paid', 'trial', 'founder')),
  until timestamptz not null,
  closed_at timestamptz,
  closed_reason text,
  created_at timestamptz not null default now()
);
alter table public.pro_bridge enable row level security;   -- sin policies: solo service_role

-- Copia previa de las filas que toca el puente (las 29 de Paddle vigentes).
create table if not exists public._pro_members_backup_20261215 as
  select m.*, now() as backed_up_at from public.pro_members m where false;
alter table public._pro_members_backup_20261215 enable row level security;

do $$
declare n_paid int; n_trial int; n_founder int;
begin
  if exists (select 1 from public.pro_bridge) then raise exception 'pro_bridge ya tiene filas'; end if;

  create temp table _bridge_pick on commit drop as
  with s as (
    select distinct on (ps.user_id) ps.user_id, ps.status
    from public.paddle_subscriptions ps
    order by ps.user_id, (ps.status in ('active', 'trialing', 'past_due')) desc, ps.updated_at desc nulls last
  )
  select m.user_id, m.until as old_until,
    case when m.tier = 'founder' then 'founder' when s.status = 'trialing' then 'trial' when s.status = 'active' then 'paid' end as kind
  from public.pro_members m join s on s.user_id = m.user_id
  where m.source = 'paddle' and m.until > now();

  select count(*) filter (where kind = 'paid'), count(*) filter (where kind = 'trial'), count(*) filter (where kind = 'founder')
    into n_paid, n_trial, n_founder from _bridge_pick;
  if n_paid <> 9 or n_trial <> 18 or n_founder <> 2 or exists (select 1 from _bridge_pick where kind is null) then
    raise exception 'cantidades distintas: pagos %, pruebas %, fundador %, sin tipo %', n_paid, n_trial, n_founder,
      (select count(*) from _bridge_pick where kind is null);
  end if;

  insert into public._pro_members_backup_20261215
    select m.*, now() from public.pro_members m where m.user_id in (select user_id from _bridge_pick);

  insert into public.pro_bridge (user_id, kind, until)
    select user_id, kind,
      case when kind = 'paid' then greatest(old_until, timestamptz '2027-01-31 23:59:00+00') else old_until end
    from _bridge_pick;
end $$;

-- Mientras el puente está abierto, una fila de Paddle no baja de la fecha del puente; al Fundador no le cambian
-- tier ni número.
create or replace function public._pro_bridge_hold() returns trigger
language plpgsql security definer set search_path = public as $$
declare b public.pro_bridge;
begin
  if new.source is distinct from 'paddle' then return new; end if;
  select * into b from public.pro_bridge where user_id = new.user_id and closed_at is null;
  if b.user_id is null then return new; end if;
  new.until := greatest(coalesce(new.until, b.until), b.until);
  if b.kind = 'founder' and tg_op = 'UPDATE' then
    new.tier := old.tier;
    new.serial := old.serial;
  end if;
  return new;
end $$;
drop trigger if exists pro_members_bridge_hold on public.pro_members;
create trigger pro_members_bridge_hold before insert or update on public.pro_members
  for each row execute function public._pro_bridge_hold();

-- Cierra el puente de una persona y deja el Pro como lo calcula Paddle (misma regla que paddle_apply).
create or replace function public.pro_bridge_close(p_uid uuid, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
declare best timestamptz;
begin
  update public.pro_bridge set closed_at = now(), closed_reason = p_reason where user_id = p_uid and closed_at is null;
  if not found then return 'no_bridge'; end if;
  select public.paddle_access_until(x.status, x.period_end) into best
  from public.paddle_subscriptions x where x.user_id = p_uid
  order by (public.paddle_access_until(x.status, x.period_end) > now()) desc, (x.tier = 'founder') desc,
    public.paddle_access_until(x.status, x.period_end) desc
  limit 1;
  update public.pro_members set until = coalesce(best, now()) where user_id = p_uid and source = 'paddle';
  return 'closed';
end $$;
revoke all on function public.pro_bridge_close(uuid, text) from public, anon, authenticated;
revoke all on function public._pro_bridge_hold() from public, anon, authenticated;

-- Reembolso total o contracargo aprobado (premium_apply guarda el evento en paddle_events) de una suscripción de la
-- persona → cierra su puente. Nunca hace fallar al webhook.
create or replace function public._pro_bridge_on_refund() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb := new.payload->'data'; v_uid uuid;
begin
  if new.type not like 'adjustment.%' or d->>'status' <> 'approved'
     or not (d->>'action' = 'chargeback' or (d->>'action' = 'refund' and d->>'type' = 'full')) then
    return new;
  end if;
  begin
    select ps.user_id into v_uid from public.paddle_subscriptions ps where ps.id = d->>'subscription_id';
    if v_uid is null and d->>'transaction_id' is not null then
      select e.user_id into v_uid from public.paddle_events e
      where e.type = 'transaction.completed' and e.payload->'data'->>'id' = d->>'transaction_id' limit 1;
      if v_uid is null then
        select ps.user_id into v_uid from public.paddle_events e
        join public.paddle_subscriptions ps on ps.id = e.payload->'data'->>'subscription_id'
        where e.type = 'transaction.completed' and e.payload->'data'->>'id' = d->>'transaction_id' limit 1;
      end if;
    end if;
    if v_uid is not null then perform public.pro_bridge_close(v_uid, 'refund ' || new.id); end if;
  exception when others then
    raise warning 'pro_bridge refund %: %', new.id, sqlerrm;
  end;
  return new;
end $$;
revoke all on function public._pro_bridge_on_refund() from public, anon, authenticated;
drop trigger if exists paddle_events_bridge_refund on public.paddle_events;
create trigger paddle_events_bridge_refund after insert on public.paddle_events
  for each row execute function public._pro_bridge_on_refund();

-- Los 9 pagos pasan a la fecha del puente ya (las pruebas y Fundador ya están en la suya).
update public.pro_members m set until = b.until
from public.pro_bridge b where b.user_id = m.user_id and b.kind = 'paid' and m.until < b.until;

commit;
