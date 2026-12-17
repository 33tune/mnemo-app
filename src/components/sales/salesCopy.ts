/**
 * Textos de venta (2026-12-17): un solo lugar para lo que dice cada paywall, en español ("tú") e inglés.
 * Cada motivo dice qué plan resuelve lo que la persona quiso hacer, qué demo se ve y por qué le sirve.
 * Precios y condiciones salen de las constantes (CREEM_USD, LIMITS, PREMIUM_PUBLISH): no se escriben a mano.
 */
import type { Lang } from "@/lib/i18n/lang";

export type SalePlan = "premium" | "pro";
export type SaleDemo = "card" | "stickers" | "room" | "post" | "text" | "player" | "pets" | "notes" | "reach" | "theme" | "plans" | "publish";
export type SaleReason =
  | "premium" | "ad" | "plans" | "effects" | "cardFx" | "stickers" | "images" | "postDesign" | "badge" | "publish" | "pocket"
  | "music" | "pets" | "notes" | "proImages" | "proStickers" | "poster" | "decorator" | "general";

export interface SaleNums {
  premImages: number; premStickers: number; premDesigns: number;
  proImages: number; proStickers: number; proChars: number;
  haveImages: number; haveStickers: number;
}
export interface SaleCopy { plan: SalePlan; demo: SaleDemo; kicker: string; title: string; sub: string; perks: string[] }

type C = Omit<SaleCopy, "perks"> & { perks?: string[] };

