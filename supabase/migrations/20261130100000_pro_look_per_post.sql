-- Pro (2026-11-30): a post keeps the Pro look its author had WHEN it was published (box, whole-post box, pet).
-- Later changes in the Pro menu never touch older posts. (APLICADA)
create or replace function public.comments_stamp_pro() returns trigger
language plpgsql security definer set search_path = public as $$
declare pf jsonb; look jsonb;
begin
  select m.prefs into pf from pro_members m
   where m.user_id = new.author_user_id and (m.until is null or m.until > now());
  if pf is not null then
    look := jsonb_strip_nulls(jsonb_build_object('box', pf->'box', 'card', pf->'card', 'pet', pf->'pet'));
    if look <> '{}'::jsonb then
      new.style := coalesce(new.style, '{}'::jsonb) || jsonb_build_object('pro', look);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists comments_stamp_pro on public.comments;
create trigger comments_stamp_pro before insert on public.comments
  for each row execute function public.comments_stamp_pro();
