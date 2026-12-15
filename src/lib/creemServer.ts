/**
 * Creem (MODO TEST) del lado del servidor (2026-12-15, rama creem-test). Solo lo importan las rutas /api/creem/*:
 * CREEM_API_KEY nunca va al navegador (no lleva NEXT_PUBLIC_).
 *
 * Vercel (Preview, rama creem-test):
 *   NEXT_PUBLIC_PAYMENTS=creem      prende la bandera
 *   CREEM_API_KEY                   creem_test_… (cualquier otra cosa = apagado: nunca se habla con Creem live)
 *   CREEM_TEST_PRODUCT_PREMIUM      prod_… (pago único, 4,99 USD)
 *   CREEM_TEST_PRODUCT_PRO          prod_… (mensual, 3,49 USD)
 *   CREEM_TEST_PRODUCT_BUNDLE       prod_… (2026-12-16: suscripción con prueba paga: 4,99 USD por 30 días, después 5,49/mes)
 *   CREEM_TEST_BUNDLE_DISCOUNT      código del descuento permanente de 2 USD (5,49 → 3,49). Sin él no se ofrece el bundle.
 */
import { CREEM_ON } from "./payProvider";
import type { CreemProducts } from "./creemCore";

export const CREEM_TEST_API = "https://test-api.creem.io";

export interface CreemConfig { key: string; products: CreemProducts }

/** La configuración, o null si Creem test no está prendido del todo (la ruta responde 404). */
export function creemConfig(): CreemConfig | null {
  const key = process.env.CREEM_API_KEY ?? "";
  const premium = process.env.CREEM_TEST_PRODUCT_PREMIUM ?? "";
  const pro = process.env.CREEM_TEST_PRODUCT_PRO ?? "";
  if (!CREEM_ON || !key.startsWith("creem_test_") || !premium || !pro) return null;
  const bundle = process.env.CREEM_TEST_PRODUCT_BUNDLE || null;
  const bundleDiscount = process.env.CREEM_TEST_BUNDLE_DISCOUNT || null;
  return { key, products: { premium, pro, bundle, bundleDiscount } };
}

/** POST a la API de test de Creem. */
export async function creemPost(cfg: CreemConfig, path: string, body: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const r = await fetch(`${CREEM_TEST_API}${path}`, {
    method: "POST",
    headers: { "x-api-key": cfg.key, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await r.json().catch(() => null) as Record<string, unknown> | null;
  return { ok: r.ok, status: r.status, data };
}