export function saleCopy(reason: SaleReason, lang: Lang, n: SaleNums): SaleCopy {
  const es = lang === "es";
  const premPerks = es
    ? ["Insignia verificada al lado de tu @", "Efectos de card: holo, glitter, aura y animaciones", `${n.premStickers} stickers en tu card y ${n.premImages} imágenes en tu sala`, "Posts con tu letra, color, globo y animación"]
    : ["Verified badge next to your @", "Card effects: holo, glitter, aura and animations", `${n.premStickers} stickers on your card and ${n.premImages} images in your space`, "Posts with your font, color, bubble and animation"];
  const proPerks = es
    ? [`${n.proImages} imágenes y ${n.proStickers} stickers`, "Música y reproductor retro en tu sala", "Mascotas en tu sala y en tus posts", "Tus posts llegan a más gente en el Feed"]
    : [`${n.proImages} images and ${n.proStickers} stickers`, "Music and a retro player in your space", "Pets in your space and in your posts", "Your posts reach more people in the Feed"];

  const map: Record<SaleReason, C> = {
    premium: es
      ? { plan: "premium", demo: "card", kicker: "myLand Premium", title: "Tu card, con todo lo que la hace tuya", sub: "Insignia verificada, efectos, stickers y posts con tu estilo. Pagas una vez y es tuyo para siempre." }
      : { plan: "premium", demo: "card", kicker: "myLand Premium", title: "Your card, with everything that makes it yours", sub: "Verified badge, effects, stickers and posts in your style. Pay once and it's yours forever." },
    badge: es
      ? { plan: "premium", demo: "card", kicker: "Insignia verificada", title: "Que se note que eres tú", sub: "La insignia va al lado de tu @ en tu card, tus posts y tus respuestas." }
      : { plan: "premium", demo: "card", kicker: "Verified badge", title: "Let people know it's really you", sub: "The badge sits next to your @ on your card, your posts and your replies." },
    ad: es
      ? { plan: "premium", demo: "card", kicker: "¿Todavía no tienes Premium?", title: "Tu card, con todo lo que la hace tuya", sub: "Insignia verificada, efectos, stickers y posts con tu estilo. Pagas una vez y es tuyo para siempre." }
      : { plan: "premium", demo: "card", kicker: "No Premium yet?", title: "Your card, with everything that makes it yours", sub: "Verified badge, effects, stickers and posts in your style. Pay once and it's yours forever." },
    plans: es
      ? { plan: "premium", demo: "plans", kicker: "Tu card ya está publicada", title: "Mira lo que suma cada plan", sub: "Gratis ya tienes tu card y la comunidad. Premium la hace brillar; Pro le da más lugar y más alcance." }
      : { plan: "premium", demo: "plans", kicker: "Your card is live", title: "See what each plan adds", sub: "Free gives you your card and the community. Premium makes it shine; Pro gives it more room and more reach." },
    cardFx: es
      ? { plan: "premium", demo: "card", kicker: "Efectos de card", title: "Haz que tu card brille de verdad", sub: "Holo, glitter, aura y animaciones: tu card refleja la luz y se mueve cuando alguien la visita." }
      : { plan: "premium", demo: "card", kicker: "Card effects", title: "Make your card really shine", sub: "Holo, glitter, aura and animations: your card catches the light and moves when someone visits." },
    effects: es
      ? { plan: "premium", demo: "text", kicker: "Efectos de texto", title: "Letras que brillan, tiemblan o laten", sub: "En tus posts y respuestas. Vienen con Premium, junto con el diseño de posts." }
      : { plan: "premium", demo: "text", kicker: "Text effects", title: "Letters that glow, shake or pulse", sub: "In your posts and replies. They come with Premium, along with post design." },
    stickers: es
      ? { plan: "premium", demo: "stickers", kicker: "Stickers", title: "Ponle stickers a tu card", sub: `Con Premium tu card lleva hasta ${n.premStickers} stickers encima de todo. Con Pro, hasta ${n.proStickers}.` }
      : { plan: "premium", demo: "stickers", kicker: "Stickers", title: "Put stickers on your card", sub: `With Premium your card holds up to ${n.premStickers} stickers on top of everything. With Pro, up to ${n.proStickers}.` },
    images: es
      ? { plan: "premium", demo: "room", kicker: "Imágenes en tu sala", title: "Llena tu sala con lo que te gusta", sub: `Fotos y GIFs alrededor de tu card: ${n.premImages} con Premium, ${n.proImages} con Pro.` }
      : { plan: "premium", demo: "room", kicker: "Images in your space", title: "Fill your space with what you love", sub: `Photos and GIFs around your card: ${n.premImages} with Premium, ${n.proImages} with Pro.` },
    postDesign: es
      ? { plan: "premium", demo: "post", kicker: "Diseño de posts", title: "Que tus posts se reconozcan de lejos", sub: `Tu letra, tus colores, tu globo y una animación. Guardas ${n.premDesigns} diseños y los usas con un toque.` }
      : { plan: "premium", demo: "post", kicker: "Post design", title: "Posts people recognize from afar", sub: `Your font, your colors, your bubble and an animation. Save ${n.premDesigns} designs and use them in one tap.` },
    publish: es
      ? { plan: "premium", demo: "publish", kicker: "Tu card usa cosas Premium", title: "Publícala tal como la armaste", sub: "Los efectos, stickers e imágenes que pusiste quedan en tu card publicada con un solo pago." }
      : { plan: "premium", demo: "publish", kicker: "Your card uses Premium things", title: "Publish it just as you made it", sub: "The effects, stickers and images you added stay on your published card with a single payment." },
    pocket: es
      ? { plan: "premium", demo: "theme", kicker: "Temas e íconos", title: "Tu myLand con tu propio tema", sub: "Los temas y los íconos personalizados son de Premium. Lo que estás probando se aplica apenas pagas." }
      : { plan: "premium", demo: "theme", kicker: "Themes and icons", title: "Your myLand with its own theme", sub: "Themes and custom icons are Premium. What you're trying applies as soon as you pay." },
    music: es
      ? { plan: "pro", demo: "player", kicker: "Música en tu sala", title: "Que suene tu canción cuando entran", sub: "Subes tus canciones y el reproductor retro las toca en tu sala. Es de Pro." }
      : { plan: "pro", demo: "player", kicker: "Music in your space", title: "Play your song when people walk in", sub: "Upload your songs and the retro player plays them in your space. It's Pro." },
    pets: es
      ? { plan: "pro", demo: "pets", kicker: "Mascotas", title: "Mascotas que viven en tu sala", sub: "Caminan, duermen y van a donde tocas. Hasta 3 en tu sala y en tus posts." }
      : { plan: "pro", demo: "pets", kicker: "Pets", title: "Pets that live in your space", sub: "They walk, nap and go wherever you tap. Up to 3 in your space and in your posts." },
    notes: es
      ? { plan: "pro", demo: "notes", kicker: "Note it", title: "Que tu sala siga recibiendo notitas", sub: "Terminó tu prueba de 3 días. Con Pro vuelven las notitas y los dibujos que ya te dejaron." }
      : { plan: "pro", demo: "notes", kicker: "Note it", title: "Keep getting notes in your space", sub: "Your 3-day trial ended. With Pro the notes and drawings people left you come back." },
    proImages: es
      ? { plan: "pro", demo: "room", kicker: "Imágenes en tu sala", title: `Usaste tus ${n.haveImages} imágenes`, sub: `Con Pro tu sala tiene lugar para ${n.proImages} imágenes y GIFs.` }
      : { plan: "pro", demo: "room", kicker: "Images in your space", title: `You used your ${n.haveImages} images`, sub: `With Pro your space has room for ${n.proImages} images and GIFs.` },
    proStickers: es
      ? { plan: "pro", demo: "stickers", kicker: "Stickers", title: `Usaste tus ${n.haveStickers} stickers`, sub: `Con Pro tu card lleva hasta ${n.proStickers} stickers.` }
      : { plan: "pro", demo: "stickers", kicker: "Stickers", title: `You used your ${n.haveStickers} stickers`, sub: `With Pro your card holds up to ${n.proStickers} stickers.` },
    poster: es
      ? { plan: "pro", demo: "reach", kicker: "Publicas seguido", title: "Que tus posts lleguen más lejos", sub: "Con Pro tus posts aparecen más arriba en el Feed y se ven distintos: caja, blinkies y mascotas.", perks: [`Tus posts llegan a más gente en el Feed`, "Cajas, blinkies y hasta 3 mascotas por post", `Posts de hasta ${n.proChars} letras`, "Música y mascotas en tu sala"] }
      : { plan: "pro", demo: "reach", kicker: "You post a lot", title: "Take your posts further", sub: "With Pro your posts show higher in the Feed and stand out: boxes, blinkies and pets.", perks: ["Your posts reach more people in the Feed", "Boxes, blinkies and up to 3 pets per post", `Posts up to ${n.proChars} characters`, "Music and pets in your space"] },
    decorator: es
      ? { plan: "pro", demo: "room", kicker: "Te encanta decorar", title: "Más lugar para tu card y tu sala", sub: "Con Pro tienes más stickers, más imágenes, música y mascotas para armar tu rincón." }
      : { plan: "pro", demo: "room", kicker: "You love decorating", title: "More room for your card and space", sub: "With Pro you get more stickers, more images, music and pets to build your corner." },
    general: es
      ? { plan: "pro", demo: "reach", kicker: "myLand Pro", title: "Tu card y tus posts, a otro nivel", sub: "Más lugar, música, mascotas y más alcance para lo que publicas." }
      : { plan: "pro", demo: "reach", kicker: "myLand Pro", title: "Your card and posts, next level", sub: "More room, music, pets and more reach for what you post." },
  };
  const c = map[reason] ?? map.premium;
  return { ...c, perks: c.perks ?? (c.plan === "pro" ? proPerks : premPerks) };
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

export interface TicketLine { when: string; what: string; note: string }
export interface OfferText { cta: string; lines: TicketLine[]; fine: string; brief?: string }

export function offerText(o: SaleOffer, lang: Lang, p: { premium: string; pro: string; days: number }): OfferText {
  const es = lang === "es";
  const fine = es ? "+ impuestos de tu país · 14 días de garantía" : "+ your country's taxes · 14-day guarantee";
  switch (o) {
    case "bundle": return es ? {
      cta: `Empezar por ${p.premium} USD`,
      lines: [
        { when: "Hoy", what: `${p.premium} USD`, note: `Premium para siempre + ${p.days} días de Pro` },
        { when: `En ${p.days} días`, what: `${p.pro} USD/mes`, note: "Pro sigue solo si no lo cancelas" },
        { when: "Siempre", what: "Premium queda", note: "aunque canceles Pro" },
      ], fine: `${fine} · cancelas Pro cuando quieras en myland.lol/pro`,
      brief: `Hoy ${p.premium} USD · en ${p.days} días ${p.pro} USD/mes si no cancelas Pro`,
    } : {
      cta: `Start for $${p.premium}`,
      lines: [
        { when: "Today", what: `$${p.premium}`, note: `Premium forever + ${p.days} days of Pro` },
        { when: `In ${p.days} days`, what: `$${p.pro}/mo`, note: "Pro continues only if you don't cancel" },
        { when: "Always", what: "Premium stays", note: "even if you cancel Pro" },
      ], fine: `${fine} · cancel Pro anytime at myland.lol/pro`,
      brief: `$${p.premium} today · $${p.pro}/mo in ${p.days} days unless you cancel Pro`,
    };
    case "premium": return es ? {
      cta: `Comprar Premium · ${p.premium} USD`,
      lines: [
        { when: "Hoy", what: `${p.premium} USD`, note: "un solo pago" },
        { when: "Después", what: "0 USD", note: "no se renueva: es tuyo para siempre" },
      ], fine, brief: `Un solo pago de ${p.premium} USD · no se renueva`,
    } : {
      cta: `Buy Premium · $${p.premium}`,
      lines: [
        { when: "Today", what: `$${p.premium}`, note: "one payment" },
        { when: "After", what: "$0", note: "it never renews: it's yours forever" },
      ], fine, brief: `One payment of $${p.premium} · never renews`,
    };
    case "pro": return es ? {
      cta: `Sumar Pro · ${p.pro} USD/mes`,
      lines: [
        { when: "Hoy", what: `${p.pro} USD`, note: "tu primer mes de Pro" },
        { when: "Cada mes", what: `${p.pro} USD`, note: "se renueva hasta que lo canceles" },
        { when: "Si cancelas", what: "Premium queda", note: "Pro sigue hasta el final del mes pago" },
      ], fine, brief: `${p.pro} USD cada mes · se renueva hasta que lo canceles`,
    } : {
      cta: `Add Pro · $${p.pro}/mo`,
      lines: [
        { when: "Today", what: `$${p.pro}`, note: "your first month of Pro" },
        { when: "Every month", what: `$${p.pro}`, note: "renews until you cancel" },
        { when: "If you cancel", what: "Premium stays", note: "Pro lasts until the end of the paid month" },
      ], fine, brief: `$${p.pro} every month · renews until you cancel`,
    };
    case "proNeedsPremium": return es ? {
      cta: "Ver cómo sumar Pro",
      lines: [
        { when: "Paso 1", what: `${p.premium} USD`, note: "Premium, una sola vez" },
        { when: "Paso 2", what: `${p.pro} USD/mes`, note: "Pro se suma a Premium, cuando quieras" },
      ], fine,
    } : {
      cta: "See how to add Pro",
      lines: [
        { when: "Step 1", what: `$${p.premium}`, note: "Premium, just once" },
        { when: "Step 2", what: `$${p.pro}/mo`, note: "Pro adds on top of Premium, whenever you want" },
      ], fine,
    };
    case "owned": return { cta: es ? "Ya lo tienes" : "You have it", lines: [], fine: "" };
    default: return { cta: es ? "Muy pronto" : "Coming soon", lines: [], fine: "" };
  }
}
