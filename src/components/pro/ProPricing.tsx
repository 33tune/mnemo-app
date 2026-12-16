"use client";
/**
 * /pro: Gratis · Premium · Pro (+ Fundador), in Spanish and English (ES/EN switch at the top).
 * 2026-11-30: Pro and Fundador (Paddle subscriptions). 2026-12-10: myLand Premium (one payment, for life) is the
 * highlighted plan, plus the comparison table (maqueta 4). The webhook (Supabase `paddle-webhook`) is what gives the
 * plan; this page only opens the checkout (user id in customData) and waits until the database says so.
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
import { PremiumBadge, GiftIcon, SecurePay } from "@/components/premium/PremiumBits";
import { GiftDialog } from "@/components/premium/PremiumPaywall";
import { CREEM_LIVE, CREEM_ON } from "@/lib/payProvider";
import { creemPortal, creemStatus } from "@/lib/creemBuy";
import { CreemProConfirm } from "@/components/pro/CreemProConfirm";

type Me = { tier: ProTier; serial: number | null; until: string | null; source: string } | null;
type SubRow = { tier: ProTier; status: string; period_end: string | null; cancel_at: string | null; cancel_url: string | null; update_url: string | null };
// 2026-12-15, Creem test: own rows of creem_test_subscriptions (RLS), shown like a Paddle subscription.
type CreemSubRow = { status: string; period_end: string | null; paid_until: string | null };
const creemRow = (c: CreemSubRow): SubRow => ({
  tier: "pro",
  status: c.status === "scheduled_cancel" ? "active" : c.status === "unpaid" || c.status === "expired" ? "past_due" : c.status,
  period_end: c.paid_until ?? c.period_end,
  cancel_at: c.status === "scheduled_cancel" ? c.paid_until ?? c.period_end : null,
  cancel_url: null, update_url: null,
});

const P = LIMITS.pro, F = LIMITS.founder, M = PREMIUM_PUBLISH;

/** A table cell: true = check, false = cross, text = as is. */
type Cell = boolean | string;
type Row = { es: string; en: string; c: [Cell, Cell, Cell, Cell]; gift?: true; founder?: true };

const TABLE: { es: string; en: string; rows: Row[] }[] = [
  { es: "Tu card", en: "Your card", rows: [
    { es: "Foto, nombre, frase y links", en: "Photo, name, tagline and links", c: [true, true, true, true] },
    { es: "Fondo de card", en: "Card background", c: [true, true, true, true] },
    { es: "Insignia verificada", en: "Verified badge", c: [false, true, true, true] },
    { es: "Efectos de card (holo, glitter, aura, animaciones…)", en: "Card effects (holo, glitter, aura, animations…)", c: [false, true, true, true] },
    { es: "Stickers en la card", en: "Stickers on the card", c: ["0", String(M.stickers), String(P.stickers), String(F.stickers)] },
  ] },
  { es: "Tu sala", en: "Your space", rows: [
    { es: "Imágenes en la sala", en: "Images in your space", c: ["0", String(M.images), String(P.images), String(F.images)] },
    { es: "Música en la sala", en: "Music in your space", c: [false, false, true, true] },
    { es: "Widgets: reproductor retro y mascotas de sala", en: "Widgets: retro player and space pets", c: [false, false, true, true] },
    { es: "Mis salas guardadas", en: "Saved spaces", c: [false, false, "3", "5"] },
  ] },
  { es: "Posts y comunidad", en: "Posts and community", rows: [
    { es: "Postear, likes, favoritos y muros", en: "Posting, likes, favorites and walls", c: [true, true, true, true] },
    { es: "Diseño de posts (letra, color, globo, animación)", en: "Post design (font, color, bubble, animation)", c: [false, true, true, true] },
    { es: "Diseños de post guardados", en: "Saved post designs", c: ["0", String(PREMIUM_DESIGNS), String(MAX_PRESETS), String(MAX_PRESETS)] },
    { es: "Estudio Pro: cajas, blinkies y mascotas en posts", en: "Pro Studio: boxes, blinkies and pets in posts", c: [false, false, true, true] },
    { es: "Largo de los posts", en: "Post length", c: ["280", "280", String(P.postChars), String(F.postChars)] },
    { es: "Tus posts llegan a más gente", en: "Your posts reach more people", c: [false, false, true, true] },
    { es: "Salas de chat", en: "Chat rooms", c: ["3 de prueba", "3 de prueba", "Sin límite · 20", "Sin límite · 30"] },
    { es: "Regalar Premium a alguien", en: "Gift Premium to someone", c: [true, true, true, true], gift: true },
    { es: "Insignia Fundador con tu número", en: "Founder badge with your number", c: [false, false, false, true], founder: true },
  ] },
];
const CELL_EN: Record<string, string> = { "3 de prueba": "3 trials", "Sin límite · 20": "Unlimited · 20", "Sin límite · 30": "Unlimited · 30" };

