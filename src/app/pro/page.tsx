import type { Metadata } from "next";
import { ProPricing } from "@/components/pro/ProPricing";

// myLand Pro (2026-11-30) + Premium (2026-12-10): the plans and the Paddle checkout. Public page (Paddle reviews it with the legal pages).
export const metadata: Metadata = {
  title: "myLand Premium y Pro",
  description: "Premium: insignia, efectos de card y diseño de posts por 3,99 USD una vez. Pro 3,49 USD/mes · Fundador 7,49 USD/mes.",
};

export default function ProPage() {
  return <ProPricing />;
}
