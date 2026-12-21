---
name: myland-conversion
description: Motor de conversión y monetización de myLand (Free / Premium / Pro). Usar al tocar o proponer pricing, paywalls, /pro, checkout (Creem/Paddle), la prueba de 30 días de Pro, límites y candados, vencimiento o cancelación de Pro, textos de venta, eventos de pago (`track`) o experimentos A/B de monetización. Trae los hechos verificados, dónde vive cada cosa, las trampas conocidas, qué principios de economía conductual aplican acá (y cuáles no) y cómo medir con el tráfico real.
---

# myLand: motor de conversión

Antes de decidir nada, leer `docs/monetizacion/CONVERSION_STRATEGY.md` (estrategia vigente) y
`docs/monetizacion/IMPLEMENTATION_ROADMAP.md` (qué está aprobado y qué no). Este archivo es el resumen operativo.
Los números cambian: verificarlos en el código y en la base antes de citarlos.

## 1. Hechos (verificados 2026-12-21; revalidar)
- Cobra **Creem** (`NEXT_PUBLIC_PAYMENTS=creem_live`, `src/lib/payProvider.ts`). Paddle sigue para suscripciones viejas.
- **Premium** = 4,99 USD pago único (+ impuestos) y, una vez por cuenta, trae **30 días de Pro** que después se cobran
  **3,49 USD/mes** si no cancela (bundle: `src/lib/creemCore.ts` › `CREEM_USD`, `BUNDLE_TRIAL`). Sin Premium no se
  puede comprar Pro. Fundador (7,49) oculto con Creem. Garantía 14 días.
- Límites: `src/lib/premiumCore.ts` (cuentas desde `PREMIUM_FROM` = 2026-12-09 22:40 UTC sin Premium: 0 stickers,
  0 imágenes, sin efectos ni diseño de post; con Premium 3/3 + 2 diseños) y `src/lib/proCore.ts` › `LIMITS`
  (Pro 15 imágenes, 15 stickers, 450 caracteres, 3 canciones; Fundador 25/20/650). Cuentas viejas: 10/10 o 3/3.
- Premium = insignia verificada, efectos de card, stickers e imágenes, diseño de post, temas Pocket.
  Pro = más lugar, música (reproductor), mascotas (sala y posts), alcance en el Feed (`boost_unseen`), posts de 450
  con cajas y blinkies, Mis salas, Note it sin límite.
- Al vencer Pro: lo que pasa del límite va a `pro_locked` **3 días** y después se borra (`creem_lapse_tick`,
  `premium_lapse_tick`, cron `pro-locked-gc`).
- Paywalls v4: `src/components/sales/` (`SaleWindow`, `salesCopy.ts`, `KeptNotice`, `RecoveryNudge`), router
  `openPaywall(reason)` en `src/components/pro/Paywall.tsx`, memoria de cierres `src/lib/paywallMemory.ts`
  (auto: 72 h → 7 días → no más tras 3 cierres; contextual siempre), /pro = `src/components/pro/ProPricing.tsx`.
  Bloqueo duro de lo Premium en el editor: `premiumBlock` en `src/components/canvas/CanvasBoard.tsx` (decisión
  del usuario: tocar algo Premium abre el paywall y no se aplica).
- Vista previa sin publicar: `/dev/ventas` (`?page=pro&from=…&plan=…`).

## 2. Trampas conocidas
- `public.track()` acepta una **lista fija** de nombres: un evento nuevo que no esté ahí se descarta sin error.
  Al agregar un evento, sumar la migración y verificar en la base que se aplicó (`pg_proc.prosrc`).
  Ej.: `20261217120000_track_paywall_close.sql` quedó 4 días sin aplicar → `paywall_close` y `paywall_nudge` del
  17/12 al 21/12 02:24 UTC se perdieron (aplicada el 2026-12-21).
- `checkout_open` = se abrió la URL de Creem (no intención de pagar). La verdad del pago está en `creem_orders` /
  `creem_subscriptions` (y `paddle_subscriptions` para lo viejo), no en `checkout_done`.
- Personas = `coalesce(user_id::text, actor)`. /pro se mide por `events.path ~ '^/pro'`.
- Precio visible duplicado en textos: si cambia en Creem, cambiar `CREEM_USD` y buscar el número en `salesCopy.ts`,
  `ProPricing.tsx`, `src/lib/i18n/en.ts`.
