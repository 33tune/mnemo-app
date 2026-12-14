import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PocketLive from "./PocketLive";

// Pocket OS (2026-12-14): banco de prueba de los componentes REALES (PocketOS, MP3, Personalizar, paywall, reproductor de
// la sala) con datos de mentira y el plan elegido a mano. No lee ni escribe Supabase. 404 en producción, como /dev/pocket.
export const metadata: Metadata = { title: "Pocket OS · banco de prueba", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production" && process.env.POCKET_PROTO !== "1";
}

export default function DevPocketLivePage() {
  if (isProductionDeploy()) notFound();
  return <PocketLive />;
}
