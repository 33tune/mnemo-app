/**
 * Textos de venta (2026-12-17, v2): una sola oferta por pantalla, en español ("tú") e inglés.
 *  - saleCopy: el título corto de cada paywall (qué quiso hacer la persona) y qué beneficio resaltar.
 *  - pickOffer: qué puede comprar esta cuenta ahora (sale del estado real de la cuenta).
 *  - offerParts: lo que muestra la tarjeta única (secciones Premium / Pro, botón y letra chica).
 * Precios, días y límites salen de las constantes (CREEM_USD, LIMITS, PREMIUM_PUBLISH): no se escriben a mano.
 */
import type { Lang } from "@/lib/i18n/lang";

export type SalePlan = "premium" | "pro";
export type SaleReason =
  | "premium" | "ad" | "plans" | "effects" | "cardFx" | "stickers" | "images" | "postDesign" | "badge" | "publish" | "pocket"
  | "music" | "pets" | "notes" | "myboard" | "proImages" | "proStickers" | "poster" | "decorator" | "general";

export interface SaleNums {
  premImages: number; premStickers: number; premDesigns: number;
  proImages: number; proStickers: number; proChars: number;
  haveImages: number; haveStickers: number;
}

export type PerkKey = "badge" | "fx" | "deco" | "posts" | "theme" | "room" | "music" | "reach" | "postx" | "notes";
export interface Perk { key: PerkKey; text: string }
export interface SaleCopy { plan: SalePlan; title: string; hl?: PerkKey; extra?: Perk }

export function saleCopy(reason: SaleReason, lang: Lang, n: SaleNums): SaleCopy {
  const es = lang === "es";
  const p = (plan: SalePlan, tEs: string, tEn: string, hl?: PerkKey, extra?: [PerkKey, string, string]): SaleCopy =>
    ({ plan, title: es ? tEs : tEn, hl, extra: extra ? { key: extra[0], text: es ? extra[1] : extra[2] } : undefined });
  switch (reason) {
    case "badge": return p("premium", "Que se note que eres tú", "Let people know it's you", "badge");
    case "ad": return p("premium", "Tu card puede ser mucho más", "Your card can be so much more");
    case "plans": return p("premium", "Tu card ya está publicada", "Your card is live");
    case "cardFx": return p("premium", "Haz que tu card brille", "Make your card shine", "fx");
    case "effects": return p("premium", "Letras que brillan y se mueven", "Letters that glow and move", "posts");
    case "stickers": return p("premium", "Ponle stickers a tu card", "Put stickers on your card", "deco");
    case "images": return p("premium", "Decora alrededor de tu card", "Decorate around your card", "deco");
    case "postDesign": return p("premium", "Posts con tu estilo", "Posts in your style", "posts");
    case "publish": return p("premium", "Publica tu card tal como la armaste", "Publish your card just as you made it", "fx");
    case "pocket": return p("premium", "Tu myLand con tu propio tema", "Your myLand with its own theme", "theme",
      ["theme", "Temas e íconos para tu myLand", "Themes and icons for your myLand"]);
    case "music": return p("pro", "Que suene tu canción", "Play your song", "music");
    case "pets": return p("pro", "Una mascota para tu perfil", "A pet for your profile", "music");
    case "notes": return p("pro", "Que te sigan dejando notitas", "Keep getting notes", "notes",
      ["notes", "Note it siempre activa", "Note it always on"]);
    case "myboard": return p("pro", "Arma tus boards", "Build your boards", "room",
      ["room", "MyBoard: boards con tus imágenes", "MyBoard: boards with your images"]);
    case "proImages": return p("pro", `Usaste tus ${n.haveImages} imágenes`, `You used your ${n.haveImages} images`, "room");
    case "proStickers": return p("pro", `Usaste tus ${n.haveStickers} stickers`, `You used your ${n.haveStickers} stickers`, "room");
    case "poster": return p("pro", "Que tus posts lleguen más lejos", "Take your posts further", "reach");
    case "decorator": return p("pro", "Más lugar para decorar", "More room to decorate", "room");
    case "general": return p("pro", "Destaca en myLand", "Stand out on myLand");
    default: return p("premium", "Tu card, a tu manera", "Your card, your way");
  }
}

export function premiumPerks(lang: Lang, n: SaleNums): Perk[] {
  const es = lang === "es";
  return [
    { key: "badge", text: es ? "Insignia verificada al lado de tu @" : "Verified badge next to your @" },
    { key: "fx", text: es ? "Efectos: holo, glitter, aura y animaciones" : "Effects: holo, glitter, aura and animations" },
    { key: "deco", text: es ? `${n.premStickers} stickers y ${n.premImages} imágenes para decorar` : `${n.premStickers} stickers and ${n.premImages} images to decorate` },
    { key: "posts", text: es ? "Posts con tu letra, colores y efectos" : "Posts with your font, colors and effects" },
  ];
}

