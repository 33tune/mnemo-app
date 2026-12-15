/**
 * Creem (MODO TEST) del lado del servidor (2026-12-15, rama creem-test). Solo lo importan las rutas /api/creem/*:
 * CREEM_API_KEY nunca va al navegador (no lleva NEXT_PUBLIC_).
 *
 * Vercel (Preview, rama creem-test):
 *   NEXT_PUBLIC_PAYMENTS=creem      prende la bandera
 *   CREEM_API_KEY                   creem_test_… (cualquier otra cosa = apagado: nunca se habla con Creem live)
 *   CREEM_TEST_PRODUCT_PREMIUM      prod_… (pago único, 4,99 USD)
 *   CREEM_TEST_PRODUCT_PRO          prod_… (mensual, 3,49 USD)
 */
import { CREEM_ON } from "./payProvider";

export const CREEM_TEST_API = "https://test-api.creem.io";

export interface CreemConfig { key: string; products: { premium: string; pro: string } }

/** La configuración, o null si Creem test no está prendido del todo (la ruta responde 404). */
export function creemConfig(): CreemConfig | null {
  const key = process.env.CREEM_API_KEY ?? "";
  const premium = process.env.CREEM_TEST_PRODUCT_PREMIUM ?? "";
  const pro = process.env.CREEM_TEST_PRODUCT_PRO ?? "";
  if (!CREEM_ON || !key.startsWith("creem_test_") || !premium || !pro) return null;
  return { key, products: { premium, pro } };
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
