/**
 * Creem del lado del servidor. Solo lo importan las rutas /api/creem/*: las claves nunca van al navegador (no llevan
 * NEXT_PUBLIC_). El modo lo decide NEXT_PUBLIC_PAYMENTS (ver payProvider.ts); test y real usan variables distintas, así
 * una clave de un modo nunca sirve en el otro.
 *
 * TEST (Vercel Preview, rama creem-test; NEXT_PUBLIC_PAYMENTS=creem o creem_test):
 *   CREEM_API_KEY                   creem_test_…
 *   CREEM_TEST_PRODUCT_PREMIUM      prod_… (pago único, 4,99 USD)
 *   CREEM_TEST_PRODUCT_PRO          prod_… (mensual, 3,49 USD)
 *   CREEM_TEST_PRODUCT_BUNDLE       prod_… (suscripción con prueba paga: 4,99 USD por 30 días, después 5,49/mes)
 *   CREEM_TEST_BUNDLE_DISCOUNT      código del descuento permanente de 2 USD (5,49 → 3,49). Sin él no hay bundle.
 *
 * REAL (2026-12-16, rama creem-live; APAGADO hasta NEXT_PUBLIC_PAYMENTS=creem_live):
 *   CREEM_LIVE_API_KEY              clave live de Creem (una clave creem_test_… acá = apagado)
 *   CREEM_PRODUCT_PREMIUM           prod_… live (pago único)
 *   CREEM_PRODUCT_PRO               prod_… live (mensual)
 *   CREEM_PRODUCT_BUNDLE            prod_… live (bundle)
 *   CREEM_BUNDLE_DISCOUNT           código live del descuento permanente de 2 USD
 */
import { PAY_MODE, type PayMode } from "./payProvider";
import { FOUNDER_PRODUCT, type CreemProducts } from "./creemCore";

export const CREEM_TEST_API = "https://test-api.creem.io";
export const CREEM_LIVE_API = "https://api.creem.io";

export interface CreemConfig {
  env: "test" | "live";
  api: string;
  key: string;
  products: CreemProducts;
  /** Funciones de la base de cada modo (las de test y las reales están separadas). */
  rpc: { status: "creem_test_status" | "creem_status"; customer: "creem_test_my_customer" | "creem_my_customer" };
}

type Env = Record<string, string | undefined>;

/** La configuración de ese modo, o null si no está prendido del todo (las rutas responden 404). Pura: se prueba. */
export function creemConfigFor(mode: PayMode, env: Env): CreemConfig | null {
  if (mode === "creem_test") {
    const key = env.CREEM_API_KEY ?? "";
    const premium = env.CREEM_TEST_PRODUCT_PREMIUM ?? "";
    const pro = env.CREEM_TEST_PRODUCT_PRO ?? "";
    if (!key.startsWith("creem_test_") || !premium || !pro) return null;
    return {
      env: "test", api: CREEM_TEST_API, key,
      products: { premium, pro, bundle: env.CREEM_TEST_PRODUCT_BUNDLE || null, bundleDiscount: env.CREEM_TEST_BUNDLE_DISCOUNT || null },
      rpc: { status: "creem_test_status", customer: "creem_test_my_customer" },
    };
  }
  if (mode === "creem_live") {
    const key = env.CREEM_LIVE_API_KEY ?? "";
    const premium = env.CREEM_PRODUCT_PREMIUM ?? "";
    const pro = env.CREEM_PRODUCT_PRO ?? "";
    // Una clave de test nunca habla con la API real.
    if (!key.startsWith("creem_") || key.startsWith("creem_test_") || !premium || !pro) return null;
    return {
      env: "live", api: CREEM_LIVE_API, key,
      products: { premium, pro, bundle: env.CREEM_PRODUCT_BUNDLE || null, bundleDiscount: env.CREEM_BUNDLE_DISCOUNT || null, founder: FOUNDER_PRODUCT || null },
      rpc: { status: "creem_status", customer: "creem_my_customer" },
    };
  }
  return null;
}

export function creemConfig(): CreemConfig | null {
  return creemConfigFor(PAY_MODE, process.env);
}

/** POST a la API de Creem del modo configurado. */
export async function creemPost(cfg: CreemConfig, path: string, body: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const r = await fetch(`${cfg.api}${path}`, {
    method: "POST",
    headers: { "x-api-key": cfg.key, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await r.json().catch(() => null) as Record<string, unknown> | null;
  return { ok: r.ok, status: r.status, data };
}

/** GET a la API de Creem del modo configurado (p. ej. /v1/products/{id}). */
export async function creemGet(cfg: CreemConfig, path: string): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const r = await fetch(`${cfg.api}${path}`, { headers: { "x-api-key": cfg.key }, cache: "no-store" });
  const data = await r.json().catch(() => null) as Record<string, unknown> | null;
  return { ok: r.ok, status: r.status, data };
}
