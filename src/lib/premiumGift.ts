/**
 * Regalar Premium (Navidad, 2026-12-24): el mismo producto Premium de Creem (pago único, de por vida), para un @ o por link.
 * Lógica pura. INTERRUPTOR = GIFT_READY: necesita la migración 20261224150000_premium_gifts y el `creem-webhook` nuevo.
 * El precio y la fecha de la promo están en creemCore.ts (XMAS_USD, XMAS_END).
 */
import { CREEM_LIVE } from "./payProvider";
import { isXmas, premiumCentsOk } from "./creemCore";

export const GIFT_READY = true;
export const GIFT_MSG_MAX = 140;
export const GIFT_ON = CREEM_LIVE && GIFT_READY;
export const xmasOn = () => GIFT_ON && isXmas();

/** El anuncio: 1 vez por día y hasta 3 veces por navegador; quien ya regaló no lo ve más. */
export interface AdMem { n: number; at: number; done?: boolean }
export const AD_CAP = 3, AD_GAP = 20 * 3_600_000;
export const adDue = (m: AdMem | null, now: number) => !m || (!m.done && m.n < AD_CAP && now - m.at >= AD_GAP);

export const cleanGiftMsg = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, GIFT_MSG_MAX) : "");
export const cleanGiftHandle = (v: unknown) => (typeof v === "string" ? v.trim().replace(/^@/, "").toLowerCase().slice(0, 40) : "");
export const PREMIUM_GIFT_CODE = /^pm[0-9a-f]{20}$/;

/** ¿El producto Premium de Creem es pago único y cuesta lo que se muestra (o menos)? Si no, no se abre el pago. */
export function giftProductOk(p: unknown, now = Date.now()): boolean {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  return o.billing_type !== "recurring" && premiumCentsOk(o.price, now) && typeof o.currency === "string" && o.currency.toUpperCase() === "USD";
}

/** Body de POST /v1/checkouts de un regalo. */
export function giftCheckoutBody(i: { product: string; userId: string; email: string | null; to: string | null; message: string; origin: string; ref: string }): Record<string, unknown> {
  return {
    product_id: i.product, request_id: i.ref, units: 1, success_url: `${i.origin}/pro?gift=${i.ref}`,
    metadata: { user_id: i.userId, kind: "gift", env: "live", gift_ref: i.ref, ...(i.to ? { gift_to: i.to } : {}), ...(i.message ? { message: i.message } : {}) },
    ...(i.email ? { customer: { email: i.email } } : {}),
  };
}
