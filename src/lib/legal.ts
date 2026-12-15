/** Who sells and how to reach us (legal pages, /pro). The name must match the Paddle / Creem account (Vercel: NEXT_PUBLIC_LEGAL_NAME). */
import { CREEM_LIVE } from "./payProvider";

export const LEGAL = {
  owner: process.env.NEXT_PUBLIC_LEGAL_NAME || "myLand",
  site: "myland.lol",
  email: "hola@myland.lol",
  country: "Argentina",
  updated: CREEM_LIVE ? { es: "16 de diciembre de 2026", en: "December 16, 2026" } : { es: "30 de noviembre de 2026", en: "November 30, 2026" },
};
