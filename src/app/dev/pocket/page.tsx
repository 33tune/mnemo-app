import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PocketProto from "./PocketProto";

// Pocket OS — Fase 1 (2026-12-14): prototipo navegable del nuevo reverso de la card, con datos ficticios.
// Aislado: no lee ni escribe Supabase y no toca componentes de producción. Igual que /dev/os: se ve en `next dev`
// y en los Preview de Vercel; 404 en producción.
export const metadata: Metadata = { title: "Pocket OS · prototipo", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production" && process.env.POCKET_PROTO !== "1";
}

export default function DevPocketPage() {
  if (isProductionDeploy()) notFound();
  return <PocketProto />;
}
