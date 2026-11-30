/** Who sells and how to reach us (legal pages, /pro). The name must match the Paddle account (Vercel: NEXT_PUBLIC_LEGAL_NAME). */
export const LEGAL = {
  owner: process.env.NEXT_PUBLIC_LEGAL_NAME || "myLand",
  site: "myland.lol",
  email: "hola@myland.lol",
  country: "Argentina",
  updated: { es: "30 de noviembre de 2026", en: "November 30, 2026" },
};
