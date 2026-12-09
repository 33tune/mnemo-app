# Configurar el pago único de Premium en Paddle

Hacerlo **dos veces**: primero en Sandbox (sandbox-vendors.paddle.com) y después en Live (vendors.paddle.com).
Cada lugar da su propio price ID.

## 1. Crear el producto y el precio
1. **Catalog → Products → New product**
   - Name: `myLand Premium`
   - Tax category: **Standard digital goods** (Pro usa SaaS; para un pago único de por vida, digital goods es la que
     corresponde. Si Paddle no la deja usar sin aprobación, usa la misma que Pro).
   - Description: `Insignia verificada y personalización de myLand, de por vida.`
   - Icon: la insignia Premium (opcional).
2. Dentro del producto → **New price**
   - Base price: **3.99 USD**
   - Type / Billing: **One-time** (no "Recurring": así no se renueva nunca)
   - Tax: **Exclusive of tax** (igual que Pro: Paddle suma los impuestos de cada país)
   - Internal description: `Premium lifetime`
   - Quantity: min 1, max 1
3. Copia el **price ID** (`pri_…`).

El regalo usa el **mismo precio**: la app manda `customData.kind = "gift"` y el webhook crea el link de regalo en vez de
darle Premium a quien paga. No hace falta un segundo precio.

## 2. Avisos al webhook
**Developer tools → Notifications → el destino que ya existe** (`…/functions/v1/paddle-webhook`) → Edit → sumar estos
eventos a los que ya tiene:
- `transaction.completed` (pago único listo → dar Premium o crear el regalo)
- `adjustment.created` y `adjustment.updated` (reembolsos y contracargos → quitar Premium)

No cambies el secreto: es el mismo `PADDLE_WEBHOOK_SECRET`.

## 3. Checkout
- **Checkout → Checkout settings**: el dominio de myLand ya está aprobado (lo usa Pro); no hay que tocar nada.
- Si Paddle pide revisar el producto nuevo antes de venderlo en Live, envíalo a revisión. Para un pago único, Paddle
  pide que la política de reembolsos lo mencione: hay que sumar a `/reembolsos` "Premium (pago único): 14 días de
  garantía". Eso lo hace la sesión que programa.

## 4. Probar en Sandbox
- Tarjeta de prueba: `4242 4242 4242 4242`, cualquier fecha futura, CVC `100`.
- En **Notifications → el destino → Logs** se ve si el webhook respondió 200.
- Reembolso de prueba: **Transactions → la transacción → Refund** → debe quitar el Premium.

## 5. Pasar los IDs
Pega los dos IDs en `docs/premium/PLAN.md` (sección Paddle) o dáselos a la sesión que programa:
- Sandbox Premium: `pri_…`
- Live Premium: `pri_…`
