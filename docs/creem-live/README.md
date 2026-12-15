# Creem en vivo (rama `creem-live`)

Apagado hasta que se prenda. Con `NEXT_PUBLIC_PAYMENTS` vacío (o cualquier otro valor) todo sigue con Paddle como hoy:
las rutas `/api/creem/*` responden 404 aunque haya claves cargadas.

## Interruptor (`NEXT_PUBLIC_PAYMENTS`, `src/lib/creemCore.ts` › `payMode`)
- vacío → Paddle.
- `creem_test` (o `creem`) → Creem de prueba (`creem_test_*`, lista de permitidos).
- `creem_live` → Creem real (`creem_*`, sin lista).

## Variables
- Vercel: `NEXT_PUBLIC_PAYMENTS=creem_live`, `CREEM_LIVE_API_KEY` (empieza con `creem_`, nunca `creem_test_`),
  `CREEM_PRODUCT_PREMIUM`, `CREEM_PRODUCT_PRO`, `CREEM_PRODUCT_BUNDLE`, `CREEM_BUNDLE_DISCOUNT`.
- Supabase (secretos de edge functions): `CREEM_WEBHOOK_SECRET`, `CREEM_PRODUCT_PREMIUM`, `CREEM_PRODUCT_PRO`,
  `CREEM_PRODUCT_BUNDLE`. Sin los 4, `creem-webhook` responde 500 "not configured" (apagado).
- Webhook en Creem (modo live): `https://xfefrruwyrhkiijrhxtp.supabase.co/functions/v1/creem-webhook`.

## Base (`20261216120000_creem_live.sql`, solo agrega)
- Tablas `creem_events/customers/orders/subscriptions/payments/refunds/trials`, separadas de `creem_test_*`.
- `creem_apply` acepta solo `mode = 'prod'` (valor del SDK oficial: `test` | `prod` | `sandbox`); el resto → `bad_mode`
  sin guardar nada. El webhook también filtra. Un pago de test nunca da acceso acá.
- `pro_members.source = 'creem'`, `premium_members.source = 'creem'`.
- Pro de Paddle vigente o puente abierto (`pro_bridge`) → el Pro de Creem no lo pisa (`pro_paddle` / `pro_bridge`) y
  `creem_status().paddle_pro` bloquea comprar Pro solo. Queda para `pro_migration`.
- `creem_lapse_tick` (cron `creem-lapse`, 10 min): copia de `premium_lapse_tick` para `source = 'creem'` → lo de más a
  `pro_locked` 3 días.
- Fundador y regalos: ocultos con Creem (siguen en Paddle).

## Tests
`bash supabase/tests/creem_live/run.sh` (Postgres local) y `npm test`.

## Textos (2026-12-16)
- Con `creem_live`: `/terminos`, `/privacidad` y `/reembolsos` dicen que las compras nuevas las vende Creem y que las de
  Paddle siguen con Paddle; cobro mensual después de los 30 días, cómo cancelar («Administrar» en /pro o el correo de
  Creem) y el posible correo recordatorio de pago sin terminar. Apagado: el texto de siempre (Paddle).
  Precios escritos a mano en esos textos (4,99 / 3,49): si cambian en Creem, cambiarlos ahí y en `CREEM_USD`.
- Regalos ocultos con Creem (botón en el paywall y en /pro, fila de la tabla, `openPaywall("gift")` abre Premium).
  `/regalo/[code]` sigue funcionando para los regalos ya pagados con Paddle.

## Antes de prender
- Migración aplicada en producción el 2026-12-16 (`creem_live`) y `creem-webhook` desplegado (sin secretos = apagado).
- `pro_migration` (pasar los Pro de Paddle/puente a Creem) sin hacer.

## Pago inicial verificado (2026-12-16, `20261216140000_creem_live_paid_check.sql`, aplicada)
- La primera compra real (@abutiyt) cobró 0: el bundle de live tenía la prueba en Free. Desde acá Premium (solo o bundle)
  se da únicamente si el pago inicial fue >= 4,99 USD antes de impuestos (`amount_paid - tax_amount`, en USD). Con 0,
  menos, otra moneda o sin dato: sin Premium y una fila en `creem_alerts` (`bundle_underpaid` / `premium_underpaid`).
  El Pro de la suscripción sigue igual. Revisar `creem_alerts` de vez en cuando.
- Antes de cada checkout del bundle, `/api/creem/checkout` lee el producto en Creem (`GET /v1/products/{id}`): tiene que
  ser recurrente, en USD, con `trial_period_days = 30` y `trial_price = 499`. Si no, "Comprar Premium" abre Premium solo
  (y lo deja en el log de Vercel: "creem bundle no verificado").
- `creem_ignored`: ids de compras borradas a mano; sus avisos tardíos o reintentos devuelven `ignored_reset` y no hacen
  nada. Ahí están la suscripción, orden y transacción de la compra de @abutiyt, que se borró de las tablas live para
  volver a probar.
