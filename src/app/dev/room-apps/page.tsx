import { notFound } from "next/navigation";
import type { Metadata } from "next";
import RoomAppsLive from "./RoomAppsLive";

// Widgets en la sala (2026-12-21): banco de prueba del menú de Widgets (grilla) y de los tiles en una sala de mentira.
// No escribe Supabase. 404 en producción, como /dev/pocket.
export const metadata: Metadata = { title: "Widgets en la sala · banco de prueba", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production" && process.env.POCKET_PROTO !== "1";
}

export default function DevRoomAppsPage() {
  if (isProductionDeploy()) notFound();
  return <RoomAppsLive />;
}
