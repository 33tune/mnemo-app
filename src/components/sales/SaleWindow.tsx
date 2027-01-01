"use client";
/**
 * La ventana de venta (2026-12-17 v2; 2026-12-19 v4 «hoja de planes»): un solo componente para todos los paywalls.
 *  - Una tarjeta de papel con borde de tinta, como las hojas de precios de los artistas: el zorrito apoyado sobre el
 *    borde de arriba (la pose según el motivo; asomado, con las patitas colgando del borde), un sello con el plan, el
 *    título con una palabra resaltada con marcador, 3 cosas tildadas a mano, el precio encerrado en un círculo con una
 *    nota a mano y un botón gordo.
 *  - 2026-12-23 (v6): el botón principal vuelve a llevar a /store (?from=motivo&plan=premium|pro&back=la ruta actual),
 *    con el precio a la vista, como la v4. Con el pago directo como botón principal (21–23/12) se abrían el doble de
 *    pagos pero se terminaban ~3% (v4: ~12%): llegaba a Creem gente sin decidir. El pago directo queda como link
 *    secundario, con «+ impuestos» y la aclaración de renovación, SOLO en los paywalls de alta intención
 *    (directPayOk: la persona tocó algo concreto; no en Pocket ni en los anuncios). Si no abre, va a /store. El editor
 *    guarda lo pendiente al salir (sendBeacon); la ruta para volver queda en sessionStorage (PAY_BACK_KEY).
 *  - El plan sale del estado real de la cuenta (pickOffer): sin Premium → Premium (con 30 días de Pro si hay bundle);
 *    con Premium → Pro.
 *  - Mide la apertura (paywall_open) y el cierre (paywall_close, con cómo y cuánto tardó; ir a /store = how "buy",
 *    to "pro_page") y lo recuerda en el navegador (paywallMemory) para no insistir.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang } from "@/lib/i18n/lang";
import { usePhoneLayout } from "@/hooks/usePhoneLayout";
import { track } from "@/lib/track";
import { decoKeptForMe, myKeepLimits, myPremiumNow, myProNow, LIMITS } from "@/lib/pro";
import { PREMIUM_DESIGNS, PREMIUM_PUBLISH } from "@/lib/premiumCore";
import { buyPremium, premiumOpen, useProTrial } from "@/lib/premiumBuy";
import { CREEM_ON, premiumUsd, premiumWasUsd } from "@/lib/payProvider";
import { CREEM_TRIAL_DAYS, CREEM_USD, PROMO_DAY, usdLabel } from "@/lib/creemCore";
import { PRICE_USD, PRO_TRIAL_DAYS } from "@/lib/paddle";
import { creemCheckout, creemStatus } from "@/lib/creemBuy";
import { rememberDismiss, type CloseHow } from "@/lib/paywallMemory";
import { directCta, directPayOk, hereForBack, paywallCta, pickOffer, premiumPerks, proHref, proPerks, saleCopy, shortPerks, type SaleNums, type SalePlan, type SaleReason } from "./salesCopy";
import { Fox, HandCheck, Scribble, Sparkle, type FoxPose } from "./Fox";

export const salePrices = (lang: Lang) => ({
  premium: usdLabel(premiumUsd(), lang),
  /** Navidad: el precio de siempre, tachado (con el símbolo). */
  was: premiumWasUsd() == null ? undefined : lang === "es" ? usdLabel(premiumWasUsd()!, lang) : `$${usdLabel(premiumWasUsd()!, lang)}`,
  pro: usdLabel(CREEM_ON ? CREEM_USD.pro : PRICE_USD.pro, lang),
  days: CREEM_ON ? CREEM_TRIAL_DAYS : PRO_TRIAL_DAYS,
});

