"use client";
/**
 * /pro: Premium (pago único, de por vida) y Pro (mensual), en español e inglés.
 * 2026-11-30 Pro/Fundador (Paddle) · 2026-12-10 Premium · 2026-12-16 Creem (bundle: 4,99 hoy = Premium + 30 días de Pro).
 * 2026-12-17: vista nueva con la identidad de ventas (src/styles/sales.css): hero con piezas reales de myLand, dos planes
 * con su «ticket» (qué se cobra hoy, qué pasa después, cómo se cancela), salas reales, tabla y preguntas frecuentes.
 * Sin salas de chat (se borraron el 2026-12-15). La compra no cambió: el webhook da el plan; esta página abre el
 * checkout y espera a que la base lo diga. ?plan=pro abre directo la confirmación de Pro (viene de un paywall de Pro).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { LIMITS, PRO_BADGE, FOUNDER_BADGE, serialLabel, MAX_PRESETS, type ProTier } from "@/lib/proCore";
import { PREMIUM_PUBLISH, PREMIUM_DESIGNS } from "@/lib/premiumCore";
import { PADDLE_TOKEN, PRO_TRIAL_ON, PRO_TRIAL_DAYS, priceLabel, loadPaddle, openCheckout } from "@/lib/paddle";
import { buyPremium, proTrialFor, type BuyResult } from "@/lib/premiumBuy";
import { loadMyPro } from "@/lib/pro";
import { track } from "@/lib/track";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { LangSwitch, LegalLinks } from "@/components/site/LegalPage";
import { PremiumBadge, GiftIcon } from "@/components/premium/PremiumBits";
import { GiftDialog } from "@/components/premium/PremiumPaywall";
import { CREEM_LIVE, CREEM_ON } from "@/lib/payProvider";
import { creemPortal, creemStatus } from "@/lib/creemBuy";
import { CreemProConfirm } from "@/components/pro/CreemProConfirm";
import { ASSET } from "@/lib/siteAsset";
import { DemoCard } from "@/components/sales/SaleDemos";
import { PayLine, Ticket } from "@/components/sales/SaleWindow";
import { pickOffer } from "@/components/sales/salesCopy";
import { CREEM_TRIAL_DAYS } from "@/lib/creemCore";

type Me = { tier: ProTier; serial: number | null; until: string | null; source: string } | null;
type SubRow = { tier: ProTier; status: string; period_end: string | null; cancel_at: string | null; cancel_url: string | null; update_url: string | null };
// 2026-12-15, Creem: own rows of creem_(test_)subscriptions (RLS), shown like a Paddle subscription.
type CreemSubRow = { status: string; period_end: string | null; paid_until: string | null };
const creemRow = (c: CreemSubRow): SubRow => ({
  tier: "pro",
  status: c.status === "scheduled_cancel" ? "active" : c.status === "unpaid" || c.status === "expired" ? "past_due" : c.status,
  period_end: c.paid_until ?? c.period_end,
  cancel_at: c.status === "scheduled_cancel" ? c.paid_until ?? c.period_end : null,
  cancel_url: null, update_url: null,
});

const P = LIMITS.pro, F = LIMITS.founder, M = PREMIUM_PUBLISH;
const PE = priceLabel("premium", "es"), PRE = priceLabel("pro", "es"), PN = priceLabel("premium", "en"), PRN = priceLabel("pro", "en");

/** A table cell: true = check, false = cross, text = as is. */
type Cell = boolean | string;
type Row = { es: string; en: string; c: [Cell, Cell, Cell, Cell]; founder?: true };

const TABLE: { es: string; en: string; rows: Row[] }[] = [
  { es: "Tu card", en: "Your card", rows: [
    { es: "Foto, nombre, frase y links", en: "Photo, name, tagline and links", c: [true, true, true, true] },
    { es: "Insignia verificada al lado de tu @", en: "Verified badge next to your @", c: [false, true, true, true] },
    { es: "Efectos: holo, glitter, aura, animaciones", en: "Effects: holo, glitter, aura, animations", c: [false, true, true, true] },
    { es: "Stickers en la card", en: "Stickers on the card", c: ["0", String(M.stickers), String(P.stickers), String(F.stickers)] },
  ] },
  { es: "Tu sala", en: "Your space", rows: [
    { es: "Imágenes y GIFs en la sala", en: "Images and GIFs in your space", c: ["0", String(M.images), String(P.images), String(F.images)] },
    { es: "Música y reproductor retro", en: "Music and retro player", c: [false, false, true, true] },
    { es: "Mascotas en la sala", en: "Pets in your space", c: [false, false, true, true] },
    { es: "Mis salas guardadas", en: "Saved spaces", c: [false, false, "3", "5"] },
  ] },
  { es: "Posts", en: "Posts", rows: [
    { es: "Postear, likes, favoritos y muros", en: "Posting, likes, favorites and walls", c: [true, true, true, true] },
    { es: "Diseño de posts: letra, color, globo, animación", en: "Post design: font, color, bubble, animation", c: [false, true, true, true] },
    { es: "Diseños de post guardados", en: "Saved post designs", c: ["0", String(PREMIUM_DESIGNS), String(MAX_PRESETS), String(MAX_PRESETS)] },
    { es: "Cajas, blinkies y mascotas en tus posts", en: "Boxes, blinkies and pets in your posts", c: [false, false, true, true] },
    { es: "Largo máximo de un post", en: "Max post length", c: ["280", "280", String(P.postChars), String(F.postChars)] },
    { es: "Tus posts más arriba en el Feed", en: "Your posts higher in the Feed", c: [false, false, true, true] },
    { es: "Insignia Fundador con tu número", en: "Founder badge with your number", c: [false, false, false, true], founder: true },
  ] },
];