const TXT = {
  es: {
    name: { pro: "Pro", founder: "Fundador" },
    title: "Elige cómo brilla tu myLand",
    sub: "Empieza gratis. Desbloquea Premium una sola vez. Sube a Pro cuando quieras más.",
    subTrial: `Empieza gratis. Paga Premium una sola vez y te regalamos ${PRO_TRIAL_DAYS} días de Pro.`,
    trialTag: `+ ${PRO_TRIAL_DAYS} DÍAS DE PRO GRATIS`,
    trialPerk: `${PRO_TRIAL_DAYS} días de Pro gratis`,
    trialFine: (x: string) => `Los ${PRO_TRIAL_DAYS} días de Pro son una prueba: si no la cancelas antes, sigue a ${x} USD al mes. Cancelas cuando quieras desde esta página.`,
    proNeedsPrem: "Pro se suma a Premium. Hazte Premium y pruébalo gratis.",
    proLeadTrial: `Tienes ${PRO_TRIAL_DAYS} días gratis. Cancelas cuando quieras.`,
    startPrem: "Empieza con Premium", tryFree: `Probar ${PRO_TRIAL_DAYS} días gratis`,
    trialing: (d: string, x: string) => `Prueba gratis hasta el ${d}. Después, ${x} USD al mes (cancelas cuando quieras).`,
    free: { name: "Gratis", per: "/ siempre", lead: "Tu card y la comunidad.",
      perks: ["Card con foto, nombre, frase y links", "Fondo de card", "Postear, likes, favoritos y muros", "3 salas de chat de prueba"] },
    prem: { tag: "PAGO ÚNICO · DE POR VIDA", per: "/ de por vida", lead: "Paga una vez. Es tuyo para siempre.",
      perks: ["Todo lo de Gratis", "Insignia verificada al lado de tu @", "Efectos de card y animaciones",
        `${M.stickers} stickers y ${M.images} imágenes en tu sala`, "Posts con tu letra, color, globo y animación"] },
    pro: { per: "/ al mes", lead: "Todo lo de Premium y mucho más.",
      perks: ["Todo lo de Premium", `${P.stickers} stickers, ${P.images} imágenes y música`, "Widgets: reproductor y mascotas",
        "Estudio Pro: cajas, blinkies, mascotas", "Más alcance y salas de chat sin límite"] },
    founder: (x: string) => `Fundador · ${x} USD al mes`,
    founderLead: `Todo lo de Pro, ${F.images} imágenes, posts de ${F.postChars} letras e insignia con tu número.`,
    seeFounder: "Ver Fundador", getFounder: "Hacerme Fundador",
    compare: "Compara los planes", compareSub: "Todo lo que trae cada uno.",
    once: "una vez", month: "al mes",
    current: "Tu plan actual", start: "Empezar", buyPrem: "Comprar Premium", buyShort: "Comprar", gift: "Regalar Premium",
    youPrem: "Ya eres Premium", premIncl: "Incluido en tu Pro",
    enter: "Entrar", myCard: "Ir a mi card",
    already: (t: string) => `Ya eres ${t}`,
    ends: (d: string, keep: boolean) => `Se termina el ${d}. No se te va a volver a cobrar.${keep ? " Te quedas con Premium." : ""}`,
    pastDue: "No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro.",
    renews: (d: string) => `Se renueva el ${d}.`,
    manual: "Activado a mano.",
    card: "Cambiar tarjeta", cancel: "Cancelar",
    activating: "¡Gracias! Activando tu plan…",
    premDone: "¡Listo! Ya eres Premium: tu insignia y tus efectos ya se ven.",
    slow: "El pago salió bien. Tu plan puede tardar unos minutos en activarse: recarga esta página en un rato.",
    failed: "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo.",
    soon: "Muy pronto", opening: CREEM_ON ? "Abriendo Creem…" : "Abriendo Paddle…", hasPlan: "Ya tienes un plan",
    buy: (n: string) => `Hacerme ${n}`,
    change: "¿Quieres cambiar de plan? Cancela el que tienes (sigue hasta el final del mes pago) y después elige el otro.",
    foot: CREEM_LIVE ? "Vende Creem, nuestro revendedor oficial (lo que compraste antes con Paddle sigue en Paddle) · + impuestos de tu país · 14 días de garantía · Para tener Pro primero necesitas Premium · Cancelas Pro cuando quieras con «Administrar» · Si dejas un pago sin terminar, Creem puede mandarte un correo para recordártelo."
      : CREEM_ON ? "MODO DE PRUEBA de Creem: no se cobra ninguna tarjeta real · Para tener Pro primero necesitas Premium."
      : "Pagas con Paddle, nuestro revendedor oficial · + impuestos de tu país · 14 días de garantía · Para tener Pro primero necesitas Premium.",
    manage: "Administrar",
    bundle: "4,99 USD hoy: Premium de por vida + 30 días de Pro. Después 3,49 USD/mes. Cancela cuando quieras y conserva Premium.",
    refunds: "Reembolsos",
  },
  en: {
    name: { pro: "Pro", founder: "Founder" },
    title: "Choose how your myLand shines",
    sub: "Start free. Unlock Premium just once. Go Pro whenever you want more.",
    subTrial: `Start free. Pay for Premium just once and get ${PRO_TRIAL_DAYS} days of Pro on us.`,
    trialTag: `+ ${PRO_TRIAL_DAYS} DAYS OF PRO FREE`,
    trialPerk: `${PRO_TRIAL_DAYS} days of Pro for free`,
    trialFine: (x: string) => `The ${PRO_TRIAL_DAYS} days of Pro are a trial: unless you cancel it first, it continues at ${x} USD a month. Cancel anytime from this page.`,
    proNeedsPrem: "Pro builds on Premium. Get Premium and try it for free.",
    proLeadTrial: `You have ${PRO_TRIAL_DAYS} free days. Cancel anytime.`,
    startPrem: "Start with Premium", tryFree: `Try ${PRO_TRIAL_DAYS} days free`,
    trialing: (d: string, x: string) => `Free trial until ${d}. Then ${x} USD a month (cancel anytime).`,
    free: { name: "Free", per: "/ forever", lead: "Your card and the community.",
      perks: ["Card with photo, name, tagline and links", "Card background", "Posting, likes, favorites and walls", "3 trial chat rooms"] },
    prem: { tag: "ONE PAYMENT · FOR LIFE", per: "/ for life", lead: "Pay once. It's yours forever.",
      perks: ["Everything in Free", "Verified badge next to your @", "Card effects and animations",
        `${M.stickers} stickers and ${M.images} images in your space`, "Posts with your font, color, bubble and animation"] },
    pro: { per: "/ a month", lead: "Everything in Premium and much more.",
      perks: ["Everything in Premium", `${P.stickers} stickers, ${P.images} images and music`, "Widgets: player and pets",
        "Pro Studio: boxes, blinkies, pets", "More reach and unlimited chat rooms"] },
    founder: (x: string) => `Founder · ${x} USD a month`,
    founderLead: `Everything in Pro, ${F.images} images, ${F.postChars}-character posts and a badge with your number.`,
    seeFounder: "See Founder", getFounder: "Become a Founder",
    compare: "Compare the plans", compareSub: "Everything each one brings.",
    once: "once", month: "a month",
    current: "Your current plan", start: "Start", buyPrem: "Buy Premium", buyShort: "Buy", gift: "Gift Premium",
    youPrem: "You're Premium", premIncl: "Included in your Pro",
    enter: "Log in", myCard: "Go to my card",
    already: (t: string) => `You're ${t}`,
    ends: (d: string, keep: boolean) => `Ends on ${d}. You won't be charged again.${keep ? " You keep Premium." : ""}`,
    pastDue: "We couldn't charge your renewal. Update your card to keep Pro.",
    renews: (d: string) => `Renews on ${d}.`,
    manual: "Activated manually.",
    card: "Update card", cancel: "Cancel",
    activating: "Thank you! Activating your plan…",
    premDone: "Done! You're Premium: your badge and effects show now.",
    slow: "Your payment went through. Your plan can take a few minutes to activate: reload this page in a bit.",
    failed: "Couldn't open the checkout. Check your connection (or ad blocker) and try again.",
    soon: "Coming soon", opening: CREEM_ON ? "Opening Creem…" : "Opening Paddle…", hasPlan: "You already have a plan",
    buy: (n: string) => `Get ${n}`,
    change: "Want to switch plans? Cancel the one you have (it lasts until the end of the paid month) and then pick the other.",
    foot: CREEM_LIVE ? "Sold by Creem, our official reseller (what you bought earlier with Paddle stays with Paddle) · + your country's taxes · 14-day guarantee · To get Pro you need Premium first · Cancel Pro anytime with «Manage» · If you leave a payment unfinished, Creem may email you a reminder."
      : CREEM_ON ? "Creem TEST MODE: no real card is charged · To get Pro you need Premium first."
      : "You pay through Paddle, our official reseller · + your country's taxes · 14-day guarantee · To get Pro you need Premium first.",
    manage: "Manage",
    bundle: "$4.99 today: lifetime Premium + 30 days of Pro. Then $3.49/month. Cancel anytime and keep Premium.",
    refunds: "Refunds",
  },
};

