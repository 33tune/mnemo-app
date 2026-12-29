import type { Metadata } from "next";
import { ProPricing } from "@/components/pro/ProPricing";
import { CREEM_ON } from "@/lib/payProvider";
import { creemPremiumUsd, usdLabel } from "@/lib/creemCore";

// La Store (2026-12-29; antes /pro, que redirige acá): Premium, Pro y Fundador. Public page (Paddle reviews it with the legal pages).
// Se rehace cada hora: así el precio de Navidad se va solo del HTML cuando termina.
export const revalidate = 3600;
export const generateMetadata = (): Metadata => ({
  title: "myLand Store · Premium, Pro y Fundador",
  // Con Creem (creem_live): 4,99 USD hoy = Premium de por vida + 30 días de Pro; sin Fundador.
  description: CREEM_ON
    ? `Premium: insignia, efectos de card y diseño de posts por ${usdLabel(creemPremiumUsd(), "es")} USD una vez, con 30 días de Pro. Pro 3,49 USD/mes. Fundador: tu número para siempre.`
    : "Premium: insignia, efectos de card y diseño de posts por 3,99 USD una vez. Pro 3,49 USD/mes · Fundador 7,49 USD/mes.",
});

export default function StorePage() {
  return <ProPricing />;
}
