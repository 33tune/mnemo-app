"use client";
/**
 * /store (2026-12-29, antes /pro): la tienda. Premium (pago único, de por vida) y Pro (mensual), en español e inglés.
 * 2026-11-30 Pro/Fundador (Paddle) · 2026-12-10 Premium · 2026-12-16 Creem (bundle: 4,99 hoy = Premium + 30 días de Pro).
 * 2026-12-19 (v4, «tabla de planes» como las hojas de comisiones de los artistas): a donde llevan todos los
 * paywalls (?from=motivo&plan=premium|pro&back=ruta).
 *  - 2026-12-29: la pared de un local de coleccionables (StoreParts, store.css). Cada plan, un paquete colgado con el @ de quien mira y su insignia
 *    puesta, la lista de lo que trae y el precio en el riel; abajo, un botón según el estado real de la cuenta (pickOffer). El destacado sale de la
 *    URL o del paywall. Celular: pestañas con los tres planes y su precio, un paquete a la vez y la compra fija abajo.
 *  - Después: la vitrina para probar (PlanShowcase), Fundador (FounderCard, ?plan=fundador|founder), comparativa, regalo, garantía y preguntas.
 *  - Al volver de Creem, «Volver» lleva a donde se abrió el pago (PAY_BACK_KEY).
 * La compra no cambió: el webhook da el plan; esta página abre el checkout y espera a que la base lo diga.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { PRO_BADGE, FOUNDER_BADGE, LIMITS, serialLabel, type ProTier } from "@/lib/proCore";
import { PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { PADDLE_TOKEN, PRO_TRIAL_ON, loadPaddle, openCheckout } from "@/lib/paddle";
import { buyPremium, proTrialFor, type BuyResult } from "@/lib/premiumBuy";
import { loadMyPro } from "@/lib/pro";
import { track } from "@/lib/track";
import { useLang } from "@/lib/i18n/useLang";
import { setLang, type Lang } from "@/lib/i18n/lang";
import { LegalLinks } from "@/components/site/LegalPage";
import { GiftDialog } from "@/components/premium/PremiumPaywall";
import { CREEM_LIVE, CREEM_ON, FOUNDER_ON, premiumUsd, premiumWasUsd } from "@/lib/payProvider";
import { creemCheckout, creemPortal, creemStatus, founderStatus } from "@/lib/creemBuy";
import { CloseGlyph, PAY_BACK_KEY, saleNums, salePrices } from "@/components/sales/SaleWindow";
import { PlanShowcase } from "@/components/pro/PlanShowcase";
import { pickOffer, plainTitle, safeBack, saleCopy, type SalePlan } from "@/components/sales/salesCopy";
import { Fox, PerkIcon } from "@/components/sales/Fox";
import { Marked } from "@/components/sales/SaleWindow";
import { GiftSection } from "@/components/sales/PremiumGift";
import { GIFT_ON } from "@/lib/premiumGift";
import { XMAS_END, isXmas, type FounderStatus } from "@/lib/creemCore";
import { FounderCard, founderCta } from "@/components/pro/FounderCard";
import { Blister, PriceLabel, Px, StoreButton, packRows, useLeft, type Toy } from "@/components/pro/StoreParts";
import { wallCard } from "@/lib/wallAuthors";
import type { ProfileCardData } from "@/types";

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

type Msg = "" | "slow" | "failed" | "premDone" | "proDone" | "founderDone";

/** Estado forzado para la vista previa (/dev/ventas): la misma página sin leer la base. */
export interface ProPagePreview { signedIn: boolean; premium: boolean; pro: boolean; bundle: boolean; from?: string; plan?: SalePlan; msg?: Msg; gift?: boolean; founder?: FounderStatus; founderOpen?: boolean; wantFounder?: boolean; card?: ProfileCardData }

const PROVIDER = CREEM_ON ? "Creem" : "Paddle";

