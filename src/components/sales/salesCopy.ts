/**
 * Textos de venta (2026-12-17 v2; 2026-12-19 v3 con el zorrito), en español ("tú") e inglés.
 *  - saleCopy: el título corto de cada paywall (qué quiso hacer la persona), una línea de apoyo, qué beneficio resaltar
 *    y qué pose del zorrito va.
 *  - premiumPerks / proPerks: los beneficios de cada plan (la lista corta del paywall sale de acá: los 3 primeros, con el
 *    resaltado primero; /store muestra la lista entera).
 *  - pickOffer: qué puede comprar esta cuenta ahora (sale del estado real de la cuenta).
 *  - proHref: a dónde lleva el botón de un paywall (/store con el motivo, el plan y la vuelta).
 * Precios, días y límites salen de las constantes (CREEM_USD, LIMITS, PREMIUM_PUBLISH): no se escriben a mano.
 */
import type { Lang } from "@/lib/i18n/lang";
import type { FoxPose } from "./Fox";

export type SalePlan = "premium" | "pro";
export type SaleReason =
  | "premium" | "ad" | "plans" | "effects" | "cardFx" | "stickers" | "images" | "postDesign" | "badge" | "publish" | "pocket" | "pocketStickers"
  | "music" | "pets" | "themes" | "notes" | "myboard" | "roomWidgets" | "proImages" | "proStickers" | "poster" | "decorator" | "general" | "views" | "share";

export interface SaleNums {
  premImages: number; premStickers: number; premDesigns: number;
  proImages: number; proStickers: number; proChars: number;
  haveImages: number; haveStickers: number;
  /** Cuenta de antes de Premium: conserva lo que tiene, lo nuevo se paga. */
  kept?: boolean;
}

export type PerkKey = "badge" | "fx" | "deco" | "views" | "posts" | "theme" | "room" | "music" | "pets" | "reach" | "postx" | "notes" | "studio";
export interface Perk { key: PerkKey; text: string; sub?: string }
/** title: las partes entre *asteriscos* van resaltadas con marcador (Marked); plainTitle() las quita. */
export interface SaleCopy { plan: SalePlan; title: string; sub: string; hl?: PerkKey; fox: FoxPose }
export const plainTitle = (t: string) => t.replace(/\*/g, "");

