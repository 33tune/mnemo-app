import { notFound } from "next/navigation";
import type { Metadata } from "next";
import AdminPanel from "@/components/admin/AdminPanel";
import ImagesBench from "./ImagesBench";

// MyLand OS — Etapa 6: el armazón del admin sin datos (las RPC admin_* responden "not_admin").
// Solo en `next dev` y en los Preview de Vercel; 404 en producción, como /dev/os.
export const metadata: Metadata = { title: "Admin · prueba", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production";
}

// ?img=1 = Imágenes con datos inventados.
export default async function DevAdminPage({ searchParams }: { searchParams: Promise<{ img?: string }> }) {
  if (isProductionDeploy()) notFound();
  return (await searchParams).img ? <ImagesBench /> : <AdminPanel />;
}
