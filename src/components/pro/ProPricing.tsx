"use client";
/**
 * /pro: Premium (pago único, de por vida) y Pro (mensual), en español e inglés.
 * 2026-11-30 Pro/Fundador (Paddle) · 2026-12-10 Premium · 2026-12-16 Creem (bundle: 4,99 hoy = Premium + 30 días de Pro).
 * 2026-12-19 (v3, con el zorrito): es a donde llevan todos los paywalls (?from=motivo&plan=premium|pro&back=ruta).
 *  - Arriba: el zorrito y un título que sigue lo que la persona quiso hacer (saleCopy del motivo).
 *  - Dos planes lado a lado (uno abajo del otro en el celular, el destacado primero): Premium = pago único para siempre;
 *    Pro = mensual, se suma a Premium. Cada uno con sus beneficios con ícono; el que la persona quiso usar, marcado.
 *    Un botón de compra por plan según el estado real de la cuenta (pickOffer); en el celular, una barra fija abajo con
 *    la compra del plan destacado.
 *  - Garantías (pago seguro, 14 días, cancelas cuando quieras), comparativa corta y 4 preguntas.
 * La compra no cambió: el webhook da el plan; esta página abre el checkout y espera a que la base lo diga.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { PRO_BADGE, FOUNDER_BADGE, LIMITS, serialLabel, type ProTier } from "@/lib/proCore";
import { PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { PADDLE_TOKEN, PRO_TRIAL_ON, priceLabel, loadPaddle, openCheckout } from "@/lib/paddle";
import { buyPremium, proTrialFor, type BuyResult } from "@/lib/premiumBuy";
import { loadMyPro } from "@/lib/pro";
import { track } from "@/lib/track";
import { useLang } from "@/lib/i18n/useLang";
import { setLang, type Lang } from "@/lib/i18n/lang";
import { LegalLinks } from "@/components/site/LegalPage";
import { GiftDialog } from "@/components/premium/PremiumPaywall";
import { PremiumBadge } from "@/components/premium/PremiumBits";
import { CREEM_LIVE, CREEM_ON } from "@/lib/payProvider";
import { creemCheckout, creemPortal, creemStatus } from "@/lib/creemBuy";
import { CloseGlyph, saleNums, salePrices } from "@/components/sales/SaleWindow";
import { pickOffer, premiumPerks, proPerks, safeBack, saleCopy, type Perk, type PerkKey, type SalePlan } from "@/components/sales/salesCopy";
import { Fox, PerkIcon, type FoxPose } from "@/components/sales/Fox";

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

/** Estado forzado para la vista previa (/dev/ventas): la misma página sin leer la base. */
export interface ProPagePreview { signedIn: boolean; premium: boolean; pro: boolean; bundle: boolean; from?: string; plan?: SalePlan; msg?: "" | "slow" | "failed" | "premDone" | "proDone" }

const PROVIDER = CREEM_ON ? "Creem" : "Paddle";