const TXT = {
  es: {
    name: { pro: "Pro", founder: "Fundador" },
    kick: "myland://planes",
    title1: "Tu rincón de internet,", title2: "con brillo propio.",
    sub: "Tu card y tu sala son gratis. Premium las hace brillar con un solo pago. Pro les da más lugar, música y alcance, mes a mes.",
    heroGo: "Ver los planes", heroCmp: "Comparar todo",
    free: { name: "Gratis", price: "0 USD", lead: "Tu card, tu sala y la comunidad. Siempre." },
    prem: { tag: "Pago único · de por vida", per: "una vez", lead: "Lo que hace que tu card sea tuya.",
      perks: ["Insignia verificada al lado de tu @", "Efectos de card: holo, glitter, aura, animaciones", `${M.stickers} stickers en tu card y ${M.images} imágenes en tu sala`, "Posts con tu letra, color, globo y animación", `${PREMIUM_DESIGNS} diseños de post guardados`] },
    pro: { tag: "Mensual · cancelas cuando quieras", per: "al mes", lead: "Para destacarte: más lugar, música y alcance.",
      perks: ["Todo lo de Premium mientras tienes Pro", "Tus posts más arriba en el Feed", `${P.images} imágenes y ${P.stickers} stickers`, "Música, reproductor retro y mascotas en tu sala", `Cajas, blinkies y mascotas en tus posts · posts de ${P.postChars} letras`, "Estudio Pro y Mis salas"] },
    founder: (x: string) => `Fundador · ${x} USD al mes`,
    founderLead: `Todo lo de Pro, ${F.images} imágenes, posts de ${F.postChars} letras e insignia con tu número.`,
    seeFounder: "Ver Fundador", getFounder: "Hacerme Fundador",
    real: "Salas reales hechas en myLand", realSub: "Así se ven cuando alguien se toma su tiempo.",
    compare: "Todo, lado a lado", compareSub: "Lo que trae cada plan.",
    once: "una vez", month: "al mes",
    current: "Tu plan actual", start: "Empezar gratis", buyPrem: "Comprar Premium", buyShort: "Comprar",
    youPrem: "Ya eres Premium", premIncl: "Incluido en tu Pro",
    enter: "Entrar", myCard: "Ir a mi card", gift: "Regalar Premium",
    already: (t: string) => `Ya eres ${t}`,
    ends: (d: string, keep: boolean) => `Se termina el ${d}. No se te va a volver a cobrar.${keep ? " Te quedas con Premium." : ""}`,
    pastDue: "No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro.",
    renews: (d: string) => `Se renueva el ${d}.`,
    trialing: (d: string, x: string) => `Prueba hasta el ${d}. Después, ${x} USD al mes (cancelas cuando quieras).`,
    manual: "Activado a mano.",
    card: "Cambiar tarjeta", cancel: "Cancelar", manage: "Administrar",
    activating: "¡Gracias! Activando tu plan…",
    premDone: "¡Listo! Ya eres Premium: tu insignia y tus efectos ya se ven.",
    slow: "El pago salió bien. Tu plan puede tardar unos minutos en activarse: recarga esta página en un rato.",
    failed: "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo.",
    soon: "Muy pronto", opening: CREEM_ON ? "Abriendo Creem…" : "Abriendo Paddle…", hasPlan: "Ya tienes un plan",
    buy: (n: string) => `Hacerme ${n}`, addPro: "Sumar Pro", startPrem: "Empieza con Premium", tryFree: `Probar ${PRO_TRIAL_DAYS} días gratis`,
    proWithPrem: `Pro viene incluido ${CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS} días con Premium.`,
    change: "¿Quieres cambiar de plan? Cancela el que tienes (sigue hasta el final del mes pago) y después elige el otro.",
    faq: "Preguntas frecuentes",
    faqs: [
      ["¿Premium se paga una sola vez?", "Sí. Premium es un pago único y no se renueva: la insignia, los efectos y lo demás quedan para siempre en tu cuenta."],
      ["¿Pro se renueva solo?", `Sí, Pro es mensual y se renueva cada mes hasta que lo canceles. Si lo empiezas con Premium, los primeros ${CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS} días ya están pagos con esos ${PE} USD; después sigue a ${PRE} USD al mes si no lo cancelas antes.`],
      ["¿Cómo cancelo Pro?", "Desde esta página, con «Administrar» (se abre el portal de Creem). Pro sigue hasta el final del período pago y no se te vuelve a cobrar. Premium no se toca."],
      ["¿Qué pasa con mis cosas si termina Pro?", `Premium tiene lugar para ${M.stickers} stickers y ${M.images} imágenes. Lo que sobra queda guardado aparte 3 días: si vuelves a Pro en ese tiempo, todo vuelve a su lugar.`],
      ["¿Cómo pago?", "En la página segura de Creem, nuestro revendedor oficial: ahí ves los medios de pago de tu país. Si tu banco rechaza la tarjeta, revisa que tenga habilitadas las compras internacionales."],
      ["¿Hay reembolso?", "Sí: 14 días de garantía. Escríbenos y te devolvemos el pago."],
      ["¿El precio incluye impuestos?", "No: según tu país se pueden sumar impuestos, y los ves antes de pagar."],
    ] as [string, string][],
    foot: CREEM_LIVE ? "Vende Creem, nuestro revendedor oficial (lo que compraste antes con Paddle sigue en Paddle) · + impuestos de tu país · 14 días de garantía · Para tener Pro primero necesitas Premium."
      : CREEM_ON ? "MODO DE PRUEBA de Creem: no se cobra ninguna tarjeta real · Para tener Pro primero necesitas Premium."
      : "Pagas con Paddle, nuestro revendedor oficial · + impuestos de tu país · 14 días de garantía · Para tener Pro primero necesitas Premium.",
    refunds: "Reembolsos",
  },
  en: {
    name: { pro: "Pro", founder: "Founder" },
    kick: "myland://plans",
    title1: "Your corner of the internet,", title2: "with its own shine.",
    sub: "Your card and your space are free. Premium makes them shine with one payment. Pro gives them more room, music and reach, month to month.",
    heroGo: "See the plans", heroCmp: "Compare everything",
    free: { name: "Free", price: "$0", lead: "Your card, your space and the community. Always." },
    prem: { tag: "One payment · for life", per: "once", lead: "What makes your card yours.",
      perks: ["Verified badge next to your @", "Card effects: holo, glitter, aura, animations", `${M.stickers} stickers on your card and ${M.images} images in your space`, "Posts with your font, color, bubble and animation", `${PREMIUM_DESIGNS} saved post designs`] },
    pro: { tag: "Monthly · cancel anytime", per: "a month", lead: "To stand out: more room, music and reach.",
      perks: ["Everything in Premium while you have Pro", "Your posts higher in the Feed", `${P.images} images and ${P.stickers} stickers`, "Music, a retro player and pets in your space", `Boxes, blinkies and pets in your posts · ${P.postChars}-character posts`, "Pro Studio and Saved spaces"] },
    founder: (x: string) => `Founder · ${x} USD a month`,
    founderLead: `Everything in Pro, ${F.images} images, ${F.postChars}-character posts and a badge with your number.`,
    seeFounder: "See Founder", getFounder: "Become a Founder",
    real: "Real spaces made on myLand", realSub: "This is how they look when someone takes their time.",
    compare: "Everything, side by side", compareSub: "What each plan brings.",
    once: "once", month: "a month",
    current: "Your current plan", start: "Start for free", buyPrem: "Buy Premium", buyShort: "Buy",
    youPrem: "You're Premium", premIncl: "Included in your Pro",
    enter: "Log in", myCard: "Go to my card", gift: "Gift Premium",
    already: (t: string) => `You're ${t}`,
    ends: (d: string, keep: boolean) => `Ends on ${d}. You won't be charged again.${keep ? " You keep Premium." : ""}`,
    pastDue: "We couldn't charge your renewal. Update your card to keep Pro.",
    renews: (d: string) => `Renews on ${d}.`,
    trialing: (d: string, x: string) => `Trial until ${d}. Then ${x} USD a month (cancel anytime).`,
    manual: "Activated manually.",
    card: "Update card", cancel: "Cancel", manage: "Manage",
    activating: "Thank you! Activating your plan…",
    premDone: "Done! You're Premium: your badge and effects show now.",
    slow: "Your payment went through. Your plan can take a few minutes to activate: reload this page in a bit.",
    failed: "Couldn't open the checkout. Check your connection (or ad blocker) and try again.",
    soon: "Coming soon", opening: CREEM_ON ? "Opening Creem…" : "Opening Paddle…", hasPlan: "You already have a plan",
    buy: (n: string) => `Get ${n}`, addPro: "Add Pro", startPrem: "Start with Premium", tryFree: `Try ${PRO_TRIAL_DAYS} days free`,
    proWithPrem: `Pro comes included for ${CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS} days with Premium.`,
    change: "Want to switch plans? Cancel the one you have (it lasts until the end of the paid month) and then pick the other.",
    faq: "Questions",
    faqs: [
      ["Is Premium a one-time payment?", "Yes. Premium is a single payment and never renews: the badge, the effects and the rest stay on your account forever."],
      ["Does Pro renew automatically?", `Yes, Pro is monthly and renews every month until you cancel. If you start it with Premium, the first ${CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS} days are covered by that $${PN}; after that it continues at $${PRN} a month unless you cancel first.`],
      ["How do I cancel Pro?", "From this page, with «Manage» (Creem's portal opens). Pro lasts until the end of the paid period and you won't be charged again. Premium isn't touched."],
      ["What happens to my things if Pro ends?", `Premium has room for ${M.stickers} stickers and ${M.images} images. The rest is saved aside for 3 days: if you come back to Pro in that time, everything goes back in place.`],
      ["How do I pay?", "On the secure page of Creem, our official reseller: you'll see the payment methods for your country there. If your bank declines the card, check that international purchases are enabled."],
      ["Is there a refund?", "Yes: a 14-day guarantee. Write to us and we'll refund the payment."],
      ["Does the price include taxes?", "No: depending on your country taxes may be added, and you see them before paying."],
    ] as [string, string][],
    foot: CREEM_LIVE ? "Sold by Creem, our official reseller (what you bought earlier with Paddle stays with Paddle) · + your country's taxes · 14-day guarantee · To get Pro you need Premium first."
      : CREEM_ON ? "Creem TEST MODE: no real card is charged · To get Pro you need Premium first."
      : "You pay through Paddle, our official reseller · + your country's taxes · 14-day guarantee · To get Pro you need Premium first.",
    refunds: "Refunds",
  },
};

