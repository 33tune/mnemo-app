# Roadmap del motor de conversión (actualizado el 2026-12-21, con las decisiones del usuario)

Objetivo: más compras reales e ingresos. Gratis → Premium (pago único) y Premium → Pro (mensual), trabajando el deseo
de personalizar la card, el valor percibido, la fricción del pago y el momento de cada oferta. Sin urgencia falsa,
encuestas, recordatorios ni pantallas que existan para sumar actividad.

## Decisiones definitivas (2026-12-21)
- **/pro es la referencia.** La compra directa desde el paywall queda solo como experimento (E1) y se decide por
  compras e ingresos, no por aperturas de checkout.
- **Sin vista previa falsa en el paywall.** El editor ya muestra el efecto real sobre la card propia al pasar el
  mouse («probar antes de elegir», `src/lib/cardPreview.ts`); una copia con un brillo genérico no agregaba nada.
- **Sin ofertas después de un like o favorito.** Los momentos sociales no se interrumpen con ventas.
- **Sin checklist de la prueba de Pro ni avisos del primer cobro** (ni en la app, ni por mail, ni notificaciones).
  Queda la información contractual: precio, renovación automática y cómo cancelar, en el paywall, en /pro y en la
  confirmación de la compra.
- **Recuperación = resolver el pago, no preguntar.** Sin encuestas ni modales.

## Hecho (rama `claude/trusting-pasteur-69nebx`, sin mergear)
| Pieza | Dónde | Qué hace |
|---|---|---|
| Lógica pura + tests | `src/lib/conversion/core.ts` | Variantes A/B, prueba de Pro (Creem/Paddle), cobro fallido, pago pendiente, errores del checkout |
| E1 compra directa | `SaleWindow.tsx`, `store.ts › buyArm` | 50/50 por cuenta: «page» (/pro, referencia) vs «direct» (abre el checkout de Premium). Debajo del botón: qué se cobra hoy, que Pro se renueva solo a 3,49/mes y que se cancela desde Planes |
| Anuncio automático para no-Premium | `CanvasBoard.tsx` | Sin Premium no se puede comprar Pro solo: el anuncio a cuentas viejas sin Premium es el paywall Premium «ad» |
| Retomar un pago pendiente | `ConversionHost.tsx` (editor), `ProPricing.tsx` (/pro) | Quien abrió el checkout y no pagó (48 h): una vez, un aviso chico en la esquina con «Retomar» (abre el mismo checkout); en /pro, un cartel con «Retomar el pago» y la ayuda para tarjetas (cobro en dólares, compras internacionales) |
| Cobro de Pro fallido | `ConversionHost.tsx` | `past_due` / `unpaid`: aviso chico «No pudimos cobrar tu Pro · Arreglar» → /pro › Administrar. Cada 3 días como mucho |
| Errores del checkout explicados | `core.ts › checkoutError` | Ya es Premium (relee el plan), sesión cerrada (lleva a entrar), red, etc., en vez de «no se pudo» |
| /pro dice la verdad de la prueba | `ProPricing.tsx` | La prueba de Creem se ve como prueba (antes decía «Se renueva»), con «si la cancelas durante la prueba, Pro termina en ese momento y no se cobra nada»; «Administrar» va directo al portal |
| Confirmación del bundle | `ProPricing.tsx` | «¡Ya eres Premium!» + hasta cuándo está incluido Pro y a cuánto se renueva; «Volver» lleva a donde se abrió el checkout |
| Medición | `creemBuy.ts`, `ProPricing.tsx` | `checkout_open` y `checkout_done` llevan `x` (variante de E1); `checkout_done` lleva el motivo real del checkout |

No hace falta ninguna migración: todo se mide con eventos que ya existen (`paywall_open`, `paywall_close`,
`paywall_nudge` con `from: checkout | past_due`, `checkout_open`, `checkout_done`).

## E1 · cómo se lee
- **Principal**: compras (`checkout_done`) por persona expuesta a un paywall Premium, por variante (`x`).
- **Ingresos**: cobrado por variante (cruzar `checkout_done.user_id` con `creem_orders`).
- **Guardas**: reembolsos y contracargos por variante; `checkout_open` solo como diagnóstico.
- **Tamaño**: con ~0,4% de compra por persona expuesta, ver una mejora del 50% pide ~20 mil personas por grupo:
  1,5–2 meses con el tráfico de diciembre. Sin diferencia clara, queda /pro (la referencia, más simple).

## Pendiente (propuestas, cada una con OK del usuario)
| Propuesta | Por qué | OK |
|---|---|---|
| Guardar lo de Pro 90 días al vencer (hoy 3) | Volver a Pro recupera la sala tal cual; hoy se pierde a los 3 días | Base |
| Medios de pago locales / otra pasarela | Si los «Retomar» y los cobros fallidos muestran muchas tarjetas rechazadas | Pagos |
| Plan anual de Pro para quien ya pagó ≥1 mes | Más ingreso por persona sin bajar el precio | Pagos |

## Definiciones
- **MRR** = suscripciones pagas activas (no en prueba) × precio neto (3,49 Pro; Paddle según `price_id`).
- **Prueba → pago** = pruebas cuyo `period_end` pasó y que tuvieron un cobro posterior / pruebas vencidas.
- **Churn mensual** = suscripciones pagas que terminaron en el mes / activas al inicio del mes.
- Compras, renovaciones, cancelaciones y reembolsos: de `creem_orders`, `creem_subscriptions`, `paddle_subscriptions`
  (fuente de verdad), no de eventos.
