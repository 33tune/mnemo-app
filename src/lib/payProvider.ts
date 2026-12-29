/**
 * Qué cobra los pagos en esta versión. El interruptor es NEXT_PUBLIC_PAYMENTS (Vercel):
 *   (sin valor u otro)     Paddle, como hoy.
 *   creem / creem_test     Creem en MODO TEST (solo el Preview de creem-test): tablas creem_test_*, lista de permitidos.
 *   creem_live             Creem REAL (2026-12-16, rama creem-live): tablas creem_*, para todos. Apagado hasta que el
 *                          usuario lo prenda.
 */
import { CREEM_USD, FOUNDER_PRODUCT, creemPremiumUsd, isXmas, payMode, type PayMode } from "./creemCore";

export type { PayMode };
export const PAY_MODE: PayMode = payMode(process.env.NEXT_PUBLIC_PAYMENTS);
export const CREEM_ON = PAY_MODE !== "paddle";
export const CREEM_LIVE = PAY_MODE === "creem_live";
/** Fundador a la venta: solo con su producto de Creem puesto (FOUNDER_PRODUCT). */
export const FOUNDER_ON = CREEM_LIVE && !!FOUNDER_PRODUCT;

/** Precio normal de Premium (Paddle 3,99; Creem 4,99). Para mostrarlo, premiumUsd(): baja en Navidad. */
export const PREMIUM_USD_SHOWN = CREEM_ON ? CREEM_USD.premium : 3.99;
export const premiumUsd = () => (CREEM_ON ? creemPremiumUsd() : PREMIUM_USD_SHOWN);
/** El precio tachado mientras dura la promo; null = no hay. */
export const premiumWasUsd = () => (CREEM_ON && isXmas() ? PREMIUM_USD_SHOWN : null);
