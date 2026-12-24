import type { Metadata } from "next";
import { GiftRedeem } from "@/components/premium/GiftRedeem";

// myLand Premium (2026-12-10): quien abre un link de regalo lo canjea acá.
export const metadata: Metadata = {
  title: "Te regalaron myLand Premium",
  description: "Insignia verificada, efectos de card, stickers y posts con estilo. De por vida.",
  robots: { index: false },
};

export default async function GiftPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <GiftRedeem code={code} />;
}
