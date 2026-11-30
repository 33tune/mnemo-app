import type { Metadata } from "next";
import { ProPricing } from "@/components/pro/ProPricing";

// myLand Pro (2026-11-30): the two plans and the Paddle checkout. Public page (Paddle reviews it with the legal pages).
export const metadata: Metadata = {
  title: "myLand Pro",
  description: "Más espacio, posts más largos, insignia, Estudio Pro y más. Pro 3,49 USD/mes · Fundador 7,49 USD/mes.",
};

export default function ProPage() {
  return <ProPricing />;
}
