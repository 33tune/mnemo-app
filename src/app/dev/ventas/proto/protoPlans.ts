/**
 * PROTOTIPO (2026-12-21, /dev/ventas): los planes PROPUESTOS para la landing y /pro, en un solo lugar para que las dos
 * vistas digan lo mismo. Son la propuesta a aprobar, NO los límites de hoy (esos siguen en proCore.ts / premiumCore.ts):
 *  - Gratis: 0 fotos subidas y 1 sticker nativo de myLand (sin subir archivos: evita los collages y no gasta Storage).
 *  - Premium: pago único, 3 fotos, 3 stickers propios (GIF incluido), efectos e insignia.
 *  - Pro: mensual, 15 fotos, 15 stickers, 75 MB, música, mascotas y contador de visitas.
 * Precios: los de Creem (CREEM_USD), no se escriben a mano.
 */
import { CREEM_TRIAL_DAYS, CREEM_USD, usdLabel } from "@/lib/creemCore";

export type ProtoPlanId = "free" | "premium" | "pro";

export const PROTO_PRICE = {
  premium: usdLabel(CREEM_USD.premium, "es"),
  pro: usdLabel(CREEM_USD.pro, "es"),
  days: CREEM_TRIAL_DAYS,
};

export interface ProtoPlan {
  id: ProtoPlanId;
  name: string;
  price: string;
  per: string;
  pitch: string;
  perks: string[];
  cta: string;
}

export const PROTO_PLANS: ProtoPlan[] = [
  {
    id: "free", name: "Gratis", price: "0 USD", per: "siempre",
    pitch: "Tu card, tus links y la comunidad.",
    perks: ["Card completa con tus links", "Feed, likes y muro", "1 sticker nativo de myLand", "Sin fotos subidas"],
    cta: "Crear mi card",
  },
  {
    id: "premium", name: "Premium", price: `${PROTO_PRICE.premium} USD`, per: "pago único",
    pitch: "Brillo e insignia, para siempre.",
    perks: ["Insignia verificada", "Efectos: holo, glitter, aura", "3 fotos y 3 stickers propios (GIF)", "Posts con tu estilo", `Incluye ${PROTO_PRICE.days} días de Pro`],
    cta: "Desbloquear Premium",
  },
  {
    id: "pro", name: "Pro", price: `${PROTO_PRICE.pro} USD`, per: "al mes",
    pitch: "Todo Premium y más lugar para destacar.",
    perks: ["15 fotos y 15 stickers", "75 MB de espacio", "Música con reproductor", "Mascotas en tu sala y posts", "Contador de visitas"],
    cta: "Ver Pro",
  },
];

/** La tabla comparativa propuesta (Gratis · Premium · Pro). true/false = sí/no; texto = el límite. */
export const PROTO_COMPARE: [string, boolean | string, boolean | string, boolean | string][] = [
  ["Card, links, Feed, likes y muro", true, true, true],
  ["Pago", "gratis", "una vez", "mensual"],
  ["Fotos subidas", "0", "3", "15"],
  ["Stickers", "1 nativo", "3 propios", "15 propios"],
  ["GIFs propios", false, true, true],
  ["Espacio", "—", "—", "75 MB"],
  ["Insignia verificada", false, true, true],
  ["Efectos de card (holo, glitter, aura…)", false, true, true],
  ["Diseño de posts", false, true, true],
  ["Música con reproductor", false, false, true],
  ["Mascotas", false, false, true],
  ["Contador de visitas", false, false, true],
  ["Más arriba en el Feed", false, false, true],
];
