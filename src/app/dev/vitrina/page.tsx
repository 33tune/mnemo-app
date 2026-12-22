import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Vitrina from "./Vitrina";

// Banco de prueba (2026-12-22): la Vitrina (maqueta) en el dorso real, sus widgets y el buscador con datos fijos.
// Lee datos públicos de @nico; no escribe nada ni busca en la red. 404 en producción.
export const metadata: Metadata = { title: "Vitrina · banco de prueba", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production" && process.env.POCKET_PROTO !== "1";
}

export default function DevVitrinaPage() {
  if (isProductionDeploy()) notFound();
  return <Vitrina />;
}