const BADGE: Record<ProTier, string> = { pro: PRO_BADGE, founder: FOUNDER_BADGE };
const ROOMS = ["raincandy_u", "sorceror", "faexiu", "drakovin", "cloms", "zaid"];

const fmtDate = (s: string | null, lang: Lang) => (s ? new Date(s).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : "");

function Check({ on }: { on: boolean }) {
  return on ? <i className="sd-yes" aria-label="Sí" /> : <i className="sd-no" aria-label="No" />;
}

export function ProPricing() {
  const sb = useRef(createClient()).current;
  const lang = useLang();
  const es = lang === "es";
  const t = TXT[lang];
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [me, setMe] = useState<Me>(null);
  const [premium, setPremium] = useState(false);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [busy, setBusy] = useState<ProTier | "premium" | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [msg, setMsg] = useState<"" | "slow" | "failed" | "premDone">("");
  const [gifting, setGifting] = useState(false);
  const [trialOk, setTrialOk] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const from = useRef("pro_page");
  const wantPro = useRef(false);

  const refresh = useCallback(async (u: User) => {
    const [m, s, pr] = await Promise.all([
      sb.from("pro_members").select("tier, serial, until, source").eq("user_id", u.id).maybeSingle(),
      CREEM_ON
        ? sb.from(CREEM_LIVE ? "creem_subscriptions" : "creem_test_subscriptions").select("status, period_end, paid_until").order("updated_at", { ascending: false })
          .then(r => ({ data: ((r.data as CreemSubRow[] | null) ?? []).map(creemRow) }))
        : sb.from("paddle_subscriptions").select("tier, status, period_end, cancel_at, cancel_url, update_url").order("updated_at", { ascending: false }),
      sb.from("premium_members").select("revoked_at").eq("user_id", u.id).maybeSingle(),
    ]);
    const row = m.data as Me;
    const active = row && (!row.until || new Date(row.until) > new Date()) ? row : null;
    setMe(active);
    const prem = !!pr.data && !(pr.data as { revoked_at: string | null }).revoked_at;
    setPremium(prem);
    const subRows = (s.data as SubRow[] | null) ?? [];
    setSubs(subRows);
    // Creem: trialOk = puede comprar el bundle (Premium + 30 días de Pro en un checkout).
    setTrialOk(CREEM_ON ? (await creemStatus()).bundle_ok : await proTrialFor(u.id).catch(() => false));
    setLoaded(true);
    // Viene de un paywall de Pro (?plan=pro) y ya es Premium: abre la confirmación de Pro una vez.
    if (wantPro.current && CREEM_ON) {
      wantPro.current = false;
      const live = subRows.some(r => r.status === "active" || r.status === "trialing" || r.status === "past_due");
      if (prem && !active && !live) setConfirm(true);
    }
    return active;
  }, [sb]);

  useEffect(() => {
    let alive = true;
    try {
      const q = new URLSearchParams(window.location.search);
      from.current = q.get("from")?.slice(0, 32) || "pro_page";
      wantPro.current = q.get("plan") === "pro";
    } catch { /* sin URL */ }
    sessionUser(sb).then(u => { if (!alive) return; setUser(u); if (u) void refresh(u); else setLoaded(true); }).catch(() => { if (alive) { setUser(null); setLoaded(true); } });
    return () => { alive = false; };
  }, [sb, refresh]);

  // Creem: back from Creem's payment page (?creem=premium|pro). Wait for the webhook.
  useEffect(() => {
    if (!CREEM_ON || !user) return;
    let back: string | null = null;
    try { back = new URLSearchParams(window.location.search).get("creem"); } catch { /* sin URL */ }
    if (!back) return;
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* da igual */ }
    let alive = true;
    void (async () => {
      setWaiting(true);
      for (let i = 0; i < 30 && alive; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const st = await creemStatus();
        if (back === "premium" ? st.premium : st.pro) {
          await refresh(user).catch(() => null);
          if (!alive) return;
          setWaiting(false);
          if (back === "premium") { setMsg("premDone"); void loadMyPro(true); track("checkout_done", { plan: back, from: from.current, provider: CREEM_LIVE ? "creem" : "creem_test" }); }
          else track("checkout_done", { plan: back, from: from.current, provider: CREEM_LIVE ? "creem" : "creem_test" });
          return;
        }
      }
      if (alive) { setWaiting(false); setMsg("slow"); }
    })();
    return () => { alive = false; };
  }, [user, refresh]);

  // After paying Pro with Paddle: poll until pro_members shows it (max ~1 min).
  const waitForPro = useCallback(async (u: User) => {
    setWaiting(true);
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 2000));
      if (await refresh(u).catch(() => null)) { setWaiting(false); return; }
    }
    setWaiting(false);
    setMsg("slow");
  }, [refresh]);

  const buy = async (tier: ProTier) => {
    if (!user) { window.location.href = `/login?mode=login&next=${encodeURIComponent("/pro")}`; return; }
    // Pro and Fundador build on Premium: without it, the button buys Premium (with the free days of Pro).
    if (!premium && !me) { void buyPrem(); return; }
    // Creem: Pro alone, for who is already Premium (Fundador stays on Paddle); the dialog says what is charged.
    if (CREEM_ON) { if (tier === "pro") setConfirm(true); return; }
    const trial = tier === "pro" && trialOk;
    setMsg(""); setBusy(tier);
    try {
      const Pd = await loadPaddle(e => {
        if (e.name === "checkout.completed") { track("checkout_done", { plan: tier, from: from.current }); void waitForPro(user); }
      });
      track("checkout_open", { plan: tier, from: from.current, trial });
      openCheckout(Pd, tier, { id: user.id, email: user.email }, lang, undefined, trial);
    } catch {
      setMsg("failed");
    } finally {
      setBusy(null);
    }
  };

  const buyPrem = async () => {
    if (!user) { window.location.href = `/login?mode=login&next=${encodeURIComponent("/pro")}`; return; }
    setMsg(""); setBusy("premium");
    const r: BuyResult = await buyPremium({ from: from.current, lang, onPaid: () => { setBusy(null); setWaiting(true); } });
    setBusy(null); setWaiting(false);
    if (r.kind === "premium") { setPremium(true); setMsg("premDone"); void loadMyPro(true); if (user) void refresh(user); }
    else if (r.kind === "slow" || r.kind === "failed") setMsg(r.kind);
  };

  const live = subs.find(s => s.status === "active" || s.status === "trialing" || s.status === "past_due");
  const hasSub = !!live;
  const open = CREEM_ON || !!PADDLE_TOKEN;
  const isPrem = premium || !!me;
  // The bundle / free days of Pro show only to who can still get them (and to who isn't signed in yet).
  const trialShown = CREEM_ON ? !isPrem && (user === null || trialOk) : PRO_TRIAL_ON && (user === null || trialOk);
  const proDisabled = !open || user === undefined || (!!user && (hasSub || !!me || busy !== null || waiting));
  const premDisabled = !open || user === undefined || isPrem || busy !== null || waiting;
  const proLabel = (tier: ProTier) => {
    const name = t.name[tier];
    return me?.tier === tier ? t.current : !open ? t.soon : busy === tier ? t.opening : user && (hasSub || me) ? t.hasPlan
      : !isPrem && tier === "pro" ? t.startPrem : tier === "founder" ? t.getFounder : trialShown && isPrem ? t.tryFree : CREEM_ON ? t.addPro : t.buy(name);
  };
  const premLabel = me ? t.premIncl : premium ? t.youPrem : !open ? t.soon : busy === "premium" ? t.opening : t.buyPrem;
  // Los tickets: lo que cobra cada botón para esta cuenta.
  const premOffer = pickOffer("premium", { open, premium: isPrem, pro: !!me, bundle: trialShown });
  const proOffer = pickOffer("pro", { open, premium: isPrem, pro: !!me, bundle: trialShown });
  const premPrice = priceLabel("premium", lang), proPrice = priceLabel("pro", lang);
  const money = (x: string) => (es ? `${x} USD` : `$${x}`);

  return (
    <main className={"ml-pro2"} data-no-i18n lang={lang}>
      <style>{CSS}</style>
      <header className="p2-top">
        <a href="/" className="p2-brand">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/app/icon-192.png" alt="" width={28} height={28} />myLand</a>
        <div className="p2-topr">
          <LangSwitch lang={lang} />
          {user ? <a href="/dashboard" className="p2-pill">{t.myCard}</a> : user === null ? <a href="/login?mode=login&next=%2Fpro" className="p2-pill">{t.enter}</a> : null}
        </div>
      </header>

      <section className="p2-hero">
        <div className="p2-hero__txt">
          <p className="p2-kick">{t.kick}</p>
          <h1>{t.title1} <em>{t.title2}</em></h1>
          <p className="p2-hero__sub">{t.sub}</p>
          <div className="p2-hero__acts">
            <a className="ml-sale__go p2-hero__go" href="#planes">{t.heroGo}</a>
            <a className="p2-link" href="#comparar">{t.heroCmp}</a>
          </div>
        </div>
        <div className="p2-hero__art" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="p2-pol p2-pol--a" src={`${ASSET}/landing/explorar/raincandy_u.webp`} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="p2-pol p2-pol--b" src={`${ASSET}/landing/explorar/sorceror.webp`} alt="" />
          <div className="p2-hero__card"><DemoCard fx stickers={3} /></div>
          <span className="sd-chip p2-chip1">holo · glitter</span>
          <span className="sd-chip sd-chip--pink p2-chip2">{es ? "insignia verificada" : "verified badge"}</span>
        </div>
      </section>

      {me && (
        <div className="p2-status" role="status">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BADGE[me.tier]} alt="" width={28} height={28} />
          <div>
            <strong>{t.already(me.tier === "founder" ? `${t.name.founder} ${serialLabel(me.serial)}` : t.name.pro)}</strong>
            {live?.status === "trialing" && !live.cancel_at ? <span>{t.trialing(fmtDate(live.period_end, lang), priceLabel(live.tier, lang))}</span>
              : live?.cancel_at ? <span>{t.ends(fmtDate(live.cancel_at, lang), premium)}</span>
              : live?.status === "past_due" ? <span>{t.pastDue}</span>
              : live?.period_end ? <span>{t.renews(fmtDate(live.period_end, lang))}</span>
              : me.source === "manual" ? <span>{t.manual}</span> : null}
          </div>
          {live && CREEM_ON && (
            <div className="p2-manage">
              <button type="button" className="p2-link" onClick={() => { void creemPortal().then(ok => { if (!ok) setMsg("failed"); }); }}>{t.manage}</button>
            </div>
          )}
          {live && !CREEM_ON && (
            <div className="p2-manage">
              {live.update_url && <a className="p2-link" href={live.update_url} target="_blank" rel="noopener noreferrer">{t.card}</a>}
              {live.cancel_url && !live.cancel_at && <a className="p2-link" href={live.cancel_url} target="_blank" rel="noopener noreferrer">{t.cancel}</a>}
            </div>
          )}
        </div>
      )}
      {waiting && <div className="p2-status" role="status"><span className="p2-spin" aria-hidden /><div><strong>{t.activating}</strong></div></div>}
      {msg && <div className={`p2-status${msg === "premDone" ? " p2-status--ok" : " p2-status--warn"}`} role={msg === "premDone" ? "status" : "alert"}>{t[msg]}</div>}

      <section className="p2-plans" id="planes">
        <article className="p2-plan p2-plan--prem">
          <div className="p2-plan__bar"><span className="ml-sale__dots" aria-hidden><i /><i /><i /></span><span>premium.exe</span></div>
          <div className="p2-plan__in">
            <p className="p2-tag">{t.prem.tag}</p>
            <h2><PremiumBadge size={30} title={null} /> Premium</h2>
            <p className="p2-price"><b>{money(premPrice)}</b><span>{t.prem.per}</span></p>
            <p className="p2-lead">{t.prem.lead}</p>
            <ul className="ml-sale__perks">{t.prem.perks.map(x => <li key={x}>{x}</li>)}</ul>
            {loaded && !isPrem && <Ticket offer={premOffer} lang={lang} />}
            <div className="p2-row">
              <button type="button" className="ml-sale__go" disabled={premDisabled} onClick={buyPrem}>
                {!isPrem && open && busy !== "premium" && premOffer === "bundle" ? (es ? `Empezar por ${premPrice} USD` : `Start for $${premPrice}`) : premLabel}
              </button>
              {!CREEM_ON && <button type="button" className="p2-giftbtn" aria-label={t.gift} title={t.gift} disabled={!open}
                onClick={() => { if (!user) { window.location.href = "/login?mode=login&next=%2Fpro"; return; } track("paywall_open", { plan: "premium", from: "pro_gift" }); setGifting(true); }}>
                <GiftIcon size={20} />
              </button>}
            </div>
            {!isPrem && <PayLine lang={lang} />}
          </div>
        </article>

        <article className="p2-plan">
          <div className="p2-plan__bar"><span className="ml-sale__dots" aria-hidden><i /><i /><i /></span><span>pro.exe</span></div>
          <div className="p2-plan__in">
            <p className="p2-tag p2-tag--dim">{t.pro.tag}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <h2><img src={PRO_BADGE} alt="" width={30} height={30} /> Pro</h2>
            <p className="p2-price"><b>{money(proPrice)}</b><span>{t.pro.per}</span></p>
            <p className="p2-lead">{t.pro.lead}</p>
            <ul className="ml-sale__perks">{t.pro.perks.map(x => <li key={x}>{x}</li>)}</ul>
            {loaded && !me && !hasSub && (proOffer === "bundle"
              ? <p className="p2-note">{t.proWithPrem}</p>
              : <Ticket offer={proOffer} lang={lang} />)}
            <button type="button" className="ml-sale__go p2-go--alt" disabled={proDisabled} onClick={() => buy("pro")}>{proLabel("pro")}</button>
            {isPrem && !me && !hasSub && <PayLine lang={lang} />}
          </div>
        </article>
      </section>

      <section className="p2-free">
        <b>{t.free.name} · {t.free.price}</b>
        <span>{t.free.lead}</span>
        <a className="p2-link" href={user ? "/dashboard" : "/login?mode=register"}>{user && !isPrem ? t.current : t.start}</a>
      </section>

      {!CREEM_ON && <section className="p2-founder" id="fundador">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FOUNDER_BADGE} alt="" width={42} height={42} />
        <div><b>{t.founder(priceLabel("founder", lang))}</b><span>{t.founderLead}</span></div>
        <button type="button" className="ml-sale__go p2-go--gold" disabled={proDisabled} onClick={() => buy("founder")}>
          {me?.tier === "founder" ? t.current : open && !(user && (hasSub || me)) && busy !== "founder" ? t.seeFounder : proLabel("founder")}
        </button>
      </section>}

      {hasSub && <p className="p2-small">{t.change}</p>}

      <section className="p2-real" aria-labelledby="p2-real-h">
        <div className="p2-sec__head"><h2 id="p2-real-h">{t.real}</h2><p>{t.realSub}</p></div>
        <div className="p2-real__grid">
          {ROOMS.map(h => (
            <a key={h} href={`/${h}`} className="p2-real__item">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${ASSET}/landing/explorar/${h}.webp`} alt={es ? `Sala de @${h} en myLand` : `@${h}'s space on myLand`} loading="lazy" />
              <span>@{h}</span>
            </a>
          ))}
        </div>
      </section>

      <section className="p2-cmp" id="comparar" aria-labelledby="p2-cmp-h">
        <div className="p2-sec__head"><h2 id="p2-cmp-h">{t.compare}</h2><p>{t.compareSub}</p></div>
        <div className="p2-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col"><span className="p2-sr">{es ? "Función" : "Feature"}</span></th>
                <th scope="col">{t.free.name}<small>{t.free.price}</small></th>
                <th scope="col" className="hl"><span className="p2-th"><PremiumBadge size={15} title={null} /> Premium</span><small>{money(premPrice)} {t.once}</small></th>
                <th scope="col">Pro<small>{money(proPrice)} {t.month}</small></th>
                {!CREEM_ON && <th scope="col">{t.name.founder}<small>{money(priceLabel("founder", lang))} {t.month}</small></th>}
              </tr>
            </thead>
            {TABLE.map(g => (
              <tbody key={g.es}>
                <tr className="p2-grp"><th scope="rowgroup" colSpan={CREEM_ON ? 4 : 5}>{g[lang]}</th></tr>
                {g.rows.filter(r => !(CREEM_ON && r.founder)).map(r => (
                  <tr key={r.es}>
                    <th scope="row">{r[lang]}</th>
                    {(CREEM_ON ? r.c.slice(0, 3) : r.c).map((c, k) => (
                      <td key={k} className={k === 1 ? "hl" : undefined}>{typeof c === "boolean" ? <Check on={c} /> : <span className="sd-val">{c}</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <section className="p2-faq" aria-labelledby="p2-faq-h">
        <div className="p2-sec__head"><h2 id="p2-faq-h">{t.faq}</h2></div>
        <div className="p2-faq__list">
          {t.faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <p className="p2-foot">{t.foot} <a href="/reembolsos">{t.refunds}</a></p>
      <LegalLinks lang={lang} />
      {gifting && <GiftDialog from="pro_page" onClose={() => setGifting(false)} />}
      {confirm && <CreemProConfirm lang={lang} from={from.current} onClose={() => setConfirm(false)} />}
    </main>
  );
}

/* 2026-12-17: identidad de ventas (variables en src/styles/sales.css, clase .ml-pro2). */
const CSS = `
.ml-pro2{min-height:100dvh;padding:0 22px 48px;background:radial-gradient(rgba(212,240,196,.07) 1px,transparent 1.4px) 0 0/18px 18px,var(--s-bg)}
.ml-pro2 a{color:inherit}
.ml-pro2 a.ml-sale__go{color:#0a0a0c;text-decoration:none}
.p2-top{max-width:1160px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;padding:18px 0;gap:12px}
.p2-brand{display:flex;align-items:center;gap:9px;font:700 19px var(--s-sans);text-decoration:none;letter-spacing:-.03em}
.p2-brand img{border-radius:7px}
.p2-topr{display:flex;align-items:center;gap:10px}
.p2-pill{height:34px;display:inline-flex;align-items:center;padding:0 14px;border-radius:8px;text-decoration:none;font:600 13.5px var(--s-sans);border:1px solid var(--s-line);background:var(--s-bg2)}
.ml-pro2 [aria-pressed]{color:inherit}
.p2-kick{margin:0 0 14px;font:400 12px var(--s-mono);letter-spacing:.08em;color:var(--s-pink)}
.p2-hero{max-width:1160px;margin:26px auto 40px;display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center}
.p2-hero h1{margin:0;font:500 clamp(40px,5.6vw,72px)/.98 var(--s-serif);letter-spacing:-.03em;text-wrap:balance}
.p2-hero h1 em{color:var(--s-green)}
.p2-hero__sub{margin:18px 0 0;max-width:520px;font-size:17px;color:var(--s-dim);text-wrap:pretty}
.p2-hero__acts{display:flex;align-items:center;gap:20px;margin-top:28px;flex-wrap:wrap}
.p2-hero__go{width:auto;padding:0 26px}
.p2-link{border:0;background:none;padding:0;cursor:pointer;font:600 14.5px var(--s-sans);color:var(--s-green);text-decoration:underline;text-decoration-color:rgba(212,240,196,.35);text-underline-offset:4px}
.p2-hero__art{position:relative;height:420px}
.p2-hero__card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(1.15)}
.p2-pol{position:absolute;width:62%;border-radius:4px;border:6px solid #f3f1ec;border-bottom-width:22px;box-shadow:0 30px 60px -20px rgba(0,0,0,.9);object-fit:cover;aspect-ratio:16/10}
.p2-pol--a{left:-4%;top:4%;transform:rotate(-7deg)}
.p2-pol--b{right:-4%;bottom:2%;transform:rotate(6deg)}
.p2-chip1{left:6%;bottom:22%}
.p2-chip2{right:4%;top:14%}
.p2-status{max-width:1160px;margin:0 auto 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 16px;font-size:14px;border-radius:10px;background:var(--s-bg2);border:1px solid var(--s-line2)}
.p2-status div{display:flex;flex-direction:column;gap:2px}
.p2-status span{color:var(--s-dim)}
.p2-status--warn{border-color:rgba(255,64,141,.55)}
.p2-status--ok{border-color:rgba(212,240,196,.55)}
.p2-manage{margin-left:auto;display:flex;gap:14px}
.p2-spin{width:18px;height:18px;border-radius:50%;border:2px solid rgba(212,240,196,.3);border-top-color:var(--s-green);animation:p2spin .8s linear infinite}
@keyframes p2spin{to{transform:rotate(360deg)}}
.p2-plans{max-width:1160px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:start}
.p2-plan{border-radius:14px;background:var(--s-bg);border:1px solid var(--s-line2);overflow:hidden;box-shadow:0 30px 70px -40px rgba(0,0,0,.9)}
.p2-plan--prem{border-color:rgba(212,240,196,.45);box-shadow:6px 6px 0 var(--s-pink),0 30px 70px -40px rgba(0,0,0,.9)}
.p2-plan__bar{height:34px;display:flex;align-items:center;gap:12px;padding:0 14px;border-bottom:1px solid var(--s-line2);background:linear-gradient(180deg,#16161a,#101013);font:400 11.5px var(--s-mono);color:var(--s-faint)}
.p2-plan__in{padding:26px 26px 22px}
.p2-tag{margin:0 0 10px;font:700 11px var(--s-mono);letter-spacing:.12em;text-transform:uppercase;color:var(--s-green)}
.p2-tag--dim{color:var(--s-faint)}
.p2-plan h2{display:flex;align-items:center;gap:10px;margin:0;font:500 34px var(--s-serif);letter-spacing:-.02em}
.p2-plan h2 img{border-radius:6px}
.p2-price{display:flex;align-items:baseline;gap:10px;margin:14px 0 4px}
.p2-price b{font:700 44px var(--s-sans);letter-spacing:-.04em}
.p2-price span{font:400 12px var(--s-mono);color:var(--s-faint);text-transform:uppercase;letter-spacing:.08em}
.p2-lead{margin:0;color:var(--s-dim)}
.p2-plan .ml-sale__perks{margin-bottom:4px}
.p2-plan .ml-sale__go{margin-top:18px}
.p2-row{display:flex;gap:10px;align-items:flex-end}
.p2-giftbtn{flex:none;width:52px;height:52px;border-radius:10px;border:1px solid var(--s-line);background:var(--s-bg2);color:var(--s-green);display:grid;place-items:center;cursor:pointer}
.p2-go--alt{background:var(--s-ink);box-shadow:4px 4px 0 rgba(212,240,196,.5)}
.p2-go--alt:hover{box-shadow:5px 5px 0 rgba(212,240,196,.6)}
.p2-go--gold{flex:none;width:auto;min-height:44px;background:#ffd36b;box-shadow:4px 4px 0 var(--s-pink)}
.p2-note{margin:18px 0 0;padding:10px 12px;border-radius:8px;border:1px dashed rgba(212,240,196,.35);font-size:13.5px;color:var(--s-green)}
.p2-free{max-width:1160px;margin:22px auto 0;display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:16px 20px;border-radius:12px;border:1px solid var(--s-line2);background:var(--s-bg2)}
.p2-free b{font:700 15px var(--s-sans)}
.p2-free span{flex:1;color:var(--s-dim);min-width:200px}
.p2-founder{max-width:1160px;margin:16px auto 0;display:flex;align-items:center;gap:16px;padding:14px 20px;border-radius:12px;border:1px solid rgba(255,211,107,.35);background:var(--s-bg2)}
.p2-founder div{flex:1;display:flex;flex-direction:column;gap:2px}
.p2-founder span{color:var(--s-dim);font-size:14px}
.p2-small{max-width:1160px;margin:14px auto 0;font-size:13px;color:var(--s-dim);text-align:center}
.p2-sec__head{text-align:center;margin-bottom:22px}
.p2-sec__head h2{margin:0;font:500 clamp(30px,3.6vw,44px)/1.05 var(--s-serif);letter-spacing:-.02em}
.p2-sec__head p{margin:8px 0 0;color:var(--s-dim)}
.p2-real{max-width:1160px;margin:80px auto 0}
.p2-real__grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.p2-real__item{position:relative;display:block;border-radius:10px;overflow:hidden;border:1px solid var(--s-line2);text-decoration:none;background:var(--s-bg2)}
.p2-real__item img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;transition:transform .4s ease}
.p2-real__item:hover img{transform:scale(1.03)}
.p2-real__item span{position:absolute;left:10px;bottom:10px;padding:4px 8px;border-radius:6px;font:700 11.5px var(--s-mono);background:rgba(10,10,12,.85);color:var(--s-green)}
.p2-cmp{max-width:1000px;margin:80px auto 0}
.p2-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--s-line2);border-radius:12px;background:var(--s-bg)}
.ml-pro2 table{width:100%;min-width:560px;border-collapse:collapse;text-align:center;font-size:14.5px}
.ml-pro2 thead th{padding:16px 8px 14px;font:700 11px var(--s-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--s-dim);vertical-align:bottom}
.ml-pro2 thead th small{display:block;margin-top:4px;font:700 13px var(--s-sans);letter-spacing:0;text-transform:none;color:var(--s-ink)}
.ml-pro2 thead th.hl{color:var(--s-green);box-shadow:inset 0 2px 0 var(--s-green)}
.p2-th{display:inline-flex;align-items:center;gap:6px}
.ml-pro2 th[scope=row]{text-align:left;font-weight:450;padding:13px 16px;width:44%}
.ml-pro2 tbody tr{border-top:1px solid var(--s-line2)}
.ml-pro2 td{padding:12px 8px}
.ml-pro2 .hl{background:rgba(212,240,196,.06)}
.p2-grp th{text-align:left;padding:20px 16px 8px!important;font:700 11px var(--s-mono)!important;letter-spacing:.12em;text-transform:uppercase;color:var(--s-pink)!important;background:none!important}
.p2-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.p2-faq{max-width:760px;margin:80px auto 0}
.p2-faq__list{display:grid;gap:10px}
.p2-faq details{border:1px solid var(--s-line2);border-radius:10px;background:var(--s-bg2)}
.p2-faq summary{cursor:pointer;list-style:none;padding:16px 46px 16px 18px;font:600 15.5px var(--s-sans);position:relative}
.p2-faq summary::-webkit-details-marker{display:none}
.p2-faq summary::after{content:"+";position:absolute;right:18px;top:50%;transform:translateY(-50%);font:400 20px var(--s-mono);color:var(--s-green)}
.p2-faq details[open] summary::after{content:"−"}
.p2-faq details p{margin:0;padding:0 18px 16px;color:var(--s-dim)}
.p2-foot{max-width:1000px;margin:44px auto 0;text-align:center;font:400 11.5px/1.6 var(--s-mono);color:var(--s-faint)}
.p2-foot a{color:var(--s-green)}
@media (max-width:900px){
  .ml-pro2{padding:0 14px 36px}
  .p2-hero{grid-template-columns:1fr;gap:10px;margin:8px auto 26px}
  .p2-hero__art{height:300px;order:-1}
  .p2-hero__card{transform:translate(-50%,-50%) scale(.92)}
  .p2-pol{width:58%}
  .p2-hero__sub{font-size:15.5px}
  .p2-plans{grid-template-columns:1fr}
  .p2-plan__in{padding:22px 18px 18px}
  .p2-price b{font-size:38px}
  .p2-real{margin-top:56px}
  .p2-real__grid{grid-template-columns:repeat(2,1fr);gap:10px}
  .p2-cmp,.p2-faq{margin-top:56px}
  .p2-founder{flex-wrap:wrap}
}
@media (max-width:600px){
  .ml-pro2 table{min-width:0;font-size:12.5px;table-layout:fixed}
  .ml-pro2 th[scope=row]{width:40%;padding:11px 6px 11px 10px}
  .ml-pro2 td{padding:10px 2px}
  .ml-pro2 thead th{padding:12px 2px 10px;font-size:10px}
  .ml-pro2 thead th small{font-size:11px}
  .p2-th svg{display:none}
}
`;
