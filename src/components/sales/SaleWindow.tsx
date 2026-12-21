"use client";
/**
 * La ventana de venta (2026-12-17 v2; 2026-12-19 v4 «hoja de planes»): un solo componente para todos los paywalls.
 *  - Una tarjeta de papel con borde de tinta, como las hojas de precios de los artistas: el zorrito apoyado sobre el
 *    borde de arriba (la pose según el motivo; asomado, con las patitas colgando del borde), un sello con el plan, el
 *    título con una palabra resaltada con marcador, 3 cosas tildadas a mano, el precio encerrado en un círculo con una
 *    nota a mano y un botón gordo.
 *  - El botón lleva a /pro (?from=motivo&plan=premium|pro&back=la ruta actual), donde está el detalle y la compra. El
 *    editor guarda lo pendiente al salir (beforeunload/pagehide con sendBeacon).
 *  - El plan sale del estado real de la cuenta (pickOffer): sin Premium → Premium (con 30 días de Pro si hay bundle);
 *    con Premium → Pro.
 *  - Mide la apertura (paywall_open) y el cierre (paywall_close, con cómo y cuánto tardó; ir a /pro = how "buy",
 *    to "pro_page") y lo recuerda en el navegador (paywallMemory) para no insistir.
 *  - Motor de conversión (2026-12-21):
 *    · E1 «buy1»: con Creem, la mitad de las cuentas (fija por cuenta, conversion/store › buyArm) compra Premium directo
 *      desde acá (el botón abre el checkout; to "checkout"), con la renovación y los impuestos escritos debajo del
 *      precio. La otra mitad sigue yendo a /pro. paywall_open/close llevan x = "buy1:direct" | "buy1:page".
 *    · En los paywalls de la card (efectos, anuncio, publicar) se ve una copia chiquita de SU card con holo
 *      (CardPreview), al lado de los beneficios.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { usePhoneLayout } from "@/components/post/PostDesigner";
import { track } from "@/lib/track";
import { myLimits, myPremiumNow, myProNow, LIMITS } from "@/lib/pro";
import { PREMIUM_DESIGNS, PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { premiumOpen, useProTrial } from "@/lib/premiumBuy";
import { CREEM_ON, PREMIUM_USD_SHOWN } from "@/lib/payProvider";
import { CREEM_TRIAL_DAYS, CREEM_USD, usdLabel } from "@/lib/creemCore";
import { PRICE_USD, PRO_TRIAL_DAYS } from "@/lib/paddle";
import { creemCheckout, creemStatus } from "@/lib/creemBuy";
import { myUidNow } from "@/lib/pro";
import { buyArm } from "@/lib/conversion/store";
import { CardPreview, cardOnScreen } from "./CardPreview";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import { hereForBack, paywallCta, pickOffer, premiumPerks, proHref, proPerks, saleCopy, shortPerks, type SaleNums, type SalePlan, type SaleReason } from "./salesCopy";
import { Fox, HandCheck, Scribble, Sparkle, type FoxPose } from "./Fox";

export const salePrices = (lang: Lang) => ({
  premium: usdLabel(PREMIUM_USD_SHOWN, lang),
  pro: usdLabel(CREEM_ON ? CREEM_USD.pro : PRICE_USD.pro, lang),
  days: CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS,
});

export function saleNums(): SaleNums {
  const lim = myLimits();
  return {
    premImages: PREMIUM_PUBLISH.images, premStickers: PREMIUM_PUBLISH.stickers, premDesigns: PREMIUM_DESIGNS,
    proImages: LIMITS.pro.images, proStickers: LIMITS.pro.stickers, proChars: LIMITS.pro.postChars,
    haveImages: lim.images, haveStickers: lim.stickers,
  };
}

/** ¿Puede esta cuenta comprar el bundle? Una consulta por carga de página (la base lo decide). */
let bundleMemo: Promise<boolean> | null = null;
export function resetBundleMemo() { bundleMemo = null; }
export function useBundle(skip: boolean): boolean | null {
  const paddleTrial = useProTrial();
  const [v, setV] = useState<boolean | null>(CREEM_ON ? null : false);
  useEffect(() => {
    if (!CREEM_ON || skip) return;
    let live = true;
    bundleMemo ??= creemStatus().then(s => s.bundle_ok, () => false);
    void bundleMemo.then(b => { if (live) setV(b); });
    return () => { live = false; };
  }, [skip]);
  return CREEM_ON ? v : paddleTrial;
}

export interface SalePreview { premium: boolean; pro: boolean; bundle: boolean; open?: boolean; phone?: boolean; nums?: Partial<SaleNums>; direct?: boolean; card?: boolean }

export function CloseGlyph() {
  return <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M2.5 2.5l7 7m0-7l-7 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>;
}

