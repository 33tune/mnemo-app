import { notFound } from "next/navigation";
import type { Metadata } from "next";
import InsigniasMock from "./InsigniasMock";

// Maqueta de Insignias y Link de visita (2026-12-28). Solo en `next dev` y Preview; 404 en producción.
export const metadata: Metadata = { title: "Insignias · maqueta", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production";
}

export default function DevInsigniasPage() {
  if (isProductionDeploy()) notFound();
  return <InsigniasMock />;
}
