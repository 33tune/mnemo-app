import { notFound } from "next/navigation";
import type { Metadata } from "next";
import OsPlayground from "./OsPlayground";

// MyLand OS — Etapa 1: vista de prueba de los componentes base (src/ui/os).
// Se ve en `next dev` y en los Preview de Vercel (VERCEL_ENV = "preview", detrás del login de Vercel).
// 404 en producción: en Vercel (VERCEL_ENV = "production", myland.lol) y en un `next start` local fuera de Vercel.
export const metadata: Metadata = { title: "MyLand OS · componentes", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production";
}

export default function DevOsPage() {
  if (isProductionDeploy()) notFound();
  return <OsPlayground />;
}