function txt(lang: Lang) {
  const es = lang === "es";
  const p = salePrices(lang);
  const usd = (x: string) => (es ? `${x} USD` : `$${x}`);
  return {
    usd,
    jump: ["Premium", "Pro", es ? "Fundador" : "Founder"],
    enter: es ? "Entrar" : "Log in", myCard: es ? "Ir a mi card" : "Go to my card", back: es ? "Volver" : "Back",
    heroTitle: es ? "Ponle *brillo* a tu card" : "Make your card *shine*",
    heroSub: es ? "Usar myLand es gratis, siempre. Esto es para que tu card se destaque." : "Using myLand is free, always. This is to make your card stand out.",
    plans: es ? "Planes" : "Plans", badges: es ? "Insignias" : "Badges",
    giftNav: es ? "Regalar" : "Gift",
    promo: es ? `Una semana más: Premium a ${usd(p.premium)}` : `One more week: Premium at ${usd(p.premium)}`,
    promoEnds: (l: string) => (es ? `Vuelve a ${p.was} en ${l}` : `Back to ${p.was} in ${l}`),
    founderSub: es ? "Tu nombre en dorado, con corona" : "Your name in gold, with a crown",
    safeTitle: es ? "14 días para arrepentirte" : "14 days to change your mind",
    safeText: es ? "Pruébalo en tu card. Si no te convence, escríbenos y te devolvemos el pago." : "Try it on your card. If it's not for you, write to us and we'll refund the payment.",
    cameFor: es ? "Lo que buscabas:" : "What you wanted:",
    premName: "Premium", proName: "Pro",
    once: es ? "una sola vez" : "one time",
    month: es ? "al mes" : "a month",
    sought: es ? "lo que buscabas" : "what you wanted",
    ctaPremium: es ? "Obtener Premium" : "Get Premium",
    ctaPremiumSub: (bundle: boolean) => (bundle ? (es ? `Un solo pago · con ${p.days} días de Pro gratis` : `One payment · with ${p.days} days of Pro free`) : (es ? "Un solo pago, para siempre" : "One payment, forever")),
    ctaTrial: es ? `Probar Pro ${p.days} días gratis` : `Try Pro free for ${p.days} days`,
    ctaTrialSub: es ? `Con Premium · hoy pagas ${usd(p.premium)}` : `With Premium · you pay ${usd(p.premium)} today`,
    ctaPro: es ? `Suscribirme a Pro · ${usd(p.pro)}/mes` : `Subscribe to Pro · ${usd(p.pro)}/mo`,
    ctaProShort: es ? "Suscribirme a Pro" : "Subscribe to Pro",
    ctaProSub: es ? "Cancelas cuando quieras y Premium queda" : "Cancel anytime and Premium stays",
    needPrem: es ? "Pro se suma a Premium: primero Premium, después Pro cuando quieras." : "Pro builds on Premium: get Premium first, then Pro whenever you want.",
    owned: es ? "Ya es tuyo" : "Already yours",
    barSub: (k: SalePlan) => (k === "pro" ? (es ? `Hoy ${usd(p.premium)} + impuestos. Después, ${usd(p.pro)}/mes` : `${usd(p.premium)} + taxes today. Then ${usd(p.pro)}/mo`) : es ? `+ impuestos · ${p.days} días de Pro gratis, después ${usd(p.pro)}/mes` : `+ taxes · ${p.days} days of Pro free, then ${usd(p.pro)}/mo`),
    trialTerms: es ? `Después de los ${p.days} días, Pro sale ${usd(p.pro)}/mes si no lo cancelas. Premium queda siempre.` : `After ${p.days} days, Pro is ${usd(p.pro)}/mo unless you cancel. Premium stays forever.`,
    tax: es ? "Se suman los impuestos de tu país." : "Your country's taxes are added.",
    pick: es ? "Elige un plan" : "Pick a plan",
    already: (t: string) => (es ? `Ya eres ${t}` : `You're ${t}`),
    ends: (d: string, keep: boolean) => (es ? `Se termina el ${d}. No se te va a volver a cobrar.${keep ? " Te quedas con Premium." : ""}` : `Ends on ${d}. You won't be charged again.${keep ? " You keep Premium." : ""}`),
    pastDue: es ? "No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro." : "We couldn't charge your renewal. Update your card to keep Pro.",
    renews: (d: string) => (es ? `Se renueva el ${d}.` : `Renews on ${d}.`),
    trialing: (d: string) => (es ? `Prueba hasta el ${d}. Después, ${usd(p.pro)} al mes si no lo cancelas.` : `Trial until ${d}. Then ${usd(p.pro)} a month unless you cancel.`),
    manual: es ? "Activado a mano." : "Activated manually.",
    manage: es ? "Administrar" : "Manage", card: es ? "Cambiar tarjeta" : "Update card", cancel: es ? "Cancelar" : "Cancel",
    activating: es ? "¡Gracias! Activando tu plan…" : "Thank you! Activating your plan…",
    premDone: [es ? "¡Ya eres *Premium*!" : "You're *Premium*!", es ? "Tu insignia y tus efectos ya se ven en tu card." : "Your badge and effects already show on your card."],
    proDone: [es ? "¡Ya eres *Pro*!" : "You're *Pro*!", es ? "Música, mascotas y más lugar ya están desbloqueados." : "Music, pets and more room are unlocked."],
    founderDone: (n: number | null) => [es ? `¡Eres *Fundador${n ? ` ${serialLabel(n)}` : ""}*!` : `You're *Founder${n ? ` ${serialLabel(n)}` : ""}*!`, es ? "Tu nombre ya sale en dorado, con la corona, y tus posts tienen borde de oro." : "Your name is now gold, with the crown, and your posts have a gold border."],
    slow: es ? "El pago salió bien. Tu plan puede tardar unos minutos en activarse: recarga esta página en un rato." : "Your payment went through. Your plan can take a few minutes to activate: reload this page in a bit.",
    failed: es ? "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo." : "Couldn't open the checkout. Check your connection (or ad blocker) and try again.",
    opening: es ? `Abriendo ${PROVIDER}…` : `Opening ${PROVIDER}…`,
    closed: es ? "Los pagos vuelven muy pronto." : "Payments are back very soon.",
    startFree: es ? "Empezar gratis" : "Start for free",
    gift: es ? "Regalar Premium" : "Gift Premium",
    trust: [
      ["shield", es ? "Pago seguro" : "Secure payment", es ? `con ${PROVIDER}` : `with ${PROVIDER}`],
      ["refund", es ? "14 días" : "14 days", es ? "de garantía" : "guarantee"],
      ["cancel", es ? "Pro" : "Pro", es ? "cancelas cuando quieras" : "cancel anytime"],
    ] as [string, string, string][],
    cmpTitle: es ? "Qué trae cada uno" : "What each one includes",
    faqTitle: es ? "Preguntas" : "Questions",
    faqs: (es ? [
      ["¿Premium se paga una sola vez?", `Sí. Es un pago único de ${usd(p.premium)} y no se renueva: la insignia, los efectos y lo demás quedan para siempre en tu cuenta.`],
      ["¿Cuál es la diferencia entre Premium y Pro?", "Premium es para tu card: insignia, efectos, stickers y posts con estilo, para siempre. Pro es mensual y suma lo que te hace destacar: más lugar, música, mascotas y tus posts más arriba en el Feed."],
      ["¿Qué es Fundador?", "Tu nombre en dorado con una corona al lado, borde de oro en tus posts y un número que nadie más va a tener. Son 10 USD una sola vez. No incluye Premium ni Pro."],
      ["¿Cómo cancelo Pro?", "Desde esta página, con «Administrar». No se te vuelve a cobrar y Premium queda. Si cancelas dentro de los 30 días incluidos, Pro termina en el momento; si ya pagaste un mes de Pro, sigue hasta que termine."],
      ["¿Cómo pago?", `En la página segura de ${PROVIDER}, con los medios de pago de tu país. Si tu banco rechaza la tarjeta, revisa que tenga habilitadas las compras internacionales.`],
      ["¿Hay reembolso?", "Sí: 14 días de garantía. Escríbenos y te devolvemos el pago."],
    ] : [
      ["Is Premium a one-time payment?", `Yes. It's a single payment of ${usd(p.premium)} and it never renews: the badge, the effects and the rest stay on your account forever.`],
      ["What's the difference between Premium and Pro?", "Premium is for your card: badge, effects, stickers and styled posts, forever. Pro is monthly and adds what makes you stand out: more room, music, pets and your posts higher in the Feed."],
      ["What is Founder?", "Your name in gold with a crown next to it, a gold border on your posts and a number nobody else will ever have. It's $10, one time. It doesn't include Premium or Pro."],
      ["How do I cancel Pro?", "From this page, with «Manage». You won't be charged again and Premium stays. If you cancel within the 30 included days, Pro ends right away; if you already paid for a month of Pro, it lasts until that month ends."],
      ["How do I pay?", `On ${PROVIDER}'s secure page, with your country's payment methods. If your bank declines the card, check that international purchases are enabled.`],
      ["Is there a refund?", "Yes: a 14-day guarantee. Write to us and we'll refund the payment."],
    ]) as [string, string][],
    foot: CREEM_LIVE ? (es ? "Vende Creem, nuestro revendedor oficial · + impuestos de tu país · 14 días de garantía" : "Sold by Creem, our official reseller · + your country's taxes · 14-day guarantee")
      : CREEM_ON ? (es ? "MODO DE PRUEBA de Creem: no se cobra ninguna tarjeta real" : "Creem TEST MODE: no real card is charged")
      : (es ? "Pagas con Paddle, nuestro revendedor oficial · + impuestos de tu país · 14 días de garantía" : "You pay through Paddle, our official reseller · + your country's taxes · 14-day guarantee"),
  };
}

