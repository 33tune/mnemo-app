/**
 * Regalar Pro (Navidad, 2026-12-24): un mes de Pro, pago único en Creem, para un @ o por link. Lógica pura.
 * INTERRUPTOR = GIFT_PRO_PRODUCT (el prod_… de «Regalo Pro» en Creem LIVE; no es secreto). Vacío: no hay regalos ni anuncio
 * de Navidad y siguen los anuncios de siempre. Antes de llenarlo: migración 20261224150000_pro_gifts, el webhook
 * `creem-webhook` nuevo y su secreto CREEM_PRODUCT_GIFT.
 */
import { CREEM_LIVE } from "./payProvider";

export const GIFT_PRO_PRODUCT = "";
export const GIFT_USD = 3.49;
export const GIFT_DAYS = 30;
export const GIFT_MSG_MAX = 140;
export const GIFT_ON = CREEM_LIVE && !!GIFT_PRO_PRODUCT;

/** Navidad hasta Reyes (7 de enero, 06:00 UTC). Después vuelven solos los anuncios de siempre; regalar sigue en /pro. */
export const XMAS_END = Date.UTC(2027, 0, 7, 6);
export const isXmas = (now = Date.now()) => now < XMAS_END;
export const xmasOn = () => GIFT_ON && isXmas();

/** El anuncio: 1 vez por día y hasta 3 veces por navegador; quien ya regaló no lo ve más. */
export interface AdMem { n: number; at: number; done?: boolean }
export const AD_CAP = 3, AD_GAP = 20 * 3_600_000;
export const adDue = (m: AdMem | null, now: number) => !m || (!m.done && m.n < AD_CAP && now - m.at >= AD_GAP);

export const cleanGiftMsg = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, GIFT_MSG_MAX) : "");
export const cleanGiftHandle = (v: unknown) => (typeof v === "string" ? v.trim().replace(/^@/, "").toLowerCase().slice(0, 40) : "");
export const PRO_GIFT_CODE = /^pro[0-9a-f]{20}$/;

/** ¿El producto de Creem es el que se promete? (pago único de 3,49 USD). Si no, no se abre el pago. */
export function giftProductOk(p: unknown): boolean {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  return o.billing_type === "onetime" && o.price === Math.round(GIFT_USD * 100) && typeof o.currency === "string" && o.currency.toUpperCase() === "USD";
}

/** Body de POST /v1/checkouts de un regalo. */
export function giftCheckoutBody(i: { userId: string; email: string | null; to: string | null; message: string; origin: string; ref: string }): Record<string, unknown> {
  return {
    product_id: GIFT_PRO_PRODUCT, request_id: i.ref, units: 1, success_url: `${i.origin}/pro?gift=${i.ref}`,
    metadata: { user_id: i.userId, kind: "gift", env: "live", gift_ref: i.ref, ...(i.to ? { gift_to: i.to } : {}), ...(i.message ? { message: i.message } : {}) },
    ...(i.email ? { customer: { email: i.email } } : {}),
  };
}
