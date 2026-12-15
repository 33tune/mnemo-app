/**
 * Qué cobra los pagos en esta versión (2026-12-15). Con NEXT_PUBLIC_PAYMENTS=creem (solo el Preview de la rama
 * creem-test) los botones abren Creem en modo test; sin ella, todo sigue igual con Paddle.
 */
import { CREEM_USD } from "./creemCore";

export const CREEM_ON = process.env.NEXT_PUBLIC_PAYMENTS === "creem";

/** Precio de Premium que se muestra (Paddle 3,99; Creem 4,99). */
export const PREMIUM_USD_SHOWN = CREEM_ON ? CREEM_USD.premium : 3.99;