/** Comparativa breve: límites reales de las constantes; Gratis = cuentas nuevas (sin stickers ni imágenes). */
type Cell = boolean | string | number;
function Compare({ lang }: { lang: Lang }) {
  const es = lang === "es";
  const rows: [string, Cell, Cell, Cell][] = [
    [es ? "Card, Feed, likes y muros" : "Card, Feed, likes and walls", true, true, true],
    [es ? "Efectos de card" : "Card effects", false, true, true],
    [es ? "Diseño de posts" : "Post design", false, true, true],
    [es ? "Contador de visitas" : "Visit counter", false, true, true],
    ["Stickers", 0, PREMIUM_PUBLISH.stickers, LIMITS.pro.stickers],
    [es ? "Imágenes" : "Images", 0, PREMIUM_PUBLISH.images, LIMITS.pro.images],
    [es ? "Espacio para archivos" : "File storage", false, false, `${LIMITS.pro.spaceMb} MB`],
    [es ? "Música y mascotas" : "Music and pets", false, false, true],
    [es ? "Cajas y blinkies en posts" : "Post boxes and blinkies", false, false, true],
    [es ? "Más arriba en el Feed" : "Higher in the Feed", false, false, true],
  ];
  const cell = (c: Cell, k: number) => (
    <td key={k} data-col={k}>{typeof c === "boolean"
      ? (c ? <svg width="14" height="14" viewBox="0 0 16 16" aria-label={es ? "Sí" : "Yes"}><path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        : <span className="sto-no" aria-label="No">–</span>)
      : <b>{c}</b>}</td>
  );
  return (
    <table className="sto-cmp">
      <thead>
        <tr>
          <th scope="col"><span className="sto-sr">{es ? "Función" : "Feature"}</span></th>
          <th scope="col" data-col={0}>{es ? "Gratis" : "Free"}</th>
          <th scope="col" data-col={1}>Premium</th>
          <th scope="col" data-col={2}>Pro</th>
        </tr>
      </thead>
      <tbody>
        <tr><th scope="row">{es ? "Insignia al lado de tu @" : "Badge next to your @"}</th><td data-col={0}><span className="sto-no" aria-label="No">–</span></td><td data-col={1}><Px n="gem" s={32} /></td><td data-col={2}><Px n="star" s={32} /></td></tr>
        {rows.map(([name, ...cells]) => <tr key={name}><th scope="row">{name}</th>{cells.map(cell)}</tr>)}
      </tbody>
    </table>
  );
}