export function saleNums(): SaleNums {
  const lim = myKeepLimits(), kept = decoKeptForMe();
  return {
    // An account from before Premium goes back to its own room for things, never to less.
    kept, premImages: kept ? lim.images : PREMIUM_PUBLISH.images, premStickers: kept ? lim.stickers : PREMIUM_PUBLISH.stickers, premDesigns: PREMIUM_DESIGNS,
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

/** La ruta desde donde se abrió el pago (la lee /store al volver de Creem). */
export const PAY_BACK_KEY = "ml_pay_back";

export interface SalePreview { premium: boolean; pro: boolean; bundle: boolean; open?: boolean; phone?: boolean; nums?: Partial<SaleNums> }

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
export function HandPrice({ amount, per, note, was }: { amount: string; per: string; note?: string; was?: string }) {
  const es = useLang() === "es";
  const off = Math.round((1 - premiumUsd() / (premiumWasUsd() ?? premiumUsd())) * 100);
  return (
    <div className="sh-price" data-sale={was ? "" : undefined}>
      {was && <s className="sh-price__was" title={es ? "Precio normal" : "Regular price"}>{was}</s>}
      <span className="sh-price__amt">{amount}<Scribble className="sh-price__ring" /></span>
      <span className="sh-price__side">
        <span className="sh-price__per">{per}</span>
        {note && <span className="sh-note">{note}</span>}
      </span>
      {was && <p className="sh-price__promo"><b>{es ? `${off}% de descuento` : `${off}% off`}</b> {es ? `hasta el ${PROMO_DAY.es}` : `until ${PROMO_DAY.en}`}</p>}
    </div>
  );
}

/** La tarjeta de papel (compu centrada, celular abajo) con el zorrito sobre el borde. Esc y tocar afuera cierran. */
export function SaleShell({ onClose, children, labelId, phone, fox, plan }: {
  title?: string; onClose: (how: CloseHow) => void; children: React.ReactNode; labelId: string; phone: boolean; fox?: FoxPose; plan?: SalePlan | "xmas";
}) {
  const lang = useLang();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose("esc"); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const foxW = !fox ? 0 : fox === "peek" || fox === "navidad" ? (phone ? 132 : 148) : fox === "sleep" ? (phone ? 132 : 146) : (phone ? 108 : 120);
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

export function SaleWindow({ reason, onClose, ask, preview, onBought }: {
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
  const cta = directPayOk(reason) ? directCta(offer, lang, salePrices(lang)) : null;
  const opened = useRef(Date.now());
  const closedRef = useRef(false);
  const [going, setGoing] = useState(false);

  useEffect(() => {
    if (preview) return;
    track("paywall_open", { plan: copy.plan, from: reason, offer, v: 6 });
    // Solo la primera vez (la oferta puede cambiar cuando llega el bundle).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { document.querySelector<HTMLElement>(".ml-sale [data-sale-go]")?.focus({ preventScroll: true }); }, []);

  const close = useCallback((how: CloseHow) => {
    if (!closedRef.current && !preview) {
      closedRef.current = true;
      track("paywall_close", { plan: copy.plan, from: reason, how, ms: Math.min(Date.now() - opened.current, 600_000), v: 6 });
      rememberDismiss(reason, how);
    }
    onClose();
  }, [copy.plan, onClose, preview, reason]);

  const detailsPlan: SalePlan = offer === "pro" || offer === "proNeedsPremium" ? "pro" : copy.plan;
  const detailsHref = proHref(reason, detailsPlan, hereForBack());

  // Salida principal: /store, con el detalle y la compra (no es un rechazo).
  const go = () => {
    if (preview || going) return;
    closedRef.current = true;
    track("paywall_close", { plan: copy.plan, from: reason, how: "buy", to: "pro_page", ms: Date.now() - opened.current, v: 6 });
    setGoing(true);
    window.location.href = detailsHref;
  };

  // Salida secundaria: el pago directo. Si no se puede abrir, /store (ahí está la compra y el porqué).
  const pay = async () => {
    if (preview || !cta || going) return;
    closedRef.current = true;
    track("paywall_close", { plan: cta.plan, from: reason, how: "buy", to: "checkout", offer, ms: Date.now() - opened.current, v: 6 });
    setGoing(true);
    const toPro = () => { window.location.href = proHref(reason, cta.plan, hereForBack()); };
    try { const b = hereForBack(); if (b) sessionStorage.setItem(PAY_BACK_KEY, b); } catch { /* storage blocked */ }
    if (CREEM_ON) {
      const r = await creemCheckout(cta.plan, reason);
      if (!r.ok) toPro();
      return;
    }
    // Paddle: Premium abre su ventana acá mismo; Pro se compra en /store.
    if (cta.plan === "premium") {
      const r = await buyPremium({ from: reason, lang });
      setGoing(false);
      if (r.kind === "premium") { onBought?.(); onClose(); }
      else if (r.kind === "failed") toPro();
      else if (r.kind === "slow") toPro();
      return;
    }
    toPro();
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
          <ul className="sh-list">
            {perks.map((p, i) => (
              <li key={p.key} data-hl={i === 0 && copy.hl ? "" : undefined}>
                <HandCheck className="sh-list__check" />
                <span><b>{p.text}</b><small>{p.sub}</small></span>
              </li>
            ))}
          </ul>
          <HandPrice amount={price.amount} per={price.per} note={price.note} was={price.was} />
          <button type="button" className={`sh-btn sh-btn--${detailsPlan}`} data-sale-go="" onClick={go} disabled={going}>
            {!going && <Sparkle className="sh-btn__spark" />}
            <span>{going ? (es ? "Abriendo…" : "Opening…") : price.cta}</span>
          </button>
          {cta && (
            <>
              <button type="button" className="sh-details" onClick={() => void pay()} disabled={going}>
                {es ? `o paga ya · ${price.amount} + impuestos` : `or pay now · ${price.amount} + tax`}
              </button>
              <p className="sh-fine">{cta.fine}</p>
            </>
          )}
        </>
      )}
      <button type="button" className="sh-later" onClick={() => close("later")}>{owned ? (es ? "cerrar" : "close") : (es ? "ahora no" : "not now")}</button>
    </SaleShell>
  );
}
