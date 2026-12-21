# Roadmap de implementación (2026-12-21, nada empezado: espera aprobación)

Orden por impacto/esfuerzo y por la fecha que no se mueve: **la semana del 11/01 vencen 30 pruebas de Pro**, así que
lo que las protege tiene que estar en vivo el **4/01** (aviso D-7). Cada fase dice qué necesita OK especial.

## Fase 0 · Medir (esta semana · 1 día)
| Tarea | Toca | OK especial |
|---|---|---|
| ~~Aplicar `20261217120000_track_paywall_close.sql`~~ **Hecho el 2026-12-21 02:24 UTC** (con OK): `paywall_close` y `paywall_nudge` se guardan desde entonces; los anteriores se perdieron | Base (función `track`) | Hecho |
| Migración con nombres nuevos en `track`: `pro_use`, `renewal_notice`, `cancel_flow`, `checkout_feedback`, `trial_step` | Base | **Sí** |
| `/admin › Pagos`: MRR, pruebas por semana de vencimiento, prueba → pago, churn, ingresos por persona activa (SQL de solo lectura sobre `creem_*` y `paddle_subscriptions`) | Base (función nueva) + admin | **Sí** (función) |
| Asignación de variantes por cuenta (`hash(user_id) % 100`) en el cliente, guardada en `props.x` | Código | No |
| Actualizar CLAUDE.md (pagos = Creem, 4,99 bundle) | Docs | No |

## Fase 1 · Proteger la prueba (antes del 4/01 · 3–4 días)
| Tarea | Detalle | OK especial |
|---|---|---|
| RPC `my_trial()` | Fecha de fin de prueba y estado (Creem y Paddle), para el cliente | **Sí** (base) |
| "Tu mes Pro" | Checklist de 4 (música, mascota, post con caja, guardar sala) para quien está en prueba, en Widgets/Estudio y como tarjeta tras pagar. Evento `trial_step` | No |
| Aviso de renovación D-7 y D-3 | Tarjeta in-app con fecha, precio, lo que usó, [Seguir] [Cancelar → portal]. Evento `renewal_notice`. **Llega a las 30 pruebas actuales** | No |
| Pantalla de cancelación | 1 paso antes del portal: qué conserva, qué queda guardado. Evento `cancel_flow` | No |
| Guardar lo de Pro 90 días | `pro_locked.until` = 90 días en `creem_lapse_tick` y `premium_lapse_tick`; texto de `KeptNotice` | **Sí** (base) |
| Revisar mails de Creem y Paddle | Si mandan aviso de renovación de prueba y en qué idioma (lo hace el usuario en sus paneles) | — |

**Métricas de la fase**: % de pruebas con ≥2 pasos del checklist; prueba → pago de la cohorte del 11/01 (sin grupo de
control: es la línea de base); contracargos y reembolsos (meta: 0); cancelaciones antes del cobro.

## Fase 2 · Convertir mejor (enero · experimentos)
| # | Experimento | Grupos | Métrica principal | Guardas | Tamaño / duración |
|---|---|---|---|---|---|
| E1 | **Compra directa en el paywall Premium** ("Obtener Premium · 4,99" + "Ver planes") vs. v4 (solo "Ver planes" → /pro) | 50/50 por cuenta | `checkout_open` por persona expuesta | compras por expuesto, reembolsos | ~2.500 por grupo (3% → 4,5%): ~7 días |
| E2 | **Paywall con su card** (vista previa del efecto/sticker) vs. paywall actual, en `cardFx`/`stickers`/`images` | 50/50 | `checkout_open` por persona expuesta en esos orígenes | compras, tiempo en paywall | ~750 por grupo para ver 3% → 6%: ~8–10 días |
| E3 | **Sin anuncio `general` para no-Premium** + tarjeta de logro (primer like/favorito) | 80 nuevo / 20 actual | compras por persona activa | retención D7, cierres | 14 días; decidir por compras totales y D7 |

Reglas: una sola prueba por superficie a la vez (E1 y E2 pueden convivir si E2 hereda el botón ganador o se cruza
en 2×2); 7 días completos mínimo; ganador solo con z ≥ 2 en la principal y sin daño en las guardas; si no hay
diferencia, queda la versión más simple.

Además, sin A/B (bajo riesgo): total aproximado con impuestos y aviso de tarjeta en /pro y paywalls; encuesta de 1
toque al volver de un checkout sin pagar (`checkout_feedback`).

## Fase 3 · Oferta (febrero · necesita Creem y decisión del usuario)
- A/B prueba de 30 días **sin renovación automática** vs. actual (cuentas nuevas; métrica: Pro pago a 90 días).
- Plan anual de Pro solo para quien pagó ≥1 mes.
- Medios de pago locales, si `checkout_feedback` muestra rechazos de tarjeta como motivo principal.
- Recibo de valor mensual de Pro (vistas extra, visitas con música), con umbral mínimo.
- Vitrina de Pro con perfiles reales (con permiso) y botón PRO visible en celular (pendiente del rediseño).

## Eventos (lo mínimo)
| Evento | Props | Estado |
|---|---|---|
| `paywall_open` | plan, from, v, x | existe |
| `paywall_close` | plan, from, how, ms, v, x | existe (desde 2026-12-21) |
| `paywall_nudge` | from, action | existe (desde 2026-12-21) |
| `checkout_open` / `checkout_done` | plan, from, x | existe |
| `checkout_feedback` | reason: card, price, later, other | nuevo |
| `trial_step` | step, day | nuevo |
| `pro_use` | feature (music, pets, box, blinkies, rooms, notes), 1 por día y función | nuevo |
| `renewal_notice` | d (7, 3), action (show, keep, cancel) | nuevo |
| `cancel_flow` | action (open, confirm, keep) | nuevo |
Compras, renovaciones, cancelaciones y reembolsos: de `creem_orders`, `creem_subscriptions`, `paddle_subscriptions`
(fuente de verdad), no de eventos.

## Definiciones
- **MRR** = suscripciones pagas activas (no en prueba) × precio neto (3,49 Pro; Paddle según `price_id`).
- **Prueba → pago** = pruebas cuyo `period_end` pasó y que tuvieron un cobro posterior / pruebas vencidas.
- **Churn mensual** = suscripciones pagas que terminaron en el mes / activas al inicio del mes.
- **Ingresos por persona activa** = cobrado neto en 7 días / personas con algún evento en 7 días.

## Dependencias
Fase 0 → todo lo demás (sin `paywall_close` y variantes no se puede leer un experimento). Fase 1 depende de
`my_trial()`. E2 depende de poder renderizar la card dentro del paywall (`ProfileCard` con `effects` parchados, sin
guardar). Fase 3 depende de Creem (producto sin renovación, plan anual) y de tu decisión.
