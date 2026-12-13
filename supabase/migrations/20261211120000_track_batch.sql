-- 2026-12-11 (Supabase: ~225k "track" calls a day, each one a log line billed as Log Ingestion): the browser groups
-- the events of a few seconds and sends them in ONE call. Each event goes through public.track (same allowed names,
-- same checks), so nothing changes in events / activity_days. At most 20 events per call.
create or replace function public.track_batch(p_actor text, p_events jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare e jsonb;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'array' then return; end if;
  for e in select value from jsonb_array_elements(p_events) limit 20 loop
    if jsonb_typeof(e) <> 'object' then continue; end if;
    perform public.track(e->>'n', p_actor, e->>'p', case when jsonb_typeof(e->'x') = 'object' then e->'x' else null end);
  end loop;
end $$;
revoke all on function public.track_batch(text, jsonb) from public;
grant execute on function public.track_batch(text, jsonb) to anon, authenticated;