- Nada en producción, precios, Creem/Paddle ni la base sin OK explícito del usuario (ver CLAUDE.md).

## 3. Principios: qué aplica en myLand
Etiquetar siempre la evidencia: **[Exp]** experimento revisado · **[Caso]** dato de empresa · **[Bench]** benchmark
de proveedor · **[Hip]** hipótesis propia. Bibliografía completa: `docs/monetizacion/investigacion.md`.

| Usar | Por qué acá |
|---|---|
| Identidad y estatus (Berger y Heath 2007 [Exp]; Lehdonvirta 2009) | Pagan los más sociales; se compra "cómo te ven", no funciones. |
| Propiedad psicológica / IKEA (Norton et al. 2012 [Exp]; Morewedge et al. 2021) | La card es suya: mostrar el beneficio **sobre su propia card** vale más que una lista. |
| Pérdida al vencer (dotación) | Solo para retener lo que ya construyó, nunca como amenaza falsa. Guardar, no borrar. |
| Paywall contextual > anuncio automático (datos propios [Caso]) | Intención alta = el que tocó el candado. |
| Gradiente de meta (Kivetz et al. 2006 [Exp]) | Checklist de activación de Pro en la prueba. |
| Transparencia de renovación (Miller, Sahni y Strulov-Shlain 2026 [Exp]) | Público joven; menos contracargos; ley. |
| Precio total visible antes de pagar (Baymard [Bench]) | "+ impuestos" tardío es causa nº 1 de abandono. |

| No usar (o solo midiendo) | Por qué |
|---|---|
| Señuelo / tercer plan (Frederick et al. 2014: réplica débil) | Agrega carga y no hay evidencia sólida. |
| Urgencia falsa, contadores, "solo hoy" | Patrón oscuro; riesgo legal (ECA Digital, DFA, FTC) y de confianza. |
| Más paywalls automáticos | Fatiga; el anuncio convierte ~0,2%. |
| Anclaje con números irrelevantes | Réplicas débiles (Maniadis et al. 2014). |

## 4. Reglas de diseño de un paywall myLand
1. Un plan por paywall contextual; la comparación completa solo en /pro.
2. Título = el resultado en su perfil ("Haz que tu card brille"), no el nombre del plan.
3. Precio, frecuencia y renovación juntos, arriba del botón. Si hay prueba: "hoy 4,99 · después 3,49/mes si no
   cancelas · cancelas en 2 toques".
4. Cerrar siempre visible; nunca bloquear la app social (feed, muro, likes) detrás de un pago.
5. Look ventas v4 (`src/styles/sales.css`: papel, tinta, sombra dura, resaltador, sellos, zorrito apoyado en una
   línea). Textos en **tú**, sin emojis, ES + entrada en `src/lib/i18n/en.ts`.
6. Todo paywall nuevo dispara `paywall_open {plan, from, v}` y `paywall_close {how, ms}`; todo botón de compra,
   `checkout_open {plan, from}`.

## 5. Experimentos con el tráfico real
- Tráfico (dic-2026): ~800–1.500 personas/día ven un paywall; ~25 abren checkout; ~2–3 compran.
- Con eso, **comprar** como métrica principal necesita ~25k personas por grupo para ver +50% relativo (meses).
  Usar `checkout_open` por persona expuesta como métrica principal (~2,5k por grupo para 3% → 4,5%: ~1 semana) y
  compras, reembolsos y retención D7 como guardas.
- Asignación por cuenta (hash de `user_id`), fija; registrar la variante en `props.v`/`props.x`.
- Definir antes: hipótesis, métrica, tamaño, duración mínima (7 días completos), regla de parada. No declarar
  ganador con z < 2 ni mirar todos los días para cortar antes.
- Cohortes chicas (p. ej. ~30 pruebas que vencen juntas) no se testean: se aplica la mejor práctica y se observa.

## 6. Consultas útiles (solo lectura)
```sql
-- embudo por persona en una ventana
select count(distinct coalesce(user_id::text,actor)) filter (where name='paywall_open') saw,
       count(distinct coalesce(user_id::text,actor)) filter (where name='checkout_open') checkout
from events where at >= now() - interval '7 days';
-- pruebas que vencen por semana
select date_trunc('week', period_end)::date wk, count(*) filter (where canceled_at is null) renew,
       count(*) filter (where canceled_at is not null) canceled
from creem_subscriptions where trial group by 1 order by 1;
```
