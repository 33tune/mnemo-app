-- Pro v2 "Estudio" (2026-11-30): prefs hold the active look, presets and the blinkie library (bigger, still bounded);
-- each new post gets the active look stamped in (unless "sin diseño"). Old posts are never touched. (APLICADA)
create or replace function public.set_pro_prefs(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if public.pro_tier(me) is null then raise exception 'pro_required'; end if;
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 40000 or p::text ~ '[<>]' then raise exception 'bad_prefs'; end if;
  update public.pro_members set prefs = p where user_id = me;
end $$;
revoke all on function public.set_pro_prefs(jsonb) from public, anon;
grant execute on function public.set_pro_prefs(jsonb) to authenticated;

create or replace function public.comments_stamp_pro() returns trigger
language plpgsql security definer set search_path = public as $$
declare pf jsonb; look jsonb;
begin
  select m.prefs into pf from pro_members m
   where m.user_id = new.author_user_id and (m.until is null or m.until > now());
  if pf is null or coalesce((pf->>'plain')::boolean, false) then return new; end if;
  look := case when pf ? 'look' then pf->'look'
               else jsonb_strip_nulls(jsonb_build_object('box', pf->'box', 'card', pf->'card', 'pet', pf->'pet')) end;
  if look is not null and jsonb_typeof(look) = 'object' and look <> '{}'::jsonb and octet_length(look::text) <= 8000 then
    new.style := coalesce(new.style, '{}'::jsonb) || jsonb_build_object('pro', look);
  end if;
  return new;
end $$;