const BADGE: Record<ProTier, string> = { pro: PRO_BADGE, founder: FOUNDER_BADGE };

const fmtDate = (s: string | null, lang: Lang) => (s ? new Date(s).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : "");

function Check({ on }: { on: boolean }) {
  return on
    ? <svg className="ml-pp__ok" width="20" height="20" viewBox="0 0 20 20" aria-label="Sí"><circle cx="10" cy="10" r="9" /><path d="M6 10.4l2.6 2.5L14 7.6" /></svg>
    : <svg className="ml-pp__no" width="14" height="14" viewBox="0 0 14 14" aria-label="No"><path d="M3.5 3.5l7 7M10.5 3.5l-7 7" /></svg>;
}

export function ProPricing() {
  const sb = useRef(createClient()).current;
  const lang = useLang();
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
  const from = useRef("pro_page");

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
    let alive = true;
    try { from.current = new URLSearchParams(window.location.search).get("from")?.slice(0, 32) || "pro_page"; } catch { /* sin URL */ }
    sessionUser(sb).then(u => { if (!alive) return; setUser(u); if (u) void refresh(u); }).catch(() => alive && setUser(null));
    return () => { alive = false; };
  }, [sb, refresh]);

  // Creem test: back from Creem's payment page (?creem=premium|pro). Wait for the webhook. (2026-12-16: no Pro offer
  // after Premium any more: the 30 days of Pro come in the same checkout.)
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

  // After paying Pro: Paddle tells the webhook, the webhook writes pro_members; poll until it shows (max ~1 min).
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
    // Creem test: Pro alone, for who is already Premium (Fundador stays on Paddle); the dialog says what is charged.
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
  // The free days of Pro show only to who can still get them (and to who isn't signed in yet).
  const trialShown = CREEM_ON ? !isPrem && (user === null || trialOk) : PRO_TRIAL_ON && (user === null || trialOk);
  const proDisabled = !open || user === undefined || (!!user && (hasSub || !!me || busy !== null || waiting));
  const premDisabled = !open || user === undefined || isPrem || busy !== null || waiting;
  const proLabel = (tier: ProTier) => {
    const name = t.name[tier];
    return me?.tier === tier ? t.current : !open ? t.soon : busy === tier ? t.opening : user && (hasSub || me) ? t.hasPlan
      : !isPrem && tier === "pro" ? t.startPrem : tier === "founder" ? t.getFounder : trialShown && isPrem ? t.tryFree : t.buy(name);
  };
  const premLabel = me ? t.premIncl : premium ? t.youPrem : !open ? t.soon : busy === "premium" ? t.opening : t.buyPrem;
  const cellText = (c: string) => (lang === "en" ? CELL_EN[c] ?? c : c);

  return (
    <main className="ml-pp" data-no-i18n lang={lang}>
      <style>{CSS}</style>
      <header className="ml-pp__top">
        <a href="/" className="ml-pp__brand"><img src="/app/icon-192.png" alt="" width={30} height={30} />myLand</a>
        <div className="ml-pp__topr">
          <LangSwitch lang={lang} />
          {user ? <a href="/dashboard" className="ml-pp__pill">{t.myCard}</a> : user === null ? <a href="/login?mode=login&next=%2Fpro" className="ml-pp__pill">{t.enter}</a> : null}
        </div>
      </header>

      <section className="ml-pp__hero">
        <h1>{t.title}</h1>
        <p>{trialShown ? t.subTrial : t.sub}</p>
      </section>

      {me && (
        <div className="ml-pp__status" role="status">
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
            <div className="ml-pp__manage">
              <button type="button" className="ml-pp__link" onClick={() => { void creemPortal().then(ok => { if (!ok) setMsg("failed"); }); }}>{t.manage}</button>
            </div>
          )}
          {live && !CREEM_ON && (
            <div className="ml-pp__manage">
              {live.update_url && <a href={live.update_url} target="_blank" rel="noopener noreferrer">{t.card}</a>}
              {live.cancel_url && !live.cancel_at && <a href={live.cancel_url} target="_blank" rel="noopener noreferrer">{t.cancel}</a>}
            </div>
          )}
        </div>
      )}
      {waiting && <div className="ml-pp__status" role="status"><span className="ml-pp__spin" aria-hidden /> <div><strong>{t.activating}</strong></div></div>}
      {msg && <div className={`ml-pp__status${msg === "premDone" ? " ml-pp__status--ok" : " ml-pp__status--warn"}`} role={msg === "premDone" ? "status" : "alert"}>{t[msg]}</div>}

      <section className="ml-pp__plans" id="planes">
        <article className="ml-pp__plan">
          <h2>{t.free.name}</h2>
          <p className="ml-pp__price"><b>0 USD</b> <span>{t.free.per}</span></p>
          <p className="ml-pp__lead">{t.free.lead}</p>
          <ul>{t.free.perks.map(x => <li key={x}><Check on />{x}</li>)}</ul>
          <a className="ml-pp__btn ml-pp__btn--ghost" href={user ? "/dashboard" : "/login?mode=register"}>{user && !isPrem ? t.current : t.start}</a>
        </article>

        <article className="ml-pp__plan ml-pp__plan--prem">
          <span className="ml-pp__tag">{t.prem.tag}</span>
          <h2><PremiumBadge size={30} title={null} /> Premium</h2>
          <p className="ml-pp__price"><b>{priceLabel("premium", lang)} USD</b> <span>{t.prem.per}</span></p>
          {trialShown && !isPrem && !CREEM_ON && <span className="ml-pp__trial">{t.trialTag}</span>}
          <p className="ml-pp__lead ml-pp__lead--lima">{t.prem.lead}</p>
          <ul>{t.prem.perks.map(x => <li key={x}><Check on />{x}</li>)}</ul>
          <div className="ml-pp__row">
            <button type="button" className="ml-pp__btn ml-pp__btn--lima" disabled={premDisabled} onClick={buyPrem}>{premLabel}</button>
            {!CREEM_ON && <button type="button" className="ml-pp__giftbtn" aria-label={t.gift} title={t.gift} disabled={!open}
              onClick={() => { if (!user) { window.location.href = "/login?mode=login&next=%2Fpro"; return; } track("paywall_open", { plan: "premium", from: "pro_gift" }); setGifting(true); }}>
              <GiftIcon size={20} />
            </button>}
          </div>
          {CREEM_ON && trialShown && <p className="ml-pp__bundle">{t.bundle}</p>}
          <SecurePay lang={lang} />
          {trialShown && !isPrem && !CREEM_ON && <p className="ml-pp__fine">{t.trialFine(priceLabel("pro", lang))}</p>}
        </article>

        <article className="ml-pp__plan">
          <h2><img src={PRO_BADGE} alt="" width={30} height={30} /> Pro</h2>
          <p className="ml-pp__price"><b>{priceLabel("pro", lang)} USD</b> <span>{t.pro.per}</span></p>
          <p className="ml-pp__lead">{user && !isPrem && open ? t.proNeedsPrem : trialShown && isPrem && !me ? t.proLeadTrial : t.pro.lead}</p>
          <ul>{t.pro.perks.map(x => <li key={x}><Check on />{x}</li>)}</ul>
          <button type="button" className="ml-pp__btn ml-pp__btn--white" disabled={proDisabled} onClick={() => buy("pro")}>{proLabel("pro")}</button>
        </article>
      </section>

      {!CREEM_ON && <section className="ml-pp__founder" id="fundador">
        <img src={FOUNDER_BADGE} alt="" width={46} height={46} />
        <div>
          <b>{t.founder(priceLabel("founder", lang))}</b>
          <span>{t.founderLead}</span>
        </div>
        <button type="button" className="ml-pp__btn ml-pp__btn--gold" disabled={proDisabled} onClick={() => buy("founder")}>
          {me?.tier === "founder" ? t.current : open && !(user && (hasSub || me)) && busy !== "founder" ? t.seeFounder : proLabel("founder")}
        </button>
      </section>}

      <SecurePay full lang={lang} />

      {hasSub && <p className="ml-pp__note">{t.change}</p>}

      <section className="ml-pp__cmp" aria-labelledby="pp-cmp">
        <h2 id="pp-cmp">{t.compare}</h2>
        <p>{t.compareSub}</p>
        <div className="ml-pp__scroll">
          <table>
            <thead>
              <tr>
                <th scope="col"><span className="ml-pp__sr">{lang === "es" ? "Función" : "Feature"}</span></th>
                <th scope="col">{t.free.name}<small>0 USD</small></th>
                <th scope="col" className="ml-pp__hl"><span className="ml-pp__th"><PremiumBadge size={16} title={null} /> Premium</span><small>{priceLabel("premium", lang)} USD {t.once}{trialShown && <em className="ml-pp__thtrial">{t.trialPerk}</em>}</small></th>
                <th scope="col">Pro<small>{priceLabel("pro", lang)} USD {t.month}</small></th>
                {!CREEM_ON && <th scope="col">{t.name.founder}<small>{priceLabel("founder", lang)} USD {t.month}</small></th>}
              </tr>
            </thead>
            {TABLE.map(g => (
              <tbody key={g.es}>
                <tr className="ml-pp__grp"><th scope="rowgroup" colSpan={CREEM_ON ? 4 : 5}>{g[lang]}</th></tr>
                {g.rows.filter(r => !(CREEM_ON && (r.gift || r.founder))).map(r => (
                  <tr key={r.es}>
                    <th scope="row">{r[lang]}</th>
                    {/* Con Creem no se vende Fundador: sin su columna. */}
                    {(CREEM_ON ? r.c.slice(0, 3) : r.c).map((c, k) => (
                      <td key={k} className={k === 1 ? "ml-pp__hl" : undefined}>{typeof c === "boolean" ? <Check on={c} /> : <span className="ml-pp__val">{cellText(c)}</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
            <tfoot>
              <tr>
                <th />
                <td><a className="ml-pp__mini ml-pp__mini--ghost" href={user ? "/dashboard" : "/login?mode=register"}>{t.start}</a></td>
                <td className="ml-pp__hl"><button type="button" className="ml-pp__mini ml-pp__mini--lima" disabled={premDisabled} onClick={buyPrem}>{isPrem ? "✓" : t.buyShort}</button></td>
                <td><button type="button" className="ml-pp__mini ml-pp__mini--white" disabled={proDisabled} onClick={() => buy("pro")}>{me?.tier === "pro" ? "✓" : trialShown && isPrem ? t.tryFree : t.buy("Pro")}</button></td>
                {!CREEM_ON && <td><button type="button" className="ml-pp__mini ml-pp__mini--gold" disabled={proDisabled} onClick={() => buy("founder")}>{me?.tier === "founder" ? "✓" : t.name.founder}</button></td>}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <p className="ml-pp__foot">{t.foot} <a href="/reembolsos">{t.refunds}</a></p>
      <LegalLinks lang={lang} />
      {gifting && <GiftDialog from="pro_page" onClose={() => setGifting(false)} />}
      {confirm && <CreemProConfirm lang={lang} from={from.current} onClose={() => setConfirm(false)} />}
    </main>
  );
}

/* 2026-12-10 (maqueta 4): dark, lime for Premium, gold for Fundador. */
const CSS = `
.ml-pp{min-height:100dvh;color:#F5F5F7;font:400 15px/1.45 var(--ml-font,system-ui);letter-spacing:-.01em;padding:0 20px 40px;box-sizing:border-box;
  background:radial-gradient(60% 40% at 15% 0%,rgba(198,244,50,.13),transparent 70%),radial-gradient(50% 40% at 95% 30%,rgba(90,110,255,.12),transparent 70%),#111114}
.ml-pp *{box-sizing:border-box}
.ml-pp a{color:inherit}
.ml-pp__top{max-width:1180px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;padding:18px 0;gap:12px}
.ml-pp__brand{display:flex;align-items:center;gap:9px;font-weight:800;font-size:20px;text-decoration:none;letter-spacing:-.03em}
.ml-pp__brand img{border-radius:8px}
.ml-pp__topr{display:flex;align-items:center;gap:10px}
.ml-pp__pill{height:34px;display:inline-flex;align-items:center;padding:0 14px;border-radius:999px;text-decoration:none;font-weight:650;font-size:13.5px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);background:rgba(255,255,255,.05)}
.ml-pp .ml-legal__lang,.ml-pp [aria-pressed]{color:inherit}
.ml-pp__hero{text-align:center;margin:34px auto 30px;max-width:820px}
.ml-pp__hero h1{margin:0 0 10px;font-size:clamp(32px,5.4vw,56px);font-weight:800;letter-spacing:-.045em;line-height:1.05}
.ml-pp__hero p{margin:0;font-size:17px;color:rgba(245,245,247,.62)}
.ml-pp__plans{max-width:1180px;margin:0 auto;display:grid;grid-template-columns:1fr 1.12fr 1fr;gap:18px;align-items:stretch}
.ml-pp__plan{position:relative;display:flex;flex-direction:column;padding:26px 24px 24px;border-radius:22px;background:rgba(255,255,255,.035);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}
.ml-pp__plan--prem{background:linear-gradient(180deg,rgba(198,244,50,.09),rgba(198,244,50,.03));box-shadow:inset 0 0 0 1.5px rgba(198,244,50,.55),0 20px 60px -20px rgba(198,244,50,.3);margin-top:-12px}
.ml-pp__tag{position:absolute;top:-13px;left:50%;transform:translateX(-50%);white-space:nowrap;height:26px;display:inline-flex;align-items:center;padding:0 12px;border-radius:999px;
  font:800 11.5px var(--ml-font,system-ui);letter-spacing:.06em;color:#1d2600;background:linear-gradient(180deg,#e2ff7a,#b5e61d)}
.ml-pp__plan h2{display:flex;align-items:center;gap:10px;margin:0;font-size:26px;font-weight:800;letter-spacing:-.03em}
.ml-pp__price{margin:16px 0 4px;color:rgba(245,245,247,.6);font-size:16px}
.ml-pp__price b{font-size:44px;font-weight:800;letter-spacing:-.04em;color:#F5F5F7}
.ml-pp__lead{margin:0 0 16px;color:rgba(245,245,247,.6);font-size:15px}
.ml-pp__lead--lima{color:#C6F432;font-weight:700}
.ml-pp__trial{align-self:flex-start;margin:6px 0 12px;padding:7px 12px;border-radius:10px;font:800 14px var(--ml-font,system-ui);letter-spacing:.05em;color:#C6F432;background:rgba(198,244,50,.12);box-shadow:inset 0 0 0 1px rgba(198,244,50,.45)}
.ml-pp__fine{margin:12px 0 0;font-size:12.5px;line-height:1.4;color:rgba(245,245,247,.5)}
.ml-pp__bundle{margin:12px 0 0;font-size:14px;line-height:1.45;font-weight:600;color:#C6F432}
.ml-pp__plan ul{list-style:none;margin:0 0 22px;padding:0;display:flex;flex-direction:column;gap:11px;flex:1;font-size:15.5px}
.ml-pp__plan li{display:flex;gap:12px;align-items:flex-start}
.ml-pp__plan li svg{flex:none;margin-top:1px}
.ml-pp__ok circle{fill:#C6F432;fill-opacity:.2}
.ml-pp__ok path{fill:none;stroke:#C6F432;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ml-pp__no path{stroke:rgba(245,245,247,.3);stroke-width:1.6;stroke-linecap:round}
.ml-pp__row{display:flex;gap:10px}
.ml-pp__btn{flex:1;height:50px;display:inline-flex;align-items:center;justify-content:center;padding:0 18px;border:0;border-radius:999px;cursor:pointer;text-decoration:none;
  font:700 16px var(--ml-font,system-ui);letter-spacing:-.01em}
.ml-pp__btn:disabled,.ml-pp__mini:disabled,.ml-pp__giftbtn:disabled{opacity:.55;cursor:default}
.ml-pp__plan > .ml-pp__btn{flex:none}
.ml-pp__btn--ghost{color:#F5F5F7;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
.ml-pp__btn--lima{color:#1d2600;background:linear-gradient(180deg,#e2ff7a,#b5e61d 55%,#a3d414);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 10px 24px -10px rgba(198,244,50,.7)}
.ml-pp__btn--white{color:#111;background:linear-gradient(180deg,#fff,#e4e4e8)}
.ml-pp__btn--gold{flex:none;height:40px;font-size:15px;color:#3f2c00;background:linear-gradient(180deg,#ffe58a,#f2b632)}
.ml-pp__giftbtn{flex:none;width:50px;height:50px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;color:#C6F432;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
.ml-pp__founder{max-width:1180px;margin:22px auto 0;display:flex;align-items:center;gap:16px;padding:14px 20px;border-radius:18px;
  background:linear-gradient(90deg,rgba(242,182,50,.1),rgba(255,255,255,.03));box-shadow:inset 0 0 0 1px rgba(242,182,50,.35)}
.ml-pp__founder div{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.ml-pp__founder b{font-size:17px}
.ml-pp__founder span{color:rgba(245,245,247,.6);font-size:14px}
.ml-pp__status{max-width:1180px;margin:0 auto 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 16px;font-size:14px;border-radius:16px;background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}
.ml-pp__status div{display:flex;flex-direction:column;gap:2px}
.ml-pp__status span{color:rgba(245,245,247,.62)}
.ml-pp__status--warn{box-shadow:inset 0 0 0 1px rgba(255,170,40,.55)}
.ml-pp__status--ok{box-shadow:inset 0 0 0 1px rgba(198,244,50,.55)}
.ml-pp__manage{margin-left:auto;display:flex;gap:12px}
.ml-pp__manage a,.ml-pp__foot a,.ml-pp__link{color:#C6F432;font-weight:650}
.ml-pp__link{border:0;background:none;padding:0;cursor:pointer;font:inherit;font-weight:650}
.ml-pp__spin{width:18px;height:18px;border-radius:50%;border:2px solid rgba(198,244,50,.3);border-top-color:#C6F432;animation:mlppspin .8s linear infinite}
@keyframes mlppspin{to{transform:rotate(360deg)}}
.ml-pp__note{max-width:1180px;margin:14px auto 0;font-size:13px;color:rgba(245,245,247,.55);text-align:center}
.ml-pp__cmp{max-width:1180px;margin:70px auto 0;text-align:center}
.ml-pp__cmp h2{margin:0;font-size:clamp(26px,3.6vw,38px);font-weight:800;letter-spacing:-.04em}
.ml-pp__cmp > p{margin:6px 0 22px;color:rgba(245,245,247,.6)}
.ml-pp__scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.ml-pp table{width:100%;min-width:640px;border-collapse:collapse;text-align:center;font-size:15px}
.ml-pp thead th{padding:16px 8px 14px;font-size:17px;font-weight:750;vertical-align:bottom}
.ml-pp thead th small{display:block;font-size:12.5px;font-weight:500;color:rgba(245,245,247,.55);margin-top:3px}
.ml-pp__th{display:inline-flex;align-items:center;gap:6px}
.ml-pp__thtrial{display:block;font-style:normal;font-weight:750;color:#C6F432}
.ml-pp th[scope=row]{text-align:left;font-weight:450;padding:15px 16px;width:40%}
.ml-pp tbody tr{border-top:1px solid rgba(255,255,255,.07)}
.ml-pp td{padding:12px 8px}
.ml-pp__grp th{text-align:left;padding:22px 16px 10px;font-size:12.5px;font-weight:750;letter-spacing:.1em;text-transform:uppercase;color:rgba(245,245,247,.5)}
.ml-pp__hl{background:rgba(198,244,50,.06)}
.ml-pp thead .ml-pp__hl{border-radius:14px 14px 0 0;box-shadow:inset 0 1.5px 0 rgba(198,244,50,.45)}
.ml-pp tfoot .ml-pp__hl{border-radius:0 0 14px 14px}
.ml-pp__grp th{background:none}
.ml-pp__val{font-weight:700}
.ml-pp__sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.ml-pp tfoot td{padding:18px 6px 20px}
.ml-pp tfoot{border-top:1px solid rgba(255,255,255,.07)}
.ml-pp__mini{height:36px;display:inline-flex;align-items:center;padding:0 16px;border:0;border-radius:999px;cursor:pointer;text-decoration:none;font:700 14px var(--ml-font,system-ui)}
.ml-pp__mini--ghost{background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}
.ml-pp__mini--lima{color:#1d2600;background:linear-gradient(180deg,#e2ff7a,#b5e61d)}
.ml-pp__mini--white{color:#111;background:#fff}
.ml-pp__mini--gold{color:#3f2c00;background:linear-gradient(180deg,#ffe58a,#f2b632)}
.ml-pp__foot{max-width:1180px;margin:30px auto 0;text-align:center;font-size:13.5px;color:rgba(245,245,247,.5)}
.ml-pp button:focus-visible,.ml-pp a:focus-visible{outline:2px solid #9ED8FF;outline-offset:3px}
@media (max-width:900px){
  .ml-pp{padding:0 14px 32px}
  .ml-pp__hero{margin:16px auto 26px}
  .ml-pp__hero p{font-size:15px}
  .ml-pp__plans{grid-template-columns:1fr;gap:22px}
  .ml-pp__plan--prem{order:-1;margin-top:0}
  .ml-pp__price b{font-size:38px}
  .ml-pp__founder{flex-wrap:wrap}
  .ml-pp__founder .ml-pp__btn{width:100%}
}
@media (max-width:600px){
  .ml-pp table{min-width:0;font-size:12.5px;table-layout:fixed}
  .ml-pp th[scope=row]{width:36%;padding:12px 6px 12px 8px;font-size:12.5px}
  .ml-pp td{padding:10px 2px}
  .ml-pp thead th{font-size:12.5px;padding:12px 2px 10px}
  .ml-pp thead th small{font-size:10px}
  .ml-pp__th svg{display:none}
  .ml-pp__grp th{padding:18px 8px 8px;font-size:11px}
  .ml-pp__mini{height:32px;padding:0 8px;font-size:11.5px}
  .ml-pp tfoot td{padding:14px 1px}
}
@media (prefers-reduced-motion:reduce){.ml-pp__spin{animation:none}}
`;
