import { notFound } from "next/navigation";
import type { Metadata } from "next";
import OsPlayground from "./OsPlayground";

// MyLand OS — Etapa 1: vista de prueba de los componentes base (src/ui/os). Solo en desarrollo (`next dev`):
// en producción es el 404 común, así que no existe para nadie en myland.lol.
export const metadata: Metadata = { title: "MyLand OS · componentes", robots: { index: false, follow: false } };

export default function DevOsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <OsPlayground />;
}
