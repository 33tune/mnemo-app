"use client";
/**
 * Memoria del motor de conversión en el navegador (localStorage, una por cuenta): el checkout que se abrió y todavía no
 * terminó en compra, y cuándo salieron los avisos. La lógica de qué toca está en ./core (pura, con tests).
 */
import { emptyConv, readConv, variantOf, BUY_ARMS, type BuyArm, type ConvMem } from "./core";
import { CREEM_ON } from "@/lib/payProvider";

const KEY = (uid: string) => `ml_conv:${uid}`;
/** Desde dónde se abrió el último checkout (para volver ahí después de pagar). */
const BACK_KEY = "ml_conv_back";

export function loadConv(uid: string): ConvMem {
  try { return readConv(localStorage.getItem(KEY(uid))); } catch { return emptyConv(); }
}
export function saveConv(uid: string, m: ConvMem) {
  try { localStorage.setItem(KEY(uid), JSON.stringify(m)); } catch { /* modo privado */ }
}

/** Al abrir un checkout: queda pendiente (para poder retomarlo) y se recuerda a dónde volver. */
export function markCheckout(uid: string | null, plan: string, from: string) {
  try {
    sessionStorage.setItem(BACK_KEY, window.location.pathname.startsWith("/pro") ? "" : window.location.pathname + window.location.search);
  } catch { /* nada */ }
  if (!uid) return;
  const m = loadConv(uid);
  saveConv(uid, { ...m, pend: { at: Date.now(), plan, from: from.slice(0, 32) } });
}
/** Pagó: ya no hay nada pendiente. */
export function clearCheckout(uid: string | null) {
  if (!uid) return;
  const m = loadConv(uid);
  if (m.pend) saveConv(uid, { ...m, pend: null });
}
/** La ruta desde donde se abrió el último checkout (para el botón «Volver» de /pro después de pagar). */
export function checkoutBack(): string | null {
  try {
    const b = sessionStorage.getItem(BACK_KEY);
    return b && b.startsWith("/") && !b.startsWith("//") ? b : null;
  } catch { return null; }
}

/** E1 «buy1»: la variante de esta cuenta. Sin Creem o sin cuenta, siempre la referencia (/pro). */
export function buyArm(uid: string | null): BuyArm {
  if (!CREEM_ON || !uid) return "page";
  return variantOf(uid, "buy1", BUY_ARMS);
}