/** Un título con las partes entre *asteriscos* resaltadas con marcador. */
export function Marked({ text }: { text: string }) {
  return <>{text.split("*").map((part, i) => (i % 2 ? <mark key={i} className="sh-mark">{part}</mark> : <React.Fragment key={i}>{part}</React.Fragment>))}</>;
}

/** El sello del plan (Premium lima, Pro rosa). */
export function PlanStamp({ plan }: { plan: SalePlan }) {
  return <span className={`sh-stamp sh-stamp--${plan}`}>{plan === "pro" ? "Pro" : "Premium"}</span>;
}

/** El precio encerrado en un círculo a mano, con el período y una nota con flechita. */
export function HandPrice({ amount, per, note }: { amount: string; per: string; note?: string }) {
  return (
    <div className="sh-price">
      <span className="sh-price__amt">{amount}<Scribble className="sh-price__ring" /></span>
      <span className="sh-price__side">
        <span className="sh-price__per">{per}</span>
        {note && <span className="sh-note">{note}</span>}
      </span>
    </div>
  );
}

/** La tarjeta de papel (compu centrada, celular abajo) con el zorrito sobre el borde. Esc y tocar afuera cierran. */
export function SaleShell({ onClose, children, labelId, phone, fox, plan }: {
  title?: string; onClose: (how: CloseHow) => void; children: React.ReactNode; labelId: string; phone: boolean; fox?: FoxPose; plan?: SalePlan;
}) {
  const lang = useLang();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose("esc"); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const foxW = !fox ? 0 : fox === "peek" ? (phone ? 132 : 148) : fox === "sleep" ? (phone ? 132 : 146) : (phone ? 108 : 120);
  return (
    <div className="ml-sale" data-mnemo-ui="" data-export-skip="" data-no-i18n="" data-phone={phone ? "" : undefined} data-plan={plan} lang={lang}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose("scrim"); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={labelId} className="sh-card" data-fox={fox}>
        {fox && <Fox pose={fox} width={foxW} className="sh-card__fox" eager />}
        <button type="button" className="sh-x" onClick={() => onClose("x")} aria-label={lang === "es" ? "Cerrar" : "Close"}><CloseGlyph /></button>
        <div className="sh-card__body">{children}</div>
      </section>
    </div>
  );
}

/** Paywalls donde se muestra la card propia con holo. */
const CARD_PREVIEW = new Set<SaleReason>(["cardFx", "ad", "plans", "publish", "love"]);

