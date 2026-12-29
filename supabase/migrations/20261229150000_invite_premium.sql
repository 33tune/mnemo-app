-- Premios por invitar (2026-12-29): 20 invitados = Premium de por vida. SIN APLICAR.
-- Se da en el momento en que un admin aprueba el nivel (Admin › Invitados) y se va si se lo quita. No toca a quien ya tiene Premium por otro lado
-- (compra, regalo, a mano): solo se quita el que se dio por invitar (txn_id = 'invites'). Los marcos y la luz no pasan por la base.
create or replace function public.admin_invite_level(p_inviter uuid, p_level int) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_level = 0 then
    delete from public.invite_levels where user_id = p_inviter;
    update public.premium_members set revoked_at = now() where user_id = p_inviter and source = 'manual' and txn_id = 'invites' and revoked_at is null;
  else
    insert into public.invite_levels (user_id, level, by_admin) values (p_inviter, p_level, auth.uid())
      on conflict (user_id) do update set level = excluded.level, by_admin = excluded.by_admin, at = now();
    insert into public.premium_members as m (user_id, source, txn_id) values (p_inviter, 'manual', 'invites')
      on conflict (user_id) do update set source = 'manual', txn_id = 'invites', gifted_by = null, since = now(), revoked_at = null where m.revoked_at is not null;
  end if;
  perform public._badge_refresh(p_inviter);
end $$;