interface Action { label: string; sub?: string; run: () => void; kind: SalePlan }

const BADGE: Record<ProTier, string> = { pro: PRO_BADGE, founder: FOUNDER_BADGE };
const fmtDate = (s: string | null, lang: Lang) => (s ? new Date(s).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : "");

export function ProPricing({ preview }: { preview?: ProPagePreview } = {}) {
  const sb = useRef(createClient()).current;
  const lang = useLang();
  const es = lang === "es";
  const t = txt(lang);
  const prices = salePrices(lang);
  const [user, setUser] = useState<User | null | undefined>(preview ? (preview.signedIn ? ({ id: "preview" } as User) : null) : undefined);
  const [me, setMe] = useState<Me>(preview?.pro ? { tier: "pro", serial: null, until: null, source: "creem" } : null);
  const [premium, setPremium] = useState(!!preview?.premium);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [busy, setBusy] = useState<ProTier | "premium" | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [msg, setMsg] = useState<Msg>(preview?.msg ?? "");
  const [gifting, setGifting] = useState(false);
  const [trialOk, setTrialOk] = useState(!!preview?.bundle);
  const [q, setQ] = useState<{ from: string; plan: SalePlan | null; back: string | null }>({ from: preview?.from ?? "pro_page", plan: preview?.plan ?? null, back: null });
  const [founder, setFounder] = useState<FounderStatus>(preview?.founder ?? { mine: null, next: null });
  const [wantFounder, setWantFounder] = useState(!!preview?.wantFounder);
  const [who, setWho] = useState<string | null>(preview?.signedIn ? "luna" : null);
  /** Su card publicada: la vitrina y el paquete de Premium la muestran con los efectos puestos. */
  const [card, setCard] = useState<ProfileCardData | null>(preview?.card ?? null);
  const from = useRef(q.from);
  from.current = q.from;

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
    setPremium(!!pr.data && !(pr.data as { revoked_at: string | null }).revoked_at);
    setSubs((s.data as SubRow[] | null) ?? []);
    // Creem: trialOk = puede comprar el bundle (Premium + 30 días de Pro en un checkout).
    setTrialOk(CREEM_ON ? (await creemStatus()).bundle_ok : await proTrialFor(u.id).catch(() => false));
    return active;
  }, [sb]);

  useEffect(() => {
    if (preview) return;
    let alive = true;
    try {
      const sp = new URLSearchParams(window.location.search);
      const plan = sp.get("plan");
      if (plan === "founder" || plan === "fundador") setWantFounder(true);
      setQ({ from: sp.get("from")?.slice(0, 32) || "pro_page", plan: plan === "pro" || plan === "premium" ? plan : null, back: safeBack(sp.get("back")) });
    } catch { /* sin URL */ }
    sessionUser(sb).then(u => { if (!alive) return; setUser(u); if (u) void refresh(u); }).catch(() => { if (alive) setUser(null); });
    return () => { alive = false; };
  }, [sb, refresh, preview]);

  // Fundador: mi número o el próximo libre, y mi @ para verlo puesto.
  useEffect(() => {
    if (preview || user === undefined) return;
    let alive = true;
    void founderStatus().then(f => { if (alive) setFounder(f); });
    if (user) sb.from("profiles").select("handle").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      const h = (data as { handle?: string } | null)?.handle;
      if (alive && h && !h.startsWith("temp_")) setWho(h);
    }, () => {});
    if (user) void wallCard(sb, user.id).then(w => { if (alive && w?.card) setCard(w.card); });
    return () => { alive = false; };
  }, [sb, user, preview]);
  // Vino por Fundador: la página baja hasta ahí.
  useEffect(() => {
    if (!wantFounder) return;
    if (window.matchMedia("(max-width: 860px)").matches) return; // en el celular ya se abre en su pestaña
    const t = window.setTimeout(() => document.getElementById("fundador")?.scrollIntoView({ block: "start" }), 350);
    return () => window.clearTimeout(t);
  }, [wantFounder]);

  // Creem: back from Creem's payment page (?creem=premium|pro). Wait for the webhook.
  useEffect(() => {
    if (!CREEM_ON || !user || preview) return;
    let back: string | null = null;
    try { back = new URLSearchParams(window.location.search).get("creem"); } catch { /* sin URL */ }
    if (!back) return;
    try { window.history.replaceState(null, "", window.location.pathname); } catch { /* da igual */ }
    // Vino de un paywall con pago directo: «Volver» lleva a donde estaba.
    try {
      const was = safeBack(sessionStorage.getItem(PAY_BACK_KEY));
      sessionStorage.removeItem(PAY_BACK_KEY);
      if (was) setQ(x => (x.back ? x : { ...x, back: was }));
    } catch { /* storage blocked */ }
    let alive = true;
    void (async () => {
      setWaiting(true);
      for (let i = 0; i < 30 && alive; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const f = back === "founder" ? await founderStatus() : null;
        const st = f ? null : await creemStatus();
        if (f ? f.mine !== null : back === "premium" ? st!.premium : st!.pro) {
          await refresh(user).catch(() => null);
          if (!alive) return;
          setWaiting(false);
          if (f) setFounder(f);
          setMsg(f ? "founderDone" : back === "premium" ? "premDone" : "proDone");
          if (f) document.querySelector(".sto")?.scrollIntoView();
          void loadMyPro(true);
          track("checkout_done", { plan: back, from: from.current, provider: CREEM_LIVE ? "creem" : "creem_test" });
          return;
        }
      }
      if (alive) { setWaiting(false); setMsg("slow"); }
    })();
    return () => { alive = false; };
  }, [user, refresh, preview]);

  // After paying Pro with Paddle: poll until pro_members shows it (max ~1 min).
  const waitForPro = useCallback(async (u: User) => {
    setWaiting(true);
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 2000));
      if (await refresh(u).catch(() => null)) { setWaiting(false); setMsg("proDone"); return; }
    }
    setWaiting(false);
    setMsg("slow");
  }, [refresh]);

  const login = () => { window.location.href = `/login?mode=login&next=${encodeURIComponent(window.location.pathname + window.location.search)}`; };

  const buyPrem = async () => {
    if (preview) return;
    if (!user) { login(); return; }
    setMsg(""); setBusy("premium");
    const r: BuyResult = await buyPremium({ from: from.current, lang, onPaid: () => { setBusy(null); setWaiting(true); } });
    setBusy(null); setWaiting(false);
    if (r.kind === "premium") { setPremium(true); setMsg("premDone"); void loadMyPro(true); void refresh(user); }
    else if (r.kind === "slow" || r.kind === "failed") setMsg(r.kind);
  };

  // Pro (ya es Premium) o Fundador, que se compra sin ningún plan. Con Creem abre su checkout.
  const buy = async (tier: ProTier) => {
    if (preview) return;
    if (!user) { login(); return; }
    setMsg(""); setBusy(tier);
    if (CREEM_ON) {
      const r = await creemCheckout(tier, from.current);
      if (!r.ok) { setBusy(null); setMsg("failed"); }
      return;
    }
    const trial = tier === "pro" && trialOk;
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

  // Regalar Premium (2026-12-24): con look de Navidad mientras dura la promo; después queda la sección sola.
  const giftOn = preview ? !!preview.gift : GIFT_ON;
  const xmas = giftOn && isXmas();
  const live = subs.find(s => s.status === "active" || s.status === "trialing" || s.status === "past_due");
  const open = preview ? true : CREEM_ON || !!PADDLE_TOKEN;
  const isPrem = premium || !!me;
  const isPro = !!me || !!live;
  // The bundle / free days of Pro show only to who can still get them (and to who isn't signed in yet).
  const trialShown = CREEM_ON ? !isPrem && (user === null || trialOk) : PRO_TRIAL_ON && (user === null || trialOk);
  const offer = pickOffer("pro", { open, premium: isPrem, pro: isPro, bundle: trialShown });
  const busyLabel = waiting ? t.activating : busy ? t.opening : null;
  const loading = user === undefined;
  const homeHref = q.back ?? (user ? "/dashboard" : "/");

  // Lo que la persona quiso hacer (si vino de un paywall): título, pose y beneficio a marcar.
  const n = saleNums();
  const fromCopy = q.from !== "pro_page" ? saleCopy(q.from, lang, n) : null;
  const hl = fromCopy?.hl;
  // El plan destacado: el que pide la URL o el motivo; si no, el que esta cuenta puede comprar ahora.
  const featured: SalePlan = isPrem ? "pro" : (q.plan ?? fromCopy?.plan ?? "premium");

  // Botón de cada plan según el estado real de la cuenta.
  const premAction: Action | null = !isPrem && open ? { kind: "premium", label: t.ctaPremium, sub: t.ctaPremiumSub(offer === "bundle"), run: () => { void buyPrem(); } } : null;
  const proAction: Action | null = !open || isPro ? null
    : offer === "pro" ? { kind: "pro", label: t.ctaPro, sub: t.ctaProSub, run: () => { void buy("pro"); } }
    : offer === "bundle" ? { kind: "pro", label: t.ctaTrial, sub: t.ctaTrialSub, run: () => { void buyPrem(); } }
    : null;
  const mainAction = featured === "pro" ? (proAction ?? premAction) : (premAction ?? proAction);

  const off = prices.was && !isPrem ? Math.round((1 - premiumUsd() / premiumWasUsd()!) * 100) : 0;
  const left = useLeft(XMAS_END);
  const unit = es ? "USD" : "US$";
  const own = card && who ? card : null, at = who ?? (es ? "tu_nombre" : "your_name");
  const wait = (k: ProTier | "premium") => (waiting || busy === k ? busyLabel : null);
  const bundle = offer === "bundle";
  const fdNo = founder.mine ?? founder.next, fdOpen = preview ? !!preview.founderOpen : FOUNDER_ON, buyFounder = () => { void buy("founder"); };
  const nums = { images: PREMIUM_PUBLISH.images, stickers: PREMIUM_PUBLISH.stickers, proImages: LIMITS.pro.images, proStickers: LIMITS.pro.stickers, days: prices.days };

  // Lo que se puede hacer con cada plan. En el celular se ve uno a la vez (pestañas) y su compra queda fija abajo.
  type Deal = { kind: Toy; name: string; art: string; price: string; per: string; was?: string; mine: boolean; act: { label: string; short: string; sub?: string; run: () => void } | null; note: string; busy: string | null; terms: boolean };
  const deals: Record<Toy, Deal> = {
    premium: { kind: "premium", name: t.premName, art: "gem", price: prices.premium, per: t.once, was: isPrem ? undefined : prices.was, mine: isPrem, act: premAction && { ...premAction, short: t.ctaPremium }, note: t.closed, busy: wait("premium"), terms: bundle },
    pro: { kind: "pro", name: t.proName, art: "star", price: prices.pro, per: t.month, mine: isPro, act: proAction && { ...proAction, short: bundle ? t.ctaTrial : t.ctaProShort }, note: open ? t.needPrem : t.closed, busy: wait("pro") ?? (bundle ? wait("premium") : null), terms: bundle },
    founder: { kind: "founder", name: t.jump[2], art: "crown", price: "10", per: t.once, mine: !!founder.mine, act: fdOpen && !founder.mine ? { label: founderCta(lang, fdNo), short: founderCta(lang, fdNo), sub: t.founderSub, run: buyFounder } : null, note: es ? "Muy pronto" : "Coming soon", busy: wait("founder"), terms: false },
  };
  const order: Toy[] = featured === "pro" ? ["premium", "pro", "founder"] : ["pro", "premium", "founder"];
  const [picked, setPicked] = useState<Toy | null>(null);
  const sel: Toy = picked ?? (wantFounder ? "founder" : featured), now = deals[sel];
  const tabs: Toy[] = ["premium", "pro", "founder"];
  // El dedo de costado pasa al plan de al lado.
  const touch = useRef<[number, number] | null>(null);
  const swipe = (e: React.TouchEvent) => {
    const s0 = touch.current, e0 = e.changedTouches[0]; touch.current = null;
    if (!s0 || !e0) return;
    const dx = e0.clientX - s0[0], dy = e0.clientY - s0[1], i = tabs.indexOf(sel) + (dx < 0 ? 1 : -1);
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6 && tabs[i]) setPicked(tabs[i]);
  };
  const fine = (d: Deal) => (d.act ? <p className="sto-fine">{t.tax}{d.terms && <> {t.trialTerms}</>}</p> : null);
  const toy = (k: Toy) => {
    const d = deals[k], lead = k === featured;
    return (
      <article key={k} id={k === "founder" ? undefined : k} className="sto-item" data-kind={k} data-featured={lead || undefined} data-sel={k === sel || undefined}>
        <Blister toy={k} name={d.name} lang={lang} no={fdNo} handle={at} rows={packRows(k, lang, nums, bundle)} hl={lead ? hl : undefined} sought={t.sought}
          fox={lead ? (xmas ? "navidad" : "peek") : undefined} side={k === "pro" ? "music" : undefined} />
        <PriceLabel amount={d.price} unit={unit} per={d.per} was={d.was} off={d.was ? off : 0} lang={lang} />
        <div className="sto-buy" data-act={d.act ? "" : undefined}>
          {d.mine ? <p className="sto-owned" data-kind={k}><PerkIcon k="check" size={18} />{t.owned}</p>
            : d.act ? <StoreButton kind={k} solid={lead} label={d.act.label} sub={d.act.sub} busy={d.busy} disabled={loading} onClick={d.act.run} />
            : <p className="sto-note">{d.note}</p>}
        </div>
        {fine(d)}
      </article>
    );
  };

  const done = msg === "founderDone" ? t.founderDone(founder.mine) : msg === "premDone" || msg === "proDone" ? t[msg] : null;

  // La compra siempre a mano. Celular: barra fija con el plan elegido, desde que se entra (salvo si otro botón de compra está a la vista). Compu:
  // el mismo botón aparece arriba cuando el del estante ya no se ve.
  const [seen, setSeen] = useState({ shelf: true, other: false });
  useEffect(() => {
    const els = document.querySelectorAll(".sto-item[data-featured] .sto-buy, .sto-fd__buy, .sto-end__buy");
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const on = new Set<Element>();
    const io = new IntersectionObserver(list => {
      for (const e of list) { if (e.isIntersecting) on.add(e.target); else on.delete(e.target); }
      const l = [...on]; setSeen({ shelf: l.some(x => x.classList.contains("sto-buy")), other: l.some(x => !x.classList.contains("sto-buy")) });
    }, { threshold: 0.25 });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [featured, isPrem, isPro]);
  const bar = !done && !seen.other && now.act ? now : null;
  const topBuy = !done && !seen.other && !seen.shelf ? mainAction : null;

  return (
    <main className="sto" data-no-i18n lang={lang} data-has-bar={bar ? "" : undefined}>
      <header className="sto-top">
        <a href="/" className="sto-brand">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/app/icon-192.png" alt="" width={26} height={26} />myLand <b>Store</b></a>
        {!done && <nav className="sto-nav" aria-label="Store"><a href="#planes">{t.plans}</a><a href="#insignias">{t.badges}</a><a href="#fundador" data-gold="">{t.jump[2]}</a>{giftOn && <a href="#regalar">{t.giftNav}</a>}</nav>}
        <div className="sto-top__r">
          {topBuy && <button type="button" className="sto-topbuy" data-kind={topBuy.kind} onClick={topBuy.run} disabled={loading || !!busyLabel}>{busyLabel ?? (topBuy.kind === "premium" ? `${topBuy.label} · ${t.usd(prices.premium)}` : topBuy.label)}</button>}
          <div className="sto-seg" role="group" aria-label="Idioma / Language">
            <button type="button" aria-pressed={lang === "es"} onClick={() => setLang("es")}>ES</button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
          {user ? <a href={homeHref} className="sto-link" data-home="">{q.back ? t.back : t.myCard}</a> : user === null ? <a href="#" onClick={e => { e.preventDefault(); login(); }} className="sto-link">{t.enter}</a> : null}
          <a className="sto-x" href={homeHref} aria-label={es ? "Cerrar" : "Close"}><CloseGlyph /></a>
        </div>
      </header>
      {off > 0 && !done && <p className="sto-promo"><span>{t.promo}</span>{left && <b>{t.promoEnds(left)}</b>}</p>}

      <section className="sto-wall" aria-labelledby="sto-h1">
        <div className="sto-in">
          <div className="sto-head" data-done={done ? "" : undefined} data-kind={msg === "founderDone" ? "founder" : msg === "proDone" ? "pro" : undefined}>
            {done ? (
              <>
                <Fox pose="boba" width={200} className="sto-cutfox" eager />
                <div>
                  <h1 id="sto-h1" data-plain=""><Marked text={done[0]} /></h1>
                  <p>{done[1]}</p>
                  <a className="sto-btn" data-kind={msg === "founderDone" ? "founder" : msg === "proDone" ? "pro" : "premium"} data-solid="" href={homeHref}><span>{q.back ? t.back : t.myCard}</span></a>
                </div>
              </>
            ) : me ? (
              <>
                <h1 id="sto-h1" data-plain=""><Marked text={t.already(me.tier === "founder" ? `*Fundador ${serialLabel(me.serial)}*` : "*Pro*")} /></h1>
                <div className="sto-status" role="status">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={BADGE[me.tier]} alt="" width={30} height={30} />
                  <div>
                    <strong>{me.tier === "founder" ? "myLand Fundador" : "myLand Pro"}</strong>
                    {live?.status === "trialing" && !live.cancel_at ? <span>{t.trialing(fmtDate(live.period_end, lang))}</span>
                      : live?.cancel_at ? <span>{t.ends(fmtDate(live.cancel_at, lang), premium)}</span>
                      : live?.status === "past_due" ? <span>{t.pastDue}</span>
                      : live?.period_end ? <span>{t.renews(fmtDate(live.period_end, lang))}</span>
                      : me.source === "manual" ? <span>{t.manual}</span> : null}
                  </div>
                  {live && CREEM_ON && <button type="button" className="sto-small" onClick={() => { void creemPortal().then(ok => { if (!ok) setMsg("failed"); }); }}>{t.manage}</button>}
                  {live && !CREEM_ON && live.update_url && <a className="sto-small" href={live.update_url} target="_blank" rel="noopener noreferrer">{t.card}</a>}
                  {live && !CREEM_ON && live.cancel_url && !live.cancel_at && <a className="sto-small" href={live.cancel_url} target="_blank" rel="noopener noreferrer">{t.cancel}</a>}
                </div>
              </>
            ) : (
              <>
                <h1 id="sto-h1"><Marked text={t.heroTitle} /></h1>
                {fromCopy ? <p className="sto-came" data-kind={featured}>{t.cameFor} <b>{plainTitle(fromCopy.title)}</b></p> : <p>{t.heroSub}</p>}
              </>
            )}
          </div>
          {waiting && <div className="sto-status" role="status"><span className="sto-spin" aria-hidden /><div><strong>{t.activating}</strong></div></div>}
          {(msg === "slow" || msg === "failed") && <div className="sto-status" data-warn="" role="alert">{msg === "failed" && <Fox pose="dizzy" width={64} />}<div>{t[msg]}</div></div>}

          {!done && (
            <div className="sto-tabs" role="group" aria-label={t.pick}>
              {tabs.map(k => <button key={k} type="button" data-kind={k} aria-pressed={k === sel} onClick={() => setPicked(k)}><Px n={deals[k].art} s={32} /><span><b>{deals[k].name}</b><small>{t.usd(deals[k].price)}{k === "pro" && (es ? "/mes" : "/mo")}</small></span></button>)}
            </div>
          )}
          {!done && <div className="sto-shelf" id="planes" onTouchStart={e => { touch.current = [e.touches[0].clientX, e.touches[0].clientY]; }} onTouchEnd={swipe}>{order.map(toy)}</div>}
          {!done && <ul className="sto-trust">{t.trust.map(([k, a1, a2]) => <li key={k}><PerkIcon k={k} size={22} /><span><b>{a1}</b> {a2}</span></li>)}</ul>}
        </div>
      </section>

      {!done && (
        <div className="sto-in sto-rest">
          {/* Pegado a los planes: al final de la página nadie lo encontraba (y en el celular no hay menú que lleve). */}
          {giftOn && <div id="regalar" className="sto-gift"><Fox pose="boba" width={138} className="sto-gift__fox" /><Px n="gift" s={80} className="sto-gift__px" /><GiftSection signedIn={!!user} xmas={xmas} preview={preview ? { me: "luna" } : undefined} /></div>}
          <PlanShowcase lang={lang} own={own} handle={at} no={fdNo} />

          <FounderCard lang={lang} handle={at} mine={founder.mine} next={founder.next} open={fdOpen} busy={wait("founder")} disabled={loading} onBuy={buyFounder} />

          <section className="sto-cmpbox" aria-labelledby="sto-cmp-t">
            <h2 className="sto-h2" id="sto-cmp-t">{t.cmpTitle}</h2>
            <Compare lang={lang} />
          </section>

          {!CREEM_ON && open && !me && <button type="button" className="sto-small" onClick={() => { if (!user) { login(); return; } track("paywall_open", { plan: "premium", from: "pro_gift" }); setGifting(true); }}>{t.gift}</button>}

          <div className="sto-end">
            <section className="sto-safe" aria-labelledby="sto-safe-t">
              <Fox pose="sleep" width={210} className="sto-cutfox" />
              <h2 className="sto-h2" id="sto-safe-t">{t.safeTitle}</h2>
              <p>{t.safeText}</p>
              {mainAction && <div className="sto-end__buy"><StoreButton kind={mainAction.kind} solid label={mainAction.label} sub={mainAction.sub} busy={busyLabel} disabled={loading} onClick={mainAction.run} />{fine(deals[mainAction.kind])}</div>}
              {user === null && <a className="sto-see" href="/login?mode=register">{t.startFree}</a>}
            </section>
            <section aria-labelledby="sto-faq-t">
              <h2 className="sto-h2" id="sto-faq-t">{t.faqTitle}</h2>
              <div className="sto-faq">{t.faqs.map(([qq, a]) => <details key={qq}><summary>{qq}</summary><p>{a}</p></details>)}</div>
            </section>
          </div>
        </div>
      )}

      <footer className="sto-foot">
        <div>{t.foot}</div>
        <LegalLinks lang={lang} />
      </footer>

      {bar && bar.act && (
        <div className="sto-bar" data-kind={bar.kind}>
          <div className="sto-bar__row">
            <p className="sto-bar__price">{bar.was && <s>{bar.was}</s>}<b>{bar.price}</b><span><i>{unit}</i>{bar.per}</span></p>
            <button type="button" className="sto-btn" data-kind={bar.kind} data-solid="" onClick={bar.act.run} disabled={loading || !!bar.busy}><span>{bar.busy ?? bar.act.short}</span></button>
          </div>
          <p className="sto-bar__fine">{bar.terms ? t.barSub(bar.kind === "pro" ? "pro" : "premium") : t.tax}</p>
        </div>
      )}
      {gifting && <GiftDialog from="pro_page" onClose={() => setGifting(false)} />}
    </main>
  );
}