export function saleCopy(reason: SaleReason | string, lang: Lang, n: SaleNums): SaleCopy {
  const es = lang === "es";
  const p = (plan: SalePlan, fox: FoxPose, hl: PerkKey | undefined, tEs: string, tEn: string, sEs: string, sEn: string): SaleCopy =>
    ({ plan, fox, hl, title: es ? tEs : tEn, sub: es ? sEs : sEn });
  switch (reason) {
    case "badge": return p("premium", "alert", "badge", "Que se note que eres *tú*", "Let people know it's *you*",
      "La insignia verificada va al lado de tu @, en todos lados.", "The verified badge sits next to your @, everywhere.");
    case "ad": return p("premium", "peek", undefined, "Tu card puede ser *mucho más*", "Your card can be *so much more*",
      "Efectos, stickers e insignia. Un solo pago, para siempre.", "Effects, stickers and a badge. One payment, forever.");
    case "plans": return p("premium", "peek", undefined, "¡Tu card ya está *publicada*!", "Your card is *live*!",
      "¿La hacemos brillar? Premium es un solo pago, para siempre.", "Want it to shine? Premium is one payment, forever.");
    case "cardFx": return p("premium", "alert", "fx", "Haz que tu card *brille*", "Make your card *shine*",
      "Holo, glitter, aura y animaciones, en tu card publicada.", "Holo, glitter, aura and animations on your live card.");
    case "effects": return p("premium", "alert", "posts", "Letras que *brillan* y se mueven", "Letters that *glow* and move",
      "Tus posts con tu letra, tus colores y efectos.", "Your posts with your font, colors and effects.");
    case "stickers": return p("premium", "alert", "deco", "Ponle *stickers* a tu card", "Put *stickers* on your card",
      n.kept ? "Los que ya tienes se quedan. Para agregar nuevos, Premium." : "Decora tu card y el espacio que la rodea.",
      n.kept ? "The ones you have stay. New ones come with Premium." : "Decorate your card and the space around it.");
    case "images": return p("premium", "alert", "deco", "*Decora* alrededor de tu card", "*Decorate* around your card",
      n.kept ? "Las que ya tienes se quedan. Para agregar nuevas, Premium." : "Pon tus imágenes en tu sala y que todos las vean.",
      n.kept ? "The ones you have stay. New ones come with Premium." : "Put your images in your room for everyone to see.");
    case "postDesign": return p("premium", "alert", "posts", "Posts con *tu estilo*", "Posts in *your style*",
      "Letra, color, globo y animación. Tu diseño queda guardado.", "Font, color, bubble and animation. Your design stays saved.");
    case "publish": return p("premium", "alert", "fx", "Publica tu card *tal como la armaste*", "Publish your card *just as you made it*",
      "Con Premium, todo lo que pusiste se ve en tu perfil.", "With Premium, everything you added shows on your profile.");
    case "views": return p("premium", "point", "views", "Que se vea cuánta gente te *visita*", "Show how many people *visit* you",
      "El contador de visitas y favoritos, en tu card publicada.", "The visits and favorites counter, on your live card.");
    case "share": return p("premium", "peek", "fx", "Dale *brillo* antes de compartir", "Make it *shine* before you share",
      "Holo e insignia verificada en el link que vas a poner en tu bio.", "Holo and a verified badge on the link you're putting in your bio.");
    case "pocket": return p("premium", "alert", "theme", "Tu myLand con *tu propio tema*", "Your myLand with *its own theme*",
      "Temas e íconos para que tu espacio se vea como tú.", "Themes and icons so your space looks like you.");
    case "pocketStickers": return p("premium", "alert", "deco", "Ponle *stickers* a tu pocket", "Put *stickers* on your pocket",
      "Sube los tuyos, muévelos y gíralos como quieras.", "Upload your own, move them and turn them any way you like.");
    case "music": return p("pro", "music", "music", "Que suene *tu canción*", "Play *your song*",
      "Música en tu perfil con reproductor WMP, iPod o Cassette.", "Music on your profile with a WMP, iPod or Cassette player.");
    case "pets": return p("pro", "point", "pets", "Una *mascota* para tu perfil", "A *pet* for your profile",
      "Pasean por tu sala y por tus posts.", "They roam your room and your posts.");
    case "themes": return p("pro", "point", "postx", "Ponle *tema* a tus posts", "Give your posts a *theme*",
      "Más de 40 temas para que tu post no se parezca a ninguno.", "Over 40 themes, so your post looks like nobody else's.");
    case "notes": return p("pro", "peek", "notes", "Que te sigan dejando *notitas*", "Keep getting *notes*",
      "Con Pro, Note it queda siempre activa.", "With Pro, Note it stays on for good.");
    case "myboard": return p("pro", "point", "room", "Arma tus *boards*", "Build your *boards*",
      "Sube tus imágenes a MyBoard: quedan en tu dorso y listas para tus posts.", "Upload your images to MyBoard: they stay on your back, ready for your posts.");
    case "roomWidgets": return p("pro", "peek", "studio", "Tus apps, *en tu sala*", "Your apps, *in your room*",
      "Pon tu Muro, MyBoard, Amigos, Note it y el reproductor en tu sala, del tamaño que quieras.", "Put your Wall, MyBoard, Friends, Note it and the player in your room, at any size.");
    case "proImages": return p("pro", "point", "room", `Usaste tus *${n.haveImages} imágenes*`, `You used your *${n.haveImages} images*`,
      `Con Pro te entran hasta ${n.proImages}.`, `With Pro up to ${n.proImages} fit.`);
    case "proStickers": return p("pro", "point", "room", `Usaste tus *${n.haveStickers} stickers*`, `You used your *${n.haveStickers} stickers*`,
      `Con Pro te entran hasta ${n.proStickers}.`, `With Pro up to ${n.proStickers} fit.`);
    case "poster": return p("pro", "peek", "reach", "Que tus posts lleguen *más lejos*", "Take your posts *further*",
      "Con Pro tus posts salen más arriba en el Feed.", "With Pro your posts show higher in the Feed.");
    case "decorator": return p("pro", "peek", "room", "*Más lugar* para decorar", "*More room* to decorate",
      `Hasta ${n.proImages} imágenes y ${n.proStickers} stickers.`, `Up to ${n.proImages} images and ${n.proStickers} stickers.`);
    case "general": return p("pro", "peek", undefined, "*Destaca* en myLand", "*Stand out* on myLand",
      "Música, mascotas y más gente viendo tus posts.", "Music, pets and more people seeing your posts.");
    default: return p("premium", "peek", undefined, "Tu card, *a tu manera*", "Your card, *your way*",
      "Efectos, stickers e insignia. Un solo pago, para siempre.", "Effects, stickers and a badge. One payment, forever.");
  }
}

