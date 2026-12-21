"use client";
/**
 * Creem (test o real, según NEXT_PUBLIC_PAYMENTS) en el navegador. Pide el checkout a /api/creem/checkout y lleva a
 * la página de pago de Creem; al volver, /pro (?creem=…) espera a que el webhook lo escriba en la base.
 */
import { createClient } from "@/lib/supabase/client";
import { NO_STATUS, readStatus, type CreemPlan, type CreemStatus } from "./creemCore";
import { CREEM_LIVE } from "./payProvider";
import { track } from "./track";
import { buyArm, markCheckout } from "./conversion/store";
import { myUidNow } from "./pro";

export async function creemStatus(): Promise<CreemStatus> {
  const { data, error } = await createClient().rpc(CREEM_LIVE ? "creem_status" : "creem_test_status");
  return error ? NO_STATUS : readStatus(data);
}

/** Abre el checkout (redirige). Devuelve el motivo si no se pudo. */
export async function creemCheckout(plan: CreemPlan, from: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const r = await fetch("/api/creem/checkout", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan }), credentials: "same-origin",
    });
    const j = await r.json().catch(() => ({})) as { url?: string; error?: string };
    if (!r.ok || !j.url) return { ok: false, error: j.error ?? `http_${r.status}` };
    const uid = myUidNow() ?? (await createClient().auth.getSession().then(x => x.data.session?.user.id ?? null, () => null));
    // x = la variante del experimento de compra (E1) de esta cuenta: las compras se comparan por variante.
    track("checkout_open", { plan, from, provider: CREEM_LIVE ? "creem" : "creem_test", x: uid ? `buy1:${buyArm(uid)}` : undefined });
    // Motor de conversión: queda pendiente; si vuelve sin pagar, puede retomarlo con un toque (ConversionHost, /pro).
    markCheckout(uid, plan, from);
    window.location.href = j.url;
    return { ok: true };
  } catch {
    return { ok: false, error: "network" };
  }
}

export async function creemPortal(): Promise<boolean> {
  try {
    const r = await fetch("/api/creem/portal", { method: "POST", credentials: "same-origin" });
    const j = await r.json().catch(() => ({})) as { url?: string };
    if (!r.ok || !j.url) return false;
    window.location.href = j.url;
    return true;
  } catch {
    return false;
  }
}
