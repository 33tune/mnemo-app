"use client";
/**
 * Memoria del motor de conversión en el navegador (localStorage, una por cuenta): qué momentos ya salieron y el checkout
 * que se abrió y todavía no volvió pagado. La lógica de qué toca está en ./core (pura, con tests).
 */
import { EMPTY_CONV, readConv, variantOf, BUY_ARMS, type BuyArm, type ConvMem } from "./core";
import { CREEM_ON } from "@/lib/payProvider";

const KEY = (uid: string) => `ml_conv:${uid}`;
/** El checkout pendiente se guarda también sin cuenta conocida (lo lee /pro al volver, que sí la conoce). */
const BACK_KEY = "ml_conv_back";

export function loadConv(uid: string): ConvMem {
  try { return readConv(localStorage.getItem(KEY(uid))); } catch { return { ...EMPTY_CONV, ren: {}, trial: [] }; }
}
export function saveConv(uid: string, m: ConvMem) {
  try { localStorage.setItem(KEY(uid), JSON.stringify(m)); } catch { /* modo privado */ }
}

/** Al abrir un checkout: queda pendiente (si vuelve sin pagar, ConversionHost pregunta qué pasó) y a dónde volver. */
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

/** E1 (2026-12-21): la mitad de las cuentas compra Premium directo desde el paywall; la otra mitad va a /pro (v4). */
export function buyArm(uid: string | null): BuyArm {
  if (!CREEM_ON || !uid) return "page";
  return variantOf(uid, "buy1", BUY_ARMS);
}