export function premiumPerks(lang: Lang, n: SaleNums): Perk[] {
  const es = lang === "es";
  return [
    { key: "badge", text: es ? "Insignia verificada" : "Verified badge", sub: es ? "Al lado de tu @, en todos lados" : "Next to your @, everywhere" },
    { key: "fx", text: es ? "Efectos de card" : "Card effects", sub: es ? "Holo, glitter, aura y animaciones" : "Holo, glitter, aura and animations" },
    { key: "deco", text: es ? "Stickers e imágenes" : "Stickers and images", sub: es ? `${n.premStickers} stickers y ${n.premImages} imágenes` : `${n.premStickers} stickers and ${n.premImages} images` },
    { key: "views", text: es ? "Contador de visitas" : "Visit counter", sub: es ? "Visitas y favoritos en tu card" : "Visits and favorites on your card" },
    { key: "posts", text: es ? "Posts con tu estilo" : "Posts in your style", sub: es ? `Letra, color y animación · ${n.premDesigns} diseños` : `Font, color and animation · ${n.premDesigns} designs` },
    { key: "theme", text: es ? "Temas" : "Themes", sub: es ? "Temas e íconos para tu myLand" : "Themes and icons for your myLand" },
  ];
}

export function proPerks(lang: Lang, n: SaleNums): Perk[] {
  const es = lang === "es";
  return [
    { key: "room", text: es ? "Más lugar" : "More room", sub: es ? `${n.proImages} imágenes y ${n.proStickers} stickers` : `${n.proImages} images and ${n.proStickers} stickers` },
    { key: "music", text: es ? "Música" : "Music", sub: es ? "Tu canción con reproductor" : "Your song with a player" },
    { key: "pets", text: es ? "Mascotas" : "Pets", sub: es ? "En tu sala y en tus posts" : "In your room and your posts" },
    { key: "reach", text: es ? "Más alcance" : "More reach", sub: es ? "Tus posts más arriba en el Feed" : "Your posts higher in the Feed" },
    { key: "postx", text: es ? "Posts Pro" : "Pro posts", sub: es ? `${n.proChars} caracteres, cajas y blinkies` : `${n.proChars} characters, boxes and blinkies` },
    { key: "studio", text: es ? "Estudio Pro" : "Pro Studio", sub: es ? "Mis salas y la insignia Pro" : "My rooms and the Pro badge" },
  ];
}

/** La lista corta del paywall: 3 beneficios, el que la persona quiso usar primero. */
export function shortPerks(list: Perk[], hl?: PerkKey): Perk[] {
  const i = hl ? list.findIndex(p => p.key === hl) : -1;
  const ordered = i > 0 ? [list[i], ...list.slice(0, i), ...list.slice(i + 1)] : list;
  return ordered.slice(0, 3);
}

/* ── Oferta: qué se puede comprar ahora ── */

/**
 * bundle = Premium para siempre + 30 días de Pro en un pago; premium = Premium solo, pago único; pro = Pro mensual (ya es
 * Premium); proNeedsPremium = quiere Pro y todavía no es Premium ni puede el bundle; owned = ya lo tiene; closed = pagos
 * apagados.
 */
export type SaleOffer = "bundle" | "premium" | "pro" | "proNeedsPremium" | "owned" | "closed";

export function pickOffer(plan: SalePlan, s: { open: boolean; premium: boolean; pro: boolean; bundle: boolean }): SaleOffer {
  if (!s.open) return "closed";
  if (plan === "premium") return s.premium || s.pro ? "owned" : s.bundle ? "bundle" : "premium";
  if (s.pro) return "owned";
  if (s.premium) return "pro";
  return s.bundle ? "bundle" : "proNeedsPremium";
}

