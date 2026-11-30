-- Pro (2026-11-30): un poco más de alcance en el descubrimiento del Feed, con tope (el resto del algoritmo igual):
-- peso ×1,5 y la "vuelta de prueba" llega a 30 vistas en vez de 20. Se aplica parcheando feed_discover_v6.
do $$
declare d text;
begin
  select pg_get_functiondef('public.feed_discover_v6(double precision, integer, uuid[])'::regprocedure) into d;
  if position('pro_tier' in d) > 0 then return; end if;
  d := replace(d, 'when sc.age_h < 48 and sc.imp < 20 then ''fresh'' end kind',
                  'when sc.age_h < 48 and sc.imp < case when public.pro_tier(sc.a) is not null then 30 else 20 end then ''fresh'' end kind');
  d := replace(d, '* power(0.6, least(sc.myn, 8)) w',
                  '* power(0.6, least(sc.myn, 8)) * case when public.pro_tier(sc.a) is not null then 1.5 else 1 end w');
  if position('pro_tier(sc.a) is not null then 1.5' in d) = 0 or position('then 30 else 20' in d) = 0 then raise exception 'patch failed'; end if;
  execute d;
end $$;