export function SaleWindow({ reason, onClose, ask, preview }: {
  reason: SaleReason; onClose: () => void; ask?: string; preview?: SalePreview; onBought?: () => void;
}) {
  const lang = useLang();
  const es = lang === "es";
  const phoneLive = usePhoneLayout();
  const phone = preview?.phone ?? phoneLive;
  const n = { ...saleNums(), ...preview?.nums };
  const copy = saleCopy(reason, lang, n);
  const premium = preview ? preview.premium : myPremiumNow();
  const pro = preview ? preview.pro : !!myProNow()?.tier;
  const bundleLive = useBundle(!!preview || premium);
  const bundle = preview ? preview.bundle : bundleLive;
  const open = preview?.open ?? premiumOpen();
  const offer = pickOffer(copy.plan, { open, premium, pro, bundle: !!bundle });
  const showPlan: SalePlan = copy.plan;
  const perks = shortPerks(showPlan === "pro" ? proPerks(lang, n) : premiumPerks(lang, n), copy.hl);
  const price = paywallCta(offer, lang, salePrices(lang));
  const opened = useRef(Date.now());
  const closedRef = useRef(false);
  const [going, setGoing] = useState(false);
  const [failed, setFailed] = useState(false);
  // E1: compra directa (solo Premium / bundle, con Creem; Pro y «primero Premium» siguen yendo a /pro).
  const arm = useRef(preview ? (preview.direct ? "direct" : "page") : buyArm(myUidNow())).current;
  const direct = arm === "direct" && (offer === "bundle" || offer === "premium");
  const x = CREEM_ON && !preview && myUidNow() ? `buy1:${arm}` : undefined;
  const [showCard, setShowCard] = useState(false);

  useEffect(() => {
    // La card ya está en el DOM cuando corren los efectos.
    const card = (preview ? !!preview.card : true) && CARD_PREVIEW.has(reason) && !!cardOnScreen();
    setShowCard(card);
    if (preview) return;
    track("paywall_open", { plan: copy.plan, from: reason, offer, v: 4, x, card: card || undefined });
    // Solo la primera vez (la oferta puede cambiar cuando llega el bundle).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { document.querySelector<HTMLElement>(".ml-sale [data-sale-go]")?.focus({ preventScroll: true }); }, []);

  const close = useCallback((how: CloseHow) => {
    if (!closedRef.current && !preview) {
      closedRef.current = true;
      track("paywall_close", { plan: copy.plan, from: reason, how, ms: Math.min(Date.now() - opened.current, 600_000), v: 4, x });
      rememberDismiss(reason, how);
    }
    onClose();
  }, [copy.plan, onClose, preview, reason, x]);

  const toPage = () => {
    if (preview) return;
    closedRef.current = true;
    track("paywall_close", { plan: copy.plan, from: reason, how: "buy", to: "pro_page", ms: Date.now() - opened.current, v: 4, x });
    setGoing(true);
    window.location.href = proHref(reason, copy.plan, hereForBack());
  };

  const go = async () => {
    if (preview) return;
    closedRef.current = true;  // ir a pagar o a /pro no es un rechazo
    if (direct) {
      track("paywall_close", { plan: copy.plan, from: reason, how: "buy", to: "checkout", ms: Date.now() - opened.current, v: 4, x });
      setGoing(true); setFailed(false);
      const r = await creemCheckout("premium", reason);
      if (!r.ok) { setGoing(false); setFailed(true); }
      return;
    }
    track("paywall_close", { plan: copy.plan, from: reason, how: "buy", to: "pro_page", ms: Date.now() - opened.current, v: 4, x });
    setGoing(true);
    const plan: SalePlan = offer === "pro" || offer === "proNeedsPremium" ? "pro" : copy.plan;
    window.location.href = proHref(reason, plan, hereForBack());
  };

  const owned = offer === "owned" || offer === "closed";
  const fox: FoxPose = offer === "closed" ? "sleep" : owned ? "boba" : copy.fox;

  return (
    <SaleShell onClose={close} labelId="ml-sale-title" phone={phone} fox={fox} plan={showPlan}>
      {ask && <p className="sh-ask">{ask}</p>}
      <PlanStamp plan={showPlan} />
      <h2 id="ml-sale-title" className="sh-title"><Marked text={copy.title} /></h2>
      {owned ? (
        <p className="sh-sub">{offer === "closed" ? (es ? "Los pagos vuelven muy pronto." : "Payments are back very soon.")
          : showPlan === "pro" ? (es ? "Ya tienes Pro: esto ya es tuyo." : "You already have Pro: this is yours.") : (es ? "Ya eres Premium: esto ya es tuyo." : "You're already Premium: this is yours.")}</p>
      ) : (
        <>
          <p className="sh-sub">{copy.sub}</p>
          <div className="sh-perks" data-card={showCard ? "" : undefined}>
            {showCard && <CardPreview width={phone ? 92 : 108} label={es ? "así se vería tu card" : "your card, like this"} />}
            <ul className="sh-list">
              {perks.map((p, i) => (
                <li key={p.key} data-hl={i === 0 && copy.hl ? "" : undefined}>
                  <HandCheck className="sh-list__check" />
                  <span><b>{p.text}</b><small>{p.sub}</small></span>
                </li>
              ))}
            </ul>
          </div>
          <HandPrice amount={price.amount} per={price.per} note={price.note} />
          <button type="button" className={`sh-btn sh-btn--${offer === "pro" || offer === "proNeedsPremium" ? "pro" : "premium"}`} data-sale-go="" onClick={() => { void go(); }} disabled={going}>
            {!going && <Sparkle className="sh-btn__spark" />}
            <span>{going ? (es ? "Abriendo el pago…" : "Opening checkout…") : direct ? (es ? "Obtener Premium" : "Get Premium") : price.cta}</span>
          </button>
          {direct && <DirectFine bundle={offer === "bundle"} amount={price.amount} toPage={toPage} />}
          {failed && <p className="sh-err" role="alert">{es ? "No se pudo abrir el pago. Revisa tu conexión o " : "Couldn't open the checkout. Check your connection or "}<button type="button" className="sh-link" onClick={toPage}>{es ? "ve a los planes" : "go to the plans"}</button>.</p>}
        </>
      )}
      <button type="button" className="sh-later" onClick={() => close("later")}>{owned ? (es ? "cerrar" : "close") : (es ? "ahora no" : "not now")}</button>
    </SaleShell>
  );
}

/** Compra directa: lo que se cobra hoy y después, debajo del botón (sin sorpresas en el checkout). */
function DirectFine({ bundle, amount, toPage }: { bundle: boolean; amount: string; toPage: () => void }) {
  const lang = useLang();
  const es = lang === "es";
  const p = salePrices(lang);
  return (
    <p className="sh-fine">
      {bundle
        ? (es ? `Hoy pagas ${amount} + impuestos, una vez. Pro es gratis ${p.days} días; después ${p.pro} USD al mes si no lo cancelas. Te avisamos antes.`
          : `You pay ${amount} + tax today, once. Pro is free for ${p.days} days; then $${p.pro} a month unless you cancel. We'll remind you first.`)
        : (es ? `Pago único de ${amount} + impuestos. No se renueva.` : `One payment of ${amount} + tax. It never renews.`)}
      {" "}<button type="button" className="sh-link" onClick={toPage}>{es ? "Ver los planes" : "See the plans"}</button>
    </p>
  );
}