/** El botón de un paywall y el precio a la vista (cifra, período y una nota a mano), antes de ir a /store. */
export interface PaywallPrice { cta: string; amount: string; per: string; note: string; was?: string }
export function paywallCta(o: SaleOffer, lang: Lang, p: { premium: string; pro: string; days: number; was?: string }): PaywallPrice {
  const es = lang === "es";
  const usd = (x: string) => (es ? `${x} USD` : `$${x}`);
  const seePrem = es ? "Ver los planes" : "See the plans";
  switch (o) {
    case "bundle": return { cta: seePrem, amount: usd(p.premium), was: p.was, per: es ? "una sola vez" : "one time",
      note: es ? `¡y ${p.days} días de Pro de regalo!` : `plus ${p.days} days of Pro free!` };
    case "premium": return { cta: seePrem, amount: usd(p.premium), was: p.was, per: es ? "una sola vez" : "one time",
      note: es ? "¡y es tuyo para siempre!" : "and it's yours forever!" };
    case "pro": return { cta: es ? "Ver myLand Pro" : "See myLand Pro", amount: usd(p.pro), per: es ? "al mes" : "a month",
      note: es ? "cancelas cuando quieras" : "cancel anytime" };
    case "proNeedsPremium": return { cta: seePrem, amount: usd(p.premium), was: p.was, per: es ? "una sola vez" : "one time",
      note: es ? "primero Premium, Pro después" : "Premium first, Pro later" };
    default: return { cta: "", amount: "", per: "", note: "" };
  }
}

/**
 * Paywall con doble salida (2026-12-21): el botón principal abre el pago (Creem) directo y debajo va la aclaración
 * honesta de lo que se cobra y si se renueva; un link discreto lleva a /store a comparar. null = no hay nada que comprar.
 */
export interface DirectCta { plan: SalePlan; label: string; fine: string }

/**
 * 2026-12-23: el pago directo (link secundario) solo donde la persona tocó algo concreto que quiere. No en Pocket (sale
 * al tocar un tema, casi por curiosidad: 24 abrieron el pago y pagó 1), ni en los anuncios automáticos ni al compartir.
 */
const DIRECT_PAY = new Set<string>(["premium", "cardFx", "effects", "stickers", "images", "postDesign", "badge", "publish", "views",
  "music", "pets", "themes", "notes", "proImages", "proStickers"]);
export const directPayOk = (reason: string) => DIRECT_PAY.has(reason);
export function directCta(o: SaleOffer, lang: Lang, p: { premium: string; pro: string; days: number }): DirectCta | null {
  const es = lang === "es";
  const usd = (x: string) => (es ? `${x} USD` : `$${x}`);
  const prem = es ? `Desbloquear ahora · ${usd(p.premium)}` : `Unlock now · ${usd(p.premium)}`;
  const once = es ? "Pago único para siempre" : "One-time payment, forever";
  switch (o) {
    case "bundle": return { plan: "premium", label: prem,
      fine: es ? `${once} · Incluye ${p.days} días de Pro gratis, luego ${usd(p.pro)}/mes` : `${once} · Includes ${p.days} days of Pro free, then ${usd(p.pro)}/month` };
    case "premium": return { plan: "premium", label: prem, fine: `${once} · ${es ? "No se renueva" : "It doesn't renew"}` };
    case "proNeedsPremium": return { plan: "premium", label: prem,
      fine: `${once} · ${es ? "Pro se suma después, cuando quieras" : "Add Pro later, whenever you want"}` };
    case "pro": return { plan: "pro", label: es ? `Suscribirme a Pro · ${usd(p.pro)}/mes` : `Get Pro · ${usd(p.pro)}/month`,
      fine: es ? "Se renueva cada mes · Cancelas cuando quieras y Premium queda" : "Renews every month · Cancel anytime and Premium stays" };
    default: return null;
  }
}

/** La tienda (o su dirección de antes): nunca es un lugar al que volver. */
const SHOP = /^\/(store|pro)(?=[?#/]|$)/;

/** /store con el motivo, el plan que se destaca y a dónde volver (solo rutas propias). */
export function proHref(from: string, plan: SalePlan, back?: string): string {
  const q = new URLSearchParams({ from: from.slice(0, 32), plan });
  if (back && back.startsWith("/") && !back.startsWith("//") && !SHOP.test(back)) q.set("back", back.slice(0, 200));
  return `/store?${q.toString()}`;
}

/** La ruta actual, para volver después de /store. */
export function hereForBack(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return window.location.pathname + window.location.search;
}

/** `back` de la URL de /store, solo si es una ruta propia. */
export function safeBack(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || SHOP.test(raw) || raw.includes("\\")) return null;
  return raw.slice(0, 200);
}
