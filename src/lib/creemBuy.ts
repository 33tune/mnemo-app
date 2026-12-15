"use client";
/**
 * Creem (MODO TEST) en el navegador (2026-12-15, rama creem-test). Pide el checkout a /api/creem/checkout y lleva a
 * la página de pago de Creem; al volver, /pro (?creem=…) espera a que el webhook lo escriba en la base.
 */
import { createClient } from "@/lib/supabase/client";
import { NO_STATUS, readStatus, type CreemPlan, type CreemStatus } from "./creemCore";
import { track } from "./track";

export async function creemStatus(): Promise<CreemStatus> {
  const { data, error } = await createClient().rpc("creem_test_status");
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
    track("checkout_open", { plan, from, provider: "creem" });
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