function txt(lang: Lang) {
  const es = lang === "es";
  const p = salePrices(lang);
  const usd = (x: string) => (es ? `${x} USD` : `$${x}`);
  return {
    usd,
    here: es ? "Planes" : "Plans",
    enter: es ? "Entrar" : "Log in", myCard: es ? "Ir a mi card" : "Go to my card", back: es ? "Volver" : "Back",
    heroTitle: es ? "Destaca en myLand" : "Stand out on myLand",
    heroSub: es ? "Tu card y la comunidad son gratis. Premium y Pro le suman brillo, lugar y alcance." : "Your card and the community are free. Premium and Pro add shine, room and reach.",
    premName: "Premium", proName: "Pro",
    premTag: es ? "Para siempre" : "Forever",
    proTag: es ? "Para destacar" : "To stand out",
    premPitch: es ? "Tu card con brillo e insignia. Pagas una vez y es tuyo." : "Your card with shine and a badge. Pay once and it's yours.",
    proPitch: es ? "Todo Premium, más lugar, música, mascotas y alcance." : "All of Premium, plus room, music, pets and reach.",
    once: es ? "una sola vez" : "one time",
    month: es ? "al mes" : "a month",
    sought: es ? "Lo que buscabas" : "What you wanted",
    popular: es ? "Empieza aquí" : "Start here",
    plusPrem: es ? "Todo lo de Premium, y además:" : "Everything in Premium, plus:",
    trialRibbon: (d: number) => (es ? `${d} días gratis con Premium` : `${d} days free with Premium`),
    ctaPremium: es ? `Obtener Premium · ${usd(p.premium)}` : `Get Premium · ${usd(p.premium)}`,
    ctaPremiumSub: (bundle: boolean) => (bundle ? (es ? `Incluye ${p.days} días de Pro gratis` : `Includes ${p.days} days of Pro free`) : (es ? "Pago único, no se renueva" : "One payment, never renews")),
    ctaTrial: es ? `Probar Pro ${p.days} días gratis` : `Try Pro free for ${p.days} days`,
    ctaTrialSub: es ? `Con Premium · hoy pagas ${usd(p.premium)}` : `With Premium · you pay ${usd(p.premium)} today`,
    ctaPro: es ? `Suscribirme a Pro · ${usd(p.pro)}/mes` : `Subscribe to Pro · ${usd(p.pro)}/mo`,
    ctaProSub: es ? "Cancelas cuando quieras y Premium queda" : "Cancel anytime and Premium stays",
    needPrem: es ? "Pro se suma a Premium: primero Premium, después Pro cuando quieras." : "Pro builds on Premium: get Premium first, then Pro whenever you want.",
    owned: es ? "Ya es tuyo" : "Already yours",
    trialTerms: es ? `Después de los ${p.days} días, ${usd(p.pro)}/mes si no lo cancelas. Premium queda siempre.` : `After ${p.days} days, ${usd(p.pro)}/mo unless you cancel. Premium stays forever.`,
    already: (t: string) => (es ? `Ya eres ${t}` : `You're ${t}`),
    ends: (d: string, keep: boolean) => (es ? `Se termina el ${d}. No se te va a volver a cobrar.${keep ? " Te quedas con Premium." : ""}` : `Ends on ${d}. You won't be charged again.${keep ? " You keep Premium." : ""}`),
    pastDue: es ? "No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro." : "We couldn't charge your renewal. Update your card to keep Pro.",
    renews: (d: string) => (es ? `Se renueva el ${d}.` : `Renews on ${d}.`),
    trialing: (d: string) => (es ? `Prueba hasta el ${d}. Después, ${usd(p.pro)} al mes si no lo cancelas.` : `Trial until ${d}. Then ${usd(p.pro)} a month unless you cancel.`),
    manual: es ? "Activado a mano." : "Activated manually.",
    manage: es ? "Administrar" : "Manage", card: es ? "Cambiar tarjeta" : "Update card", cancel: es ? "Cancelar" : "Cancel",
    activating: es ? "¡Gracias! Activando tu plan…" : "Thank you! Activating your plan…",
    premDone: [es ? "¡Ya eres Premium!" : "You're Premium!", es ? "Tu insignia y tus efectos ya se ven en tu card." : "Your badge and effects already show on your card."],
    proDone: [es ? "¡Ya eres Pro!" : "You're Pro!", es ? "Música, mascotas y más lugar ya están desbloqueados." : "Music, pets and more room are unlocked."],
    slow: es ? "El pago salió bien. Tu plan puede tardar unos minutos en activarse: recarga esta página en un rato." : "Your payment went through. Your plan can take a few minutes to activate: reload this page in a bit.",
    failed: es ? "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo." : "Couldn't open the checkout. Check your connection (or ad blocker) and try again.",
    opening: es ? `Abriendo ${PROVIDER}…` : `Opening ${PROVIDER}…`,
    closed: es ? "Los pagos vuelven muy pronto." : "Payments are back very soon.",
    startFree: es ? "Empezar gratis" : "Start for free",
    gift: es ? "Regalar Premium" : "Gift Premium",
    founder: es ? `Fundador · ${usd(priceLabel("founder", lang))}/mes` : `Founder · ${usd(priceLabel("founder", lang))}/mo`,
    trust: [
      ["shield", es ? `Pago seguro con ${PROVIDER}` : `Secure payment with ${PROVIDER}`],
      ["refund", es ? "14 días de garantía" : "14-day guarantee"],
      ["cancel", es ? "Pro se cancela cuando quieras" : "Cancel Pro anytime"],
    ] as [string, string][],
    cmpTitle: es ? "Gratis, Premium y Pro" : "Free, Premium and Pro",
    faqTitle: es ? "Preguntas" : "Questions",
    faqs: (es ? [
      ["¿Premium se paga una sola vez?", `Sí. Es un pago único de ${usd(p.premium)} y no se renueva: la insignia, los efectos y lo demás quedan para siempre en tu cuenta.`],
      ["¿Cuál es la diferencia entre Premium y Pro?", "Premium es para tu card: insignia, efectos, stickers y posts con estilo, para siempre. Pro es mensual y suma lo que te hace destacar: más lugar, música, mascotas y tus posts más arriba en el Feed."],
      ["¿Cómo cancelo Pro?", "Desde esta página, con «Administrar». No se te vuelve a cobrar, Pro sigue hasta el final del período pago y Premium queda."],
      ["¿Cómo pago?", `En la página segura de ${PROVIDER}, con los medios de pago de tu país. Si tu banco rechaza la tarjeta, revisa que tenga habilitadas las compras internacionales.`],
      ["¿Hay reembolso?", "Sí: 14 días de garantía. Escríbenos y te devolvemos el pago."],
    ] : [
      ["Is Premium a one-time payment?", `Yes. It's a single payment of ${usd(p.premium)} and it never renews: the badge, the effects and the rest stay on your account forever.`],
      ["What's the difference between Premium and Pro?", "Premium is for your card: badge, effects, stickers and styled posts, forever. Pro is monthly and adds what makes you stand out: more room, music, pets and your posts higher in the Feed."],
      ["How do I cancel Pro?", "From this page, with «Manage». You won't be charged again, Pro lasts until the end of the paid period and Premium stays."],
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
    [es ? "Insignia verificada" : "Verified badge", false, true, true],
    [es ? "Efectos de card" : "Card effects", false, true, true],
    [es ? "Diseño de posts" : "Post design", false, true, true],
    ["Stickers", 0, PREMIUM_PUBLISH.stickers, LIMITS.pro.stickers],
    [es ? "Imágenes" : "Images", 0, PREMIUM_PUBLISH.images, LIMITS.pro.images],
    [es ? "Música y mascotas" : "Music and pets", false, false, true],
    [es ? "Cajas y blinkies en posts" : "Post boxes and blinkies", false, false, true],
    [es ? "Más arriba en el Feed" : "Higher in the Feed", false, false, true],
  ];
  const cell = (c: Cell, k: number) => (
    <td key={k} data-col={k}>{typeof c === "boolean"
      ? (c ? <svg width="14" height="14" viewBox="0 0 16 16" aria-label={es ? "Sí" : "Yes"}><path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        : <span className="p4-no" aria-label="No">–</span>)
      : <b>{c}</b>}</td>
  );
  return (
    <table className="p4-cmp">
      <thead>
        <tr>
          <th scope="col"><span className="p4-sr">{es ? "Función" : "Feature"}</span></th>
          <th scope="col" data-col={0}>{es ? "Gratis" : "Free"}</th>
          <th scope="col" data-col={1}>Premium</th>
          <th scope="col" data-col={2}>Pro</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, ...cells]) => <tr key={name}><th scope="row">{name}</th>{cells.map(cell)}</tr>)}
      </tbody>
    </table>
  );
}