export function proPerks(lang: Lang, n: SaleNums): Perk[] {
  const es = lang === "es";
  return [
    { key: "room", text: es ? `${n.proImages} imágenes y ${n.proStickers} stickers` : `${n.proImages} images and ${n.proStickers} stickers` },
    { key: "music", text: es ? "Música y mascotas en tu perfil" : "Music and pets on your profile" },
    { key: "reach", text: es ? "Tus posts más arriba en el Feed" : "Your posts higher in the Feed" },
    { key: "postx", text: es ? "Cajas, blinkies y mascotas en tus posts" : "Boxes, blinkies and pets in your posts" },
  ];
}

/* ── Oferta: qué se puede comprar ahora y en qué condiciones ── */

/**
 * bundle = 4,99 hoy (Premium para siempre + 30 días de Pro, después Pro mensual si no se cancela);
 * premium = Premium solo, pago único; pro = Pro mensual (ya es Premium); proNeedsPremium = quiere Pro y todavía no es
 * Premium ni puede el bundle; owned = ya lo tiene; closed = pagos apagados.
 */
export type SaleOffer = "bundle" | "premium" | "pro" | "proNeedsPremium" | "owned" | "closed";

export function pickOffer(plan: SalePlan, s: { open: boolean; premium: boolean; pro: boolean; bundle: boolean }): SaleOffer {
  if (!s.open) return "closed";
  if (plan === "premium") return s.premium || s.pro ? "owned" : s.bundle ? "bundle" : "premium";
  if (s.pro) return "owned";
  if (s.premium) return "pro";
  return s.bundle ? "bundle" : "proNeedsPremium";
}

/** Lo que dice la tarjeta para cada oferta. Sin Premium en la tarjeta cuando ya lo tiene (oferta "pro"). */
export interface OfferParts {
  showPremium: boolean;
  showPro: boolean;
  /** Etiqueta a la derecha de la sección Pro: "30 días gratis" (bundle) o el precio mensual. */
  proTag: string;
  proTagFree: boolean;
  /** La línea de renovación de Pro, siempre visible cuando hay sección Pro. */
  proTerms: string;
  cta: string;
  ctaSub: string;
  fine: string;
}

export function offerParts(o: SaleOffer, lang: Lang, p: { premium: string; pro: string; days: number }, provider: string): OfferParts {
  const es = lang === "es";
  const usd = (x: string) => (es ? `${x} USD` : `$${x}`);
  const guarantee = es ? "14 días de garantía" : "14-day guarantee";
  const safe = es ? `Pago seguro con ${provider}` : `Secure payment with ${provider}`;
  const getPrem = es ? `Obtener Premium · ${usd(p.premium)}` : `Get Premium · ${usd(p.premium)}`;
  switch (o) {
    case "bundle": return {
      showPremium: true, showPro: true,
      proTag: es ? `${p.days} días gratis` : `${p.days} days free`, proTagFree: true,
      proTerms: es ? `Después, ${usd(p.pro)}/mes. Cancelas cuando quieras y Premium queda.` : `Then ${usd(p.pro)}/mo. Cancel anytime and Premium stays.`,
      cta: getPrem, ctaSub: es ? `con ${p.days} días de Pro gratis` : `with ${p.days} days of Pro free`,
      fine: es ? `Hoy pagas ${usd(p.premium)} + impuestos · ${safe} · ${guarantee}` : `You pay ${usd(p.premium)} today + taxes · ${safe} · ${guarantee}`,
    };
    case "premium": return {
      showPremium: true, showPro: false, proTag: "", proTagFree: false, proTerms: "",
      cta: getPrem, ctaSub: es ? "pago único, no se renueva" : "one payment, never renews",
      fine: es ? `+ impuestos · ${safe} · ${guarantee}` : `+ taxes · ${safe} · ${guarantee}`,
    };
    case "pro": return {
      showPremium: false, showPro: true,
      proTag: usd(p.pro), proTagFree: false,
      proTerms: es ? "Se renueva cada mes. Cancelas cuando quieras y tu Premium queda." : "Renews every month. Cancel anytime and your Premium stays.",
      cta: es ? "Suscribirme a Pro" : "Subscribe to Pro", ctaSub: es ? `${usd(p.pro)} al mes` : `${usd(p.pro)} a month`,
      fine: es ? `+ impuestos · ${safe}` : `+ taxes · ${safe}`,
    };
    case "proNeedsPremium": return {
      showPremium: true, showPro: true,
      proTag: usd(p.pro), proTagFree: false,
      proTerms: es ? "Pro se suma a Premium. Se renueva cada mes y cancelas cuando quieras." : "Pro builds on Premium. It renews monthly and you can cancel anytime.",
      cta: getPrem, ctaSub: es ? "pago único · Pro lo sumas después" : "one payment · add Pro later",
      fine: es ? `+ impuestos · ${safe} · ${guarantee}` : `+ taxes · ${safe} · ${guarantee}`,
    };
    default: return { showPremium: false, showPro: false, proTag: "", proTagFree: false, proTerms: "", cta: "", ctaSub: "", fine: "" };
  }
}
