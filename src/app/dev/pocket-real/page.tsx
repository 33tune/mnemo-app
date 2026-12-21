import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PocketReal from "./PocketReal";

// Banco de prueba (2026-12-21): el PocketOS REAL (el dorso de la card) en Personalizar, para revisar contraste con
// distintos temas y colores. Lee datos públicos de @nico; no escribe nada. 404 en producción, como /dev/pocket.
export const metadata: Metadata = { title: "Pocket OS real · banco de prueba", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production" && process.env.POCKET_PROTO !== "1";
}

export default function DevPocketRealPage() {
  if (isProductionDeploy()) notFound();
  return <PocketReal />;
}