function PerkList({ list, hl, soughtLabel }: { list: Perk[]; hl?: PerkKey; soughtLabel: string }) {
  return (
    <ul className="p4-perks">
      {list.map(p => (
        <li key={p.key} data-hl={p.key === hl ? "" : undefined}>
          <span className="p4-perks__i"><PerkIcon k={p.key} size={19} /></span>
          <span className="p4-perks__t"><b>{p.text}{p.key === hl && <em>{soughtLabel}</em>}</b><small>{p.sub}</small></span>
        </li>
      ))}
    </ul>
  );
}

interface Action { label: string; sub?: string; run: () => void; kind: SalePlan }

function BuyButton({ a, busy, disabled }: { a: Action; busy: string | null; disabled?: boolean }) {
  return (
    <button type="button" className={`ml-go ml-go--${a.kind} ml-go--big`} onClick={a.run} disabled={disabled || !!busy}>
      {busy ? <span>{busy}</span> : <span className="ml-go__txt"><span>{a.label}</span>{a.sub && <small>{a.sub}</small>}</span>}
    </button>
  );
}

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
  const [msg, setMsg] = useState<"" | "slow" | "failed" | "premDone" | "proDone">(preview?.msg ?? "");
  const [gifting, setGifting] = useState(false);
  const [trialOk, setTrialOk] = useState(!!preview?.bundle);
  const [q, setQ] = useState<{ from: string; plan: SalePlan | null; back: string | null }>({ from: preview?.from ?? "pro_page", plan: preview?.plan ?? null, back: null });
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
      setQ({ from: sp.get("from")?.slice(0, 32) || "pro_page", plan: plan === "pro" || plan === "premium" ? plan : null, back: safeBack(sp.get("back")) });
    } catch { /* sin URL */ }
    sessionUser(sb).then(u => { if (!alive) return; setUser(u); if (u) void refresh(u); }).catch(() => { if (alive) setUser(null); });
    return () => { alive = false; };
  }, [sb, refresh, preview]);

  // Creem: back from Creem's payment page (?creem=premium|pro). Wait for the webhook.
  useEffect(() => {
    if (!CREEM_ON || !user || preview) return;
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
          setMsg(back === "premium" ? "premDone" : "proDone");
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

  // Pro (ya es Premium) y, con Paddle, Fundador. Con Creem abre su checkout de Pro.
  const buy = async (tier: ProTier) => {
    if (preview) return;
    if (!user) { login(); return; }
    setMsg(""); setBusy(tier);
    if (CREEM_ON) {
      const r = await creemCheckout("pro", from.current);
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
  const heroFox: FoxPose = msg === "premDone" || msg === "proDone" ? "boba" : msg === "failed" ? "dizzy" : offer === "closed" ? "sleep" : fromCopy ? (fromCopy.fox === "peek" ? "point" : fromCopy.fox) : "point";

  // Botón de cada plan según el estado real de la cuenta.
  const premAction: Action | null = !isPrem && open ? { kind: "premium", label: t.ctaPremium, sub: t.ctaPremiumSub(offer === "bundle"), run: () => { void buyPrem(); } } : null;
  const proAction: Action | null = !open || isPro ? null
    : offer === "pro" ? { kind: "pro", label: t.ctaPro, sub: t.ctaProSub, run: () => { void buy("pro"); } }
    : offer === "bundle" ? { kind: "pro", label: t.ctaTrial, sub: t.ctaTrialSub, run: () => { void buyPrem(); } }
    : null;
  const mainAction = featured === "pro" ? (proAction ?? premAction) : (premAction ?? proAction);

  const premCard = (
    <article className="p4-plan p4-plan--premium" data-featured={featured === "premium" ? "" : undefined} aria-labelledby="p4-prem">
      <header className="p4-plan__head">
        <span className="p4-plan__badge"><PremiumBadge size={30} title={null} /></span>
        <div className="p4-plan__name"><h2 id="p4-prem">{t.premName}</h2><span>{t.premTag}</span></div>
        {featured === "premium" && !isPrem && <span className="p4-plan__flag">{t.popular}</span>}
      </header>
      <p className="p4-plan__pitch">{t.premPitch}</p>
      <div className="p4-plan__price"><b>{t.usd(prices.premium)}</b><span>{t.once}</span></div>
      <PerkList list={premiumPerks(lang, n)} hl={hl} soughtLabel={t.sought} />
      <div className="p4-plan__foot">
        {isPrem ? <p className="p4-owned"><PerkIcon k="check" size={18} />{t.owned}</p>
          : premAction ? <BuyButton a={premAction} busy={busy === "premium" || waiting ? busyLabel : null} disabled={loading} />
          : <p className="p4-plan__note">{t.closed}</p>}
      </div>
    </article>
  );

  const proCard = (
    <article className="p4-plan p4-plan--pro" data-featured={featured === "pro" ? "" : undefined} aria-labelledby="p4-pro">
      {offer === "bundle" && <span className="p4-ribbon">{t.trialRibbon(prices.days)}</span>}
      <header className="p4-plan__head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="p4-plan__badge"><img src={me?.tier === "founder" ? FOUNDER_BADGE : PRO_BADGE} alt="" width={30} height={30} /></span>
        <div className="p4-plan__name"><h2 id="p4-pro">{t.proName}</h2><span>{t.proTag}</span></div>
      </header>
      <p className="p4-plan__pitch">{t.proPitch}</p>
      <div className="p4-plan__price"><b>{t.usd(prices.pro)}</b><span>{t.month}</span></div>
      <p className="p4-plus">{t.plusPrem}</p>
      <PerkList list={proPerks(lang, n)} hl={hl} soughtLabel={t.sought} />
      <div className="p4-plan__foot">
        {isPro ? <p className="p4-owned p4-owned--pro"><PerkIcon k="check" size={18} />{t.owned}</p>
          : proAction ? <BuyButton a={proAction} busy={(busy === "pro" || (busy === "premium" && offer === "bundle") || waiting) ? busyLabel : null} disabled={loading} />
          : open ? <p className="p4-plan__note">{t.needPrem}</p> : <p className="p4-plan__note">{t.closed}</p>}
        {offer === "bundle" && <p className="p4-terms">{t.trialTerms}</p>}
      </div>
    </article>
  );

  const done = msg === "premDone" || msg === "proDone" ? t[msg] : null;

  // Celular: la barra fija con la compra sale solo cuando el botón del plan destacado no está en pantalla.
  const [footSeen, setFootSeen] = useState(false);
  useEffect(() => {
    const el = document.querySelector(".p4-plan[data-featured] .p4-plan__foot");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setFootSeen(e.isIntersecting), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [featured, isPrem, isPro]);

  return (
    <main className="ml-pro4" data-no-i18n lang={lang} data-has-bar={mainAction && !done ? "" : undefined}>
      <header className="p4-menubar">
        <a href="/" className="p4-brand">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/app/icon-192.png" alt="" width={18} height={18} />myLand</a>
        <span className="p4-menubar__here">{t.here}</span>
        <div className="p4-menubar__r">
          <div className="p4-seg" role="group" aria-label="Idioma / Language">
            <button type="button" aria-pressed={lang === "es"} onClick={() => setLang("es")}>ES</button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
          {user ? <a href={homeHref} className="p4-menubar__link">{q.back ? t.back : t.myCard}</a> : user === null ? <a href="#" onClick={e => { e.preventDefault(); login(); }} className="p4-menubar__link">{t.enter}</a> : null}
          <a className="p4-x" href={homeHref} aria-label={es ? "Cerrar" : "Close"}><CloseGlyph /></a>
        </div>
      </header>

      <div className="p4-wrap">
        <section className="p4-hero" aria-labelledby="p4-h1">
          <Fox pose={heroFox} width={150} className="p4-hero__fox" eager />
          <div className="p4-hero__txt">
            {done ? (
              <>
                <h1 id="p4-h1" className="p4-h1">{done[0]}</h1>
                <p className="p4-lead">{done[1]}</p>
                <a className="ml-go ml-go--premium p4-hero__go" href={homeHref}><span>{q.back ? t.back : t.myCard}</span><PerkIcon k="arrow" size={18} /></a>
              </>
            ) : me ? (
              <>
                <h1 id="p4-h1" className="p4-h1">{t.already(me.tier === "founder" ? `Fundador ${serialLabel(me.serial)}` : "Pro")}</h1>
                <div className="p4-status" role="status">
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
                  {live && CREEM_ON && <button type="button" className="p4-btn" onClick={() => { void creemPortal().then(ok => { if (!ok) setMsg("failed"); }); }}>{t.manage}</button>}
                  {live && !CREEM_ON && live.update_url && <a className="p4-btn" href={live.update_url} target="_blank" rel="noopener noreferrer">{t.card}</a>}
                  {live && !CREEM_ON && live.cancel_url && !live.cancel_at && <a className="p4-btn" href={live.cancel_url} target="_blank" rel="noopener noreferrer">{t.cancel}</a>}
                </div>
              </>
            ) : (
              <>
                <h1 id="p4-h1" className="p4-h1">{fromCopy?.title ?? t.heroTitle}</h1>
                <p className="p4-lead">{fromCopy?.sub ?? t.heroSub}</p>
              </>
            )}
          </div>
        </section>

        {waiting && <div className="p4-status p4-status--wide" role="status"><span className="p4-spin" aria-hidden /><div><strong>{t.activating}</strong></div></div>}
        {(msg === "slow" || msg === "failed") && <div className="p4-status p4-status--wide p4-status--warn" role="alert">{t[msg]}</div>}

        <div className="p4-plans" data-first={featured}>
          {premCard}
          {proCard}
        </div>

        <ul className="p4-trust">
          {t.trust.map(([k, s]) => <li key={k}><PerkIcon k={k} size={18} />{s}</li>)}
        </ul>

        {!CREEM_ON && open && !me && (
          <div className="p4-extra">
            <button type="button" className="p4-btn" onClick={() => { if (!user) { login(); return; } track("paywall_open", { plan: "premium", from: "pro_gift" }); setGifting(true); }}>{t.gift}</button>
            {!live && isPrem && <button type="button" className="p4-btn" onClick={() => { void buy("founder"); }}>{t.founder}</button>}
          </div>
        )}

        <div className="p4-more">
          <section className="p4-box" aria-labelledby="p4-cmp-t">
            <h2 className="p4-box__t" id="p4-cmp-t">{t.cmpTitle}</h2>
            <Compare lang={lang} />
          </section>
          <section className="p4-box" aria-labelledby="p4-faq-t">
            <h2 className="p4-box__t" id="p4-faq-t">{t.faqTitle}</h2>
            <div className="p4-faq">
              {t.faqs.map(([qq, a]) => <details key={qq}><summary>{qq}</summary><p>{a}</p></details>)}
            </div>
          </section>
        </div>
        {!isPrem && user === null && <p className="p4-free"><a href="/login?mode=register">{t.startFree}</a></p>}
      </div>

      <footer className="p4-foot">
        <div>{t.foot}</div>
        <LegalLinks lang={lang} />
      </footer>

      {mainAction && !done && !footSeen && (
        <div className="p4-bar">
          <BuyButton a={mainAction} busy={busyLabel} disabled={loading} />
        </div>
      )}
      {gifting && <GiftDialog from="pro_page" onClose={() => setGifting(false)} />}
    </main>
  );
}
