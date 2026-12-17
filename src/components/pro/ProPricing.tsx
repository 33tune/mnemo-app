"use client";
/**
 * /pro: Premium (pago único, de por vida) y Pro (mensual), en español e inglés.
 * 2026-11-30 Pro/Fundador (Paddle) · 2026-12-10 Premium · 2026-12-16 Creem (bundle: 4,99 hoy = Premium + 30 días de Pro).
 * 2026-12-17 (v2): una sola ventana de MyLand OS con la tarjeta única de compra (la misma de los paywalls), que se
 * adapta a la cuenta: sin Premium → Premium + 30 días de Pro; con Premium → solo Pro; con Pro → su estado y
 * «Administrar». Al lado, 4 preguntas. Sin tablas ni imágenes de ejemplo.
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
import { CREEM_LIVE, CREEM_ON } from "@/lib/payProvider";
import { creemCheckout, creemPortal, creemStatus } from "@/lib/creemBuy";
import { OfferCard } from "@/components/sales/OfferCard";
import { CloseGlyph, saleNums, salePrices } from "@/components/sales/SaleWindow";
import { pickOffer } from "@/components/sales/salesCopy";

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
export interface ProPagePreview { signedIn: boolean; premium: boolean; pro: boolean; bundle: boolean }

const PROVIDER = CREEM_ON ? "Creem" : "Paddle";

function txt(lang: Lang) {
  const es = lang === "es";
  const p = salePrices(lang);
  const usd = (x: string) => (es ? `${x} USD` : `$${x}`);
  return {
    here: es ? "Planes" : "Plans",
    win: es ? "myLand · Planes" : "myLand · Plans",
    enter: es ? "Entrar" : "Log in", myCard: es ? "Ir a mi card" : "Go to my card",
    head: {
      bundle: [es ? "Premium es tuyo para siempre" : "Premium is yours forever", es ? `Y Pro lo pruebas ${p.days} días gratis.` : `And you try Pro free for ${p.days} days.`],
      premium: [es ? "Premium es tuyo para siempre" : "Premium is yours forever", es ? "Un solo pago. No se renueva." : "One payment. It never renews."],
      proNeedsPremium: [es ? "Premium es tuyo para siempre" : "Premium is yours forever", es ? "Un solo pago. Pro lo sumas cuando quieras." : "One payment. Add Pro whenever you want."],
      pro: [es ? "Suma Pro a tu Premium" : "Add Pro to your Premium", es ? "Ya tienes Premium. Pro le suma más lugar, música y alcance, mes a mes." : "You already have Premium. Pro adds more room, music and reach, month to month."],
      closed: [es ? "Muy pronto" : "Coming soon", es ? "Los pagos vuelven en breve." : "Payments are back shortly."],
      owned: [es ? "Ya tienes un plan" : "You already have a plan", es ? "Se está activando: en unos minutos lo ves en tu card." : "It's activating: you'll see it on your card in a few minutes."],
    } as Record<string, [string, string]>,
    already: (t: string) => (es ? `Ya eres ${t}` : `You're ${t}`),
    ends: (d: string, keep: boolean) => (es ? `Se termina el ${d}. No se te va a volver a cobrar.${keep ? " Te quedas con Premium." : ""}` : `Ends on ${d}. You won't be charged again.${keep ? " You keep Premium." : ""}`),
    pastDue: es ? "No pudimos cobrar la renovación. Actualiza tu tarjeta para no perder Pro." : "We couldn't charge your renewal. Update your card to keep Pro.",
    renews: (d: string) => (es ? `Se renueva el ${d}.` : `Renews on ${d}.`),
    trialing: (d: string) => (es ? `Prueba hasta el ${d}. Después, ${usd(p.pro)} al mes si no lo cancelas.` : `Trial until ${d}. Then ${usd(p.pro)} a month unless you cancel.`),
    manual: es ? "Activado a mano." : "Activated manually.",
    manage: es ? "Administrar" : "Manage", card: es ? "Cambiar tarjeta" : "Update card", cancel: es ? "Cancelar" : "Cancel",
    activating: es ? "¡Gracias! Activando tu plan…" : "Thank you! Activating your plan…",
    premDone: es ? "¡Listo! Ya eres Premium: tu insignia y tus efectos ya se ven." : "Done! You're Premium: your badge and effects show now.",
    slow: es ? "El pago salió bien. Tu plan puede tardar unos minutos en activarse: recarga esta página en un rato." : "Your payment went through. Your plan can take a few minutes to activate: reload this page in a bit.",
    failed: es ? "No se pudo abrir el pago. Revisa tu conexión (o el bloqueador de anuncios) y prueba de nuevo." : "Couldn't open the checkout. Check your connection (or ad blocker) and try again.",
    opening: es ? `Abriendo ${PROVIDER}…` : `Opening ${PROVIDER}…`,
    free: es ? "Tu card y la comunidad son gratis, siempre." : "Your card and the community are free, always.",
    startFree: es ? "Empezar gratis" : "Start for free",
    gift: es ? "Regalar Premium" : "Gift Premium",
    founder: es ? `Fundador · ${usd(priceLabel("founder", lang))}/mes` : `Founder · ${usd(priceLabel("founder", lang))}/mo`,
    faqTitle: es ? "Preguntas" : "Questions",
    faqs: (es ? [
      ["¿Premium se paga una sola vez?", `Sí. Es un pago único de ${usd(p.premium)} y no se renueva: la insignia, los efectos y lo demás quedan para siempre en tu cuenta.`],
      ["¿Cómo cancelo Pro?", "Desde esta página, con «Administrar». No se te vuelve a cobrar, Pro sigue hasta el final del período pago y Premium queda."],
      ["¿Cómo pago?", `En la página segura de ${PROVIDER}, con los medios de pago de tu país. Si tu banco rechaza la tarjeta, revisa que tenga habilitadas las compras internacionales.`],
      ["¿Hay reembolso?", "Sí: 14 días de garantía. Escríbenos y te devolvemos el pago."],
    ] : [
      ["Is Premium a one-time payment?", `Yes. It's a single payment of ${usd(p.premium)} and it never renews: the badge, the effects and the rest stay on your account forever.`],
      ["How do I cancel Pro?", "From this page, with «Manage». You won't be charged again, Pro lasts until the end of the paid period and Premium stays."],
      ["How do I pay?", `On ${PROVIDER}'s secure page, with your country's payment methods. If your bank declines the card, check that international purchases are enabled.`],
      ["Is there a refund?", "Yes: a 14-day guarantee. Write to us and we'll refund the payment."],
    ]) as [string, string][],
    foot: CREEM_LIVE ? (es ? "Vende Creem, nuestro revendedor oficial · + impuestos de tu país · 14 días de garantía" : "Sold by Creem, our official reseller · + your country's taxes · 14-day guarantee")
      : CREEM_ON ? (es ? "MODO DE PRUEBA de Creem: no se cobra ninguna tarjeta real" : "Creem TEST MODE: no real card is charged")
      : (es ? "Pagas con Paddle, nuestro revendedor oficial · + impuestos de tu país · 14 días de garantía" : "You pay through Paddle, our official reseller · + your country's taxes · 14-day guarantee"),
  };
}

/** Comparativa breve (2026-12-17): límites reales de las constantes; Gratis = cuentas nuevas (sin stickers ni imágenes). */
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
        : <span className="p3-no" aria-label="No">–</span>)
      : <b>{c}</b>}</td>
  );
  return (
    <table className="p3-cmp">
      <thead>
        <tr>
          <th scope="col"><span className="p3-sr">{es ? "Función" : "Feature"}</span></th>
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

const BADGE: Record<ProTier, string> = { pro: PRO_BADGE, founder: FOUNDER_BADGE };
const fmtDate = (s: string | null, lang: Lang) => (s ? new Date(s).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : "");

export function ProPricing({ preview }: { preview?: ProPagePreview } = {}) {
  const sb = useRef(createClient()).current;
  const lang = useLang();
  const t = txt(lang);
  const [user, setUser] = useState<User | null | undefined>(preview ? (preview.signedIn ? ({ id: "preview" } as User) : null) : undefined);
  const [me, setMe] = useState<Me>(preview?.pro ? { tier: "pro", serial: null, until: null, source: "creem" } : null);
  const [premium, setPremium] = useState(!!preview?.premium);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [busy, setBusy] = useState<ProTier | "premium" | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [msg, setMsg] = useState<"" | "slow" | "failed" | "premDone">("");
  const [gifting, setGifting] = useState(false);
  const [trialOk, setTrialOk] = useState(!!preview?.bundle);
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
    if (preview) return;
    let alive = true;
    try { from.current = new URLSearchParams(window.location.search).get("from")?.slice(0, 32) || "pro_page"; } catch { /* sin URL */ }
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
          if (back === "premium") { setMsg("premDone"); void loadMyPro(true); }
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
      if (await refresh(u).catch(() => null)) { setWaiting(false); return; }
    }
    setWaiting(false);
    setMsg("slow");
  }, [refresh]);

  const login = () => { window.location.href = `/login?mode=login&next=${encodeURIComponent("/pro")}`; };

  const buyPrem = async () => {
    if (preview) return;
    if (!user) { login(); return; }
    setMsg(""); setBusy("premium");
    const r: BuyResult = await buyPremium({ from: from.current, lang, onPaid: () => { setBusy(null); setWaiting(true); } });
    setBusy(null); setWaiting(false);
    if (r.kind === "premium") { setPremium(true); setMsg("premDone"); void loadMyPro(true); void refresh(user); }
    else if (r.kind === "slow" || r.kind === "failed") setMsg(r.kind);
  };

  // Pro (ya es Premium) y, con Paddle, Fundador. Con Creem abre su checkout de Pro (el mismo de antes).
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
  // The bundle / free days of Pro show only to who can still get them (and to who isn't signed in yet).
  const trialShown = CREEM_ON ? !isPrem && (user === null || trialOk) : PRO_TRIAL_ON && (user === null || trialOk);
  const offer = pickOffer("pro", { open, premium: isPrem, pro: !!me || !!live, bundle: trialShown });
  const head = t.head[offer];
  const busyLabel = waiting ? t.activating : busy ? t.opening : null;
  const closeHref = user ? "/dashboard" : "/";

  return (
    <main className="ml-pro3" data-no-i18n lang={lang}>
      <header className="p3-menubar">
        <a href="/" className="p3-brand">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/app/icon-192.png" alt="" width={18} height={18} />myLand</a>
        <span className="p3-menubar__here">{t.here}</span>
        <div className="p3-menubar__r">
          <div className="p3-seg" role="group" aria-label="Idioma / Language">
            <button type="button" aria-pressed={lang === "es"} onClick={() => setLang("es")}>ES</button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
          {user ? <a href="/dashboard" className="p3-menubar__link">{t.myCard}</a> : user === null ? <a href="/login?mode=login&next=%2Fpro" className="p3-menubar__link">{t.enter}</a> : null}
        </div>
      </header>

      <div className="p3-desk">
        <section className="p3-win" aria-labelledby="p3-h1">
          <div className="p3-win__bar">
            <span className="p3-win__title">{t.win}</span>
            <a className="p3-win__x" href={closeHref} aria-label={lang === "es" ? "Cerrar" : "Close"}><CloseGlyph /></a>
          </div>
          <div className="p3-win__body">
            {me ? (
              <>
                <h1 id="p3-h1" className="p3-h1">{t.already(me.tier === "founder" ? `Fundador ${serialLabel(me.serial)}` : "Pro")}</h1>
                <div className="p3-status" role="status">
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
                  {live && CREEM_ON && <button type="button" className="p3-btn" onClick={() => { void creemPortal().then(ok => { if (!ok) setMsg("failed"); }); }}>{t.manage}</button>}
                  {live && !CREEM_ON && live.update_url && <a className="p3-btn" href={live.update_url} target="_blank" rel="noopener noreferrer">{t.card}</a>}
                  {live && !CREEM_ON && live.cancel_url && !live.cancel_at && <a className="p3-btn" href={live.cancel_url} target="_blank" rel="noopener noreferrer">{t.cancel}</a>}
                </div>
              </>
            ) : (
              <>
                <h1 id="p3-h1" className="p3-h1">{head?.[0] ?? t.head.bundle[0]}</h1>
                <p className="p3-lead">{head?.[1] ?? t.head.bundle[1]}</p>
              </>
            )}
            {waiting && <div className="p3-status" role="status"><span className="p3-spin" aria-hidden /><div><strong>{t.activating}</strong></div></div>}
            {msg && <div className={`p3-status ${msg === "premDone" ? "p3-status--ok" : "p3-status--warn"}`} role={msg === "premDone" ? "status" : "alert"}>{t[msg]}</div>}
            {!me && offer !== "owned" && offer !== "closed" && (
              <OfferCard offer={offer} lang={lang} prices={salePrices(lang)} nums={saleNums()}
                onBuy={offer === "pro" ? () => { void buy("pro"); } : () => { void buyPrem(); }}
                busy={busyLabel} disabled={user === undefined} />
            )}
            {!CREEM_ON && open && (
              <div className="p3-extra">
                {!me && <button type="button" className="p3-btn" onClick={() => { if (!user) { login(); return; } track("paywall_open", { plan: "premium", from: "pro_gift" }); setGifting(true); }}>{t.gift}</button>}
                {!me && !live && isPrem && <button type="button" className="p3-btn" onClick={() => { void buy("founder"); }}>{t.founder}</button>}
              </div>
            )}
            {!isPrem && <p className="p3-free">{t.free} {!user && <a href="/login?mode=register">{t.startFree}</a>}</p>}
          </div>
        </section>

        <div className="p3-side">
        <section className="p3-win" aria-labelledby="p3-cmp-t">
          <div className="p3-win__bar"><span className="p3-win__title" id="p3-cmp-t">{lang === "es" ? "Qué incluye cada plan" : "What each plan includes"}</span></div>
          <div className="p3-win__body p3-win__body--flush"><Compare lang={lang} /></div>
        </section>
        <section className="p3-win" aria-labelledby="p3-faq-t">
          <div className="p3-win__bar"><span className="p3-win__title" id="p3-faq-t">{t.faqTitle}</span></div>
          <div className="p3-win__body">
            <div className="p3-faq">
              {t.faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        </div>
      </div>

      <footer className="p3-foot">
        <div>{t.foot}</div>
        <LegalLinks lang={lang} />
      </footer>
      {gifting && <GiftDialog from="pro_page" onClose={() => setGifting(false)} />}
    </main>
  );
}
