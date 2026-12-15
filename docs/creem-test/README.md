# Creem en modo test (rama `creem-test`)

Nada de esto corre en producción: la bandera `NEXT_PUBLIC_PAYMENTS=creem` solo está en el Preview de esta rama, y el
webhook solo acepta eventos de test de las cuentas de `creem_test_allowlist`.

## Piezas
- Checkout en el servidor: `src/app/api/creem/checkout/route.ts` (`premium`, `pro`, `pro_trial`), portal:
  `src/app/api/creem/portal/route.ts`. Lógica pura: `src/lib/creemCore.ts`. Clave: `src/lib/creemServer.ts`
  (solo `creem_test_…`, solo `https://test-api.creem.io`).
- Webhook: `supabase/functions/creem-webhook-test/` (firma `creem-signature`, modo `test`/`sandbox`/`local`).
- Base: `supabase/migrations/20261215140000_creem_test.sql` → `creem_test_apply()`.
- Pruebas: `npm test` (núcleo del webhook y del checkout) y `supabase/tests/creem_test/run.sh` (SQL, en un
  Postgres local vacío).
- Volver atrás: `docs/creem-test/rollback.sql`.

## Qué hace cada evento
| Evento | Efecto |
|---|---|
| `checkout.completed` (orden `onetime` pagada del producto Premium) | Premium (`premium_members.source = 'creem_test'`) |
| `subscription.trialing` | Pro hasta el fin de la prueba; anota la prueba (una por persona). Nunca se descarta por viejo |
| `subscription.paid` | Pro hasta el fin del período pagado (un cobro por transacción). Nunca se descarta por viejo; el estado no retrocede |
| `subscription.active` / `.update` / `.scheduled_cancel` | Solo sincronizan: no extienden |
| `subscription.past_due` / `.unpaid` / `.expired` | Gracia de 7 días desde lo pagado (`expired` viejo se ignora si ya se renovó) |
| `subscription.canceled` | Único terminal: Pro termina ya y nada la reabre (`after_cancel`) |
| `refund.created` total / `dispute.created` | Quita Premium (si era esa orden) o Pro (si era un cobro de Pro, aunque no traiga `subscription_id`: sale de la orden) |
| `refund.created` parcial | Nada |

Idempotencia: id del evento, orden, transacción y reembolso. Eventos viejos (fuera de orden): se ignoran.
Nunca toca una fila `manual`, un Fundador ni un Pro de Paddle vigente. Cancelar Pro no toca Premium.

## Bloqueantes antes de pasar a live
1. **Al vencer un Pro de Creem, lo que sobra tiene que pasar a `pro_locked` igual que con Paddle.** Hoy
   `premium_lapse_tick` solo mira `pro_members.source = 'paddle'`: con `creem_test` (o el `creem` de live) no se mueve
   nada a `pro_locked` y el editor recorta en vivo sin respaldo de 3 días.
2. Regalos de Premium con Creem (hoy, con la bandera, regalar da error).
3. Precio de Premium: 4,99 solo con la bandera; las páginas legales y la descripción de `/pro` siguen diciendo 3,99.
4. `pro_migration` (plan aparte, sin código todavía). Cuando se haga: `_creem_test_sync_pro` hoy no reemplaza un Pro
   de Paddle vigente (`pro_paddle`); con el puente (`pro_bridge`) esas filas siguen vigentes hasta el 31/1, así que
   el pase a Creem de esas cuentas quedaría bloqueado. Hay que dejar que Creem reemplace una fila de Paddle cuando la
   persona está en el puente (y cerrar su puente).
