import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PostsMock from "./PostsMock";

// Maqueta del escritor y «Diseñar post» (2026-12-09). Solo en `next dev` y Preview; 404 en producción.
export const metadata: Metadata = { title: "Diseñar post · maqueta", robots: { index: false, follow: false } };

function isProductionDeploy(): boolean {
  const vercel = process.env.VERCEL_ENV;
  if (vercel) return vercel === "production";
  return process.env.NODE_ENV === "production";
}

export default function DevPostsPage() {
  if (isProductionDeploy()) notFound();
  return <PostsMock />;
}
