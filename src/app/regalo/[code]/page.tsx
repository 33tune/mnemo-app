import type { Metadata } from "next";
import { PRO_GIFT_CODE } from "@/lib/proGift";
import { GiftRedeem } from "@/components/premium/GiftRedeem";

// myLand Premium (2026-12-10): quien abre un link de regalo lo canjea acá.
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const pro = PRO_GIFT_CODE.test((await params).code);
  return {
    title: pro ? "Te regalaron myLand Pro" : "Te regalaron myLand Premium",
    description: pro ? "30 días de Pro: música, mascotas, más lugar y más arriba en el Feed." : "Insignia verificada, efectos de card, stickers y posts con estilo. De por vida.",
    robots: { index: false },
  };
}

export default async function GiftPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <GiftRedeem code={code} />;
}
