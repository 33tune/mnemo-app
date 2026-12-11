import { notFound } from "next/navigation";
import type { Metadata } from "next";
import AlmaDemo from "./AlmaDemo";

// Alma (2026-12-11): vista de prueba de las piezas reales (Dock, orbe, menú, ceremonia, dorso, título junto al @).
// Se ve en `next dev` y en los Preview de Vercel; 404 en producción (como /dev/os).
export const metadata: Metadata = { title: "Alma · prueba", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production";
}

export default function DevAlmaPage() {
  if (isProductionDeploy()) notFound();
  return <AlmaDemo />;
}
