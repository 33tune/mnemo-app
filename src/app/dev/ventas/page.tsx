import { notFound } from "next/navigation";
import type { Metadata } from "next";
import VentasPreview from "./VentasPreview";

// Vista previa de los paywalls nuevos (2026-12-17), con los componentes reales y estados forzados por la URL:
// ?r=<motivo>&s=bundle|premium|pro|needs|owned&phone=1 · ?kept=free|premium|exPro · ?nudge=<motivo>.
// Solo en `next dev` y Preview; 404 en producción.
export const metadata: Metadata = { title: "Ventas · vista previa", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production";
}

export default function DevVentasPage() {
  if (isProductionDeploy()) notFound();
  return <VentasPreview />;
}
